# BookSwap — Storage and Cache Decisions

**Author:** Hiruka · **Day 2** · System of record for every data type is called out explicitly in §5.

BookSwap is one deployment serving many buildings. All numbers below are order-of-magnitude
estimates for planning, not measured figures.

## 1. Data inventory

| Data type | Example record | Volume estimate (1 yr) | Read/write ratio |
|-----------|----------------|------------------------|------------------|
| Member | name, displayName, email, phone, address, buildingId, Entra `sub` | ~2,000 members across all buildings | read-heavy (read on almost every request to resolve the caller; written rarely) |
| Book listing | title, author, isbn, condition, available, ownerId, buildingId, photoUrl | ~50,000 across all buildings | **read-heavy** (browsed/searched constantly, written once per listing) |
| Book photo | one 5 MB JPEG/PNG binary per book | ~50,000 objects ≈ 250 GB | write-once, read-many (served to every catalogue view) |
| Borrow request | bookId, borrowerId, status(pending/accepted/declined), message | ~30,000 | balanced (created then read a few times, then dormant) |
| Loan | bookId, borrowerId, ownerId, borrowedAt, dueAt, returnedAt, status | ~15,000 | write-then-read (a handful of state changes, occasional history reads) |
| Notification (in-app) | memberId, type, payload, read?, createdAt | ~100,000 | write-once, read-once (fan-out on events, cleared as read) |
| "10 newest books per building" (weekly digest source) | derived list, not an entity | derived — 0 rows of its own | **derived / computed**, read weekly by the digest job |

> Note on the last row: the digest list is **not a stored data type**. It is a query over
> Book listing (`ORDER BY createdAt DESC LIMIT 10` per building). Treating it as derived — not a
> table — is deliberate; it removes a whole class of "the copy is stale" bugs.

## 2. Storage selection

| Data type | Chosen store | Why this store | Why NOT the alternatives |
|-----------|--------------|----------------|--------------------------|
| Member | **Azure SQL** | Small, relational, referenced by FK from books/loans/requests; needs a uniqueness constraint on Entra `sub` and on email | **Cosmos:** no need for horizontal scale at ~2k rows, and we'd lose cross-entity joins. **Redis:** not durable — this is a system of record, not a cache. |
| Book listing | **Azure SQL** | The natural centre of a relational graph: `book.ownerId → member.id`, `loan.bookId → book.id`. We want FK integrity and joins for "borrower history per book". 5,000 rows/building with indexes on `(buildingId, title, author, isbn, condition)` answers search well under 300 ms p95. | **Cosmos DB:** would force denormalising owner + loan data into each document and hand-maintaining consistency; no real scale pressure at this volume. **Redis/Blob:** not a system of record. |
| Book photo | **Azure Blob Storage** | Binary, ~5 MB each, ~250 GB total; cheap per GB, scales horizontally, CDN-friendly, served via time-limited SAS URLs. SQL stores only the `photoUrl`. | **Azure SQL (BLOB column):** the NFR forbids photos in the app DB — large binaries bloat every backup, blow row-size limits, and make table scans slow. **Cosmos:** 2 MB item cap — a 5 MB photo doesn't even fit. |
| Borrow request | **Azure SQL** | FKs to both book and member; owner queries "requests for my book" are simple indexed joins; status transitions want a transactional row. | **Cosmos:** no scale need, loses the joins. **Queue:** a queue moves the *event*, but the request itself must be queryable and durable — that's the DB's job. |
| Loan | **Azure SQL** | Source of truth for who has what. "Borrower history per book" and "overdue > 30 days" are trivial indexed queries; needs transactional integrity with book availability. | **Cosmos:** cross-entity reporting is clumsy without joins. **Redis:** loss of a loan record = losing a book, unacceptable. |
| Notification (in-app) | **Azure SQL** table for the durable record **+ Azure Service Bus** to deliver it | The unread badge and history must survive a restart (SQL); the *delivery* within 2 s is an async fan-out job (Service Bus → consumer → push). | **Redis pub/sub only:** loses notifications if the member is offline when it fires. **Email:** too slow for the 2 s in-app SLA. |

## 3. Cache plan

**Store:** Azure Cache for Redis. Azure SQL is always the source of truth; the cache is a lossy, rebuildable copy.

**Hit-rate hypothesis — what is hot enough to cache?** Reads must vastly outnumber changes, or the cache is just extra infrastructure:

