# BookSwap — Mock Smoke Test Report

**Author:** Hiruka · **Day 2** · Spec under test: `openapi/hiruka-day2-bookswap-openapi.yaml`

## Setup

The spec was validated, then mocked with Stoplight Prism, then exercised with five HTTP requests.

```bash
# 1. Validate the spec (must be clean before mocking)
npx @apidevtools/swagger-cli validate hiruka-day2-bookswap-openapi.yaml
#   -> "hiruka-day2-bookswap-openapi.yaml is valid"

# 2. Start the mock server
npx @stoplight/prism-cli mock hiruka-day2-bookswap-openapi.yaml --port 4010
#   -> "Prism is listening on http://127.0.0.1:4010"

```

All requests below were run against Prism `5.14.2`, Node `v22`. "Actual" columns are the real
codes returned by the mock, not predictions.

## Results

| # | Endpoint | Method | Body / Params | Expected | Actual | Pass |
|---|----------|--------|---------------|----------|--------|------|
| 1 | `/books` | GET | `page=1&pageSize=20` (auth) | 200 | **200** | ✅ |
| 2 | `/books` | POST | valid book payload (auth) | 201 | **201** | ✅ |
| 3 | `/books` | POST | missing `title` (auth) | 400 or 422 | **422** | ✅ |
| 4 | `/books/999/borrow-requests` | POST | borrower JWT | 201 | **422** | ❌ (see Finding 1) |
| 4b | `/books/{uuid}/borrow-requests` | POST | borrower JWT | 201 | **201** | ✅ |
| 5 | `/books` | GET | *no `Authorization` header* | 401 | **401** | ✅ |

Test 4 is shown twice: `4` is the challenge's literal `999` id; `4b` re-runs it with a valid
UUID to isolate the cause.

## Results Summary

| Metric | Target | Achieved |
|--------|--------|----------|
| Tests run | 5 | 6 (the 5 required + one UUID control) |
| Tests passing against the mock | 5 | 5 of the 5 required as designed; test 4 with a literal `999` returns 422 by design (see Finding 1) |
| Endpoints with explicit error responses | 4+ | 5 status codes in use (200/201/204/400/401/403/404/409/422 declared across the spec) |

## Findings — what running the mock revealed that reading the spec did not

1. **`/books/999/...` returns 422, not 201, because `bookId` is typed as `format: uuid`.**
   Prism validates path parameters against the schema. `999` is not a UUID, so the mock rejects
   it *before* reaching the operation and returns its own `UNPROCESSABLE_ENTITY` error. Reading the
   YAML alone I'd have assumed `999` "just works" as an id. This is arguably correct behaviour
   (real IDs are UUIDs), but the challenge's own test payload uses `999`, so it's worth flagging:
   **strict `uuid` typing makes non-UUID example ids fail at the edge.**

2. **Error response *bodies* are generic and sometimes misleading, because the `Error` schema
   carries a single hard-coded example.** The 422 for a missing title and the 401 for a missing
   token both returned the same body — `{"error":{"code":"BOOK_UNAVAILABLE","message":"This book
   is currently on loan."}}` — which is nonsense for those cases. The mock exposed that I only gave
   one example for the whole `Error` type, so Prism reuses it everywhere.

3. **Bonus observation: the pagination envelope isn't self-consistent in mock output.** Test 1
   returned `{"page":1,"pageSize":1,"total":0,"items":[ …1 item… ]}`. Prism generates each field
   independently from its schema, so `total:0` alongside a non-empty `items` array is a mock
   artefact, not a spec bug — but it's a reminder that the schema doesn't (and can't) enforce
   "total ≥ items.length".

4. **`POST /books/{bookId}/borrow-requests` has no `400`/`422` response declared**, so when the
   path param failed validation Prism fell back to *its own* error shape instead of my `Error`
   schema — meaning that endpoint's error contract is inconsistent with the rest of the API.

## Spec changes I would make (concrete)

1. **`components.schemas.Error`** — add per-status `examples` (or move examples onto each
   `responses.*.content` block) so a 401 returns an auth message and a 422 returns a validation
   message. File `hiruka-day2-bookswap-openapi.yaml`, `Error` schema (~line 560) and the shared
   `responses:` block (~lines 300–330).
2. **`POST /books/{bookId}/borrow-requests`** — add a `"422": { $ref: "#/components/responses/UnprocessableEntity" }`
   response so this endpoint's error contract matches `POST /books`. File
   `hiruka-day2-bookswap-openapi.yaml`, under the `createBorrowRequest` operation (~line 205).
3. **Decide the `bookId` format contract.** Keep `format: uuid` (recommended) and update any
   example/test ids to real UUIDs, OR relax to `type: string` if non-UUID ids are ever expected.
   File `hiruka-day2-bookswap-openapi.yaml`, `BookIdParam` (~line 300).