1. **Individual book metadata** (`book:{bookId}`). A popular listing is opened many times a day but its fields change rarely. High reads ÷ low writes = good hit rate.
2. **The building catalogue's first search page** (`catalogue:{buildingId}:p1`) — the unfiltered "what's new in my building" view that almost every session opens. One list, read constantly, changes only when someone lists/removes a book.
3. **The weekly digest list** (`digest:{buildingId}`) — computed once, read by the digest job for every member in the building.

**Cache-aside pattern (pseudocode):**

```js
async function getBook(bookId) {
  const key = `book:${bookId}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);               // hit
  const row = await db.query(
    "SELECT * FROM books WHERE id = @id", { id: bookId }); // miss -> source of truth
  if (!row) return null;
  // TTL = 300s: book metadata changes rarely; being up to 5 min stale is acceptable
  await redis.set(key, JSON.stringify(row), "EX", 300);
  return row;
}

async function updateBook(bookId, patch) {
  const updated = await db.update("books", bookId, patch); // write DB first
  await redis.del(`book:${bookId}`);                       // then invalidate
  await redis.del(`catalogue:${updated.buildingId}:p1`);   // list it belonged to
  return updated;
}
```

**TTL and invalidation:**
- `book:{id}` → **TTL 300 s**, plus explicit `DEL` on update/delete. TTL is the safety net; explicit invalidation is the primary mechanism, so reads are correct within milliseconds of a write, not 5 minutes.
- `catalogue:{buildingId}:p1` → **TTL 60 s**. Shorter, because a new listing should surface quickly; also `DEL`'d whenever a book in that building is created/removed.
- `digest:{buildingId}` → **TTL 24 h** (well over the weekly cadence); recomputed if missing.

**When NOT to cache:**
- **Arbitrary filtered searches** (`search=neruda&condition=fair&page=7`). The key space is combinatorial, each combination is asked rarely, so hit rate is near zero — caching it just fills Redis with garbage and adds an invalidation headache. Serve these straight from the indexed SQL query.
- **Anything containing member PII** (addresses, phones). Never cached — it neither needs the speed nor should be duplicated into a second store.
- **Loan write paths.** Loans change state and are read infrequently; caching would risk showing a book as available after it's been borrowed.

## 4. Queue plan

**Store:** Azure Service Bus (queue for point-to-point work, topic for notification fan-out).

**What goes on the queue and why:**
- **Weekly digest emails** — batch, best-effort, must never block or fail a user action. Classic deferred work.
- **Notification fan-out** on borrow-request created / accepted / declined — decouples the API response from delivery so the POST returns immediately.
- **The email side-effect of listing a book** — the NFR says listing creation must succeed even if email is down. The API writes the book to SQL synchronously and *enqueues* any email/notification; it never awaits the email service.

Rule of thumb applied: **queue when work can be done later, in another process, or retried; keep the DB as the source of truth.** Nothing lives *only* on the queue — the durable record is always written to SQL first, and the queue carries the event.

**Failure mode — consumer down for 30 minutes:**
- Messages **accumulate in Service Bus** (they are durable); nothing is lost. When the consumer restarts it drains the backlog.
- The **weekly digest** is best-effort, so a 30-minute delay has no user impact.
- **In-app notifications** have a 2 s SLA under normal conditions; during the outage they queue and are delivered late — degraded, not broken. The unread record still exists in SQL, so the badge is correct on next load even before the push arrives.
- **Poison messages** (repeatedly failing, e.g. a malformed payload) are moved to a **dead-letter queue** after N delivery attempts, so one bad message can't block the queue. We alert on DLQ depth > 0.
- **Retries** use Service Bus's built-in exponential back-off; email sends are idempotent-keyed on `(digestRunId, memberId)` so a redelivery can't double-send.

## 5. Source of truth — one line each

| Data | Source of truth | Also lives in (derived / copy) |
|------|-----------------|-------------------------------|
| Member | Azure SQL | — |
| Book listing | Azure SQL | Redis (cache), Blob (photo binary only) |
| Book photo | Azure Blob Storage | SQL holds the URL only |
| Borrow request | Azure SQL | Service Bus carries the *event* |
| Loan | Azure SQL | — |
| Notification | Azure SQL | Service Bus carries the *delivery* |
| Digest list | **derived** from Azure SQL | Redis (cache) |

If Redis and Service Bus both vanished, BookSwap would be **slower and notifications would lag, but no data would be lost** — everything durable is in SQL or Blob.
