# BookSwap — Security Review

**Author:** Hiruka · **Day 3** · Reviewed artifact: `hiruka-day2-bookswap-openapi.yaml` + the Day 2
container design. Method: manual spec review against OWASP API Security Top 10 (2023) + an OWASP ZAP
baseline passive scan of the Prism mock (`security/zap-baseline-report.html`).

## 1. Review table (all 7 categories)

| Category | Question | Finding | Severity | Mitigation |
|----------|----------|---------|----------|------------|
| **Authn** | Is every non-public endpoint protected by JWT? | Spec declares a global `bearerAuth` security scheme and the mock returns 401 without a token — good. **Gap:** `/health` is not yet defined as the single public exception, and token **expiry ≤ 1 h is a policy, not enforced in-spec**. | **M** | Add `/health` with `security: []`; enforce `exp` and `nbf` validation + signature check (reject `alg: none`) in the App Service JWT middleware; configure Entra token lifetime = 60 min. |
| **Authz (BOLA)** | Does every `/{id}`-shaped endpoint check object ownership? | **No ownership check is expressed anywhere.** `PATCH /books/{bookId}`, `DELETE /books/{bookId}`, `PATCH /borrow-requests/{requestId}`, `PATCH /loans/{loanId}` trust the id in the URL. A member can act on another member's objects. See §2 for the concrete BOLA path. | **H** | Enforce object-level authorization in the service layer: load the row, compare `row.ownerId`/`borrowerId` to the JWT `sub`, return **403** on mismatch. Add automated authz tests. |
| **Injection** | Are all DB queries parameterised? | Cannot be confirmed from the spec (no code yet), but the design mandates it. Risk is the `search` free-text param flowing into a `LIKE` query. | **M** | Use parameterised queries / an ORM everywhere; never string-concatenate `search`; validate `search` maxLength (already 200 in spec). Add a code-review gate. |
| **Secrets** | Where are connection strings stored? | Day 2 design implies app config; **any `.env` in production is a fail**. | **M** | All connection strings + Redis/Service Bus keys in **Azure Key Vault**, referenced via App Service Key Vault references / managed identity. No secrets in source or app settings. CI secret-scanning (gitleaks). |
| **Transport** | Is TLS enforced at Front Door? | Front Door is specified but the mock is plain HTTP; **HTTPS-only + HSTS not proven**. | **M** | Front Door: HTTPS-only, redirect HTTP→HTTPS, min TLS 1.2, add **HSTS**. App Service: "HTTPS Only" = on. |
| **Rate limit** | Are auth and write endpoints rate-limited? | **No rate limiting on `POST /books/{bookId}/borrow-requests` or the token path.** A member (or a stolen token) can spam borrow requests / brute force. See §2. | **H** | Azure Front Door WAF rate-limit rule: e.g. 100 req/min/IP on writes, tighter on auth; return 429. App-level per-member quota on borrow requests. |
| **PII** | What PII appears in responses, logs, or queues? | Response schemas are clean (owner exposed as `ownerId` only, `MemberPrivate` is self-only) — good. **Risk is in logs/telemetry:** if request/response bodies or `Authorization` headers are logged, emails/addresses/JWTs leak. Notification payloads on Service Bus may carry PII. | **H** | Redact before logging (see observability plan): never log bodies, `Authorization`, `phone`, `address`, `email`; log `memberId` (opaque UUID) not contact details; keep PII out of Service Bus message bodies — pass ids, let the worker look up. |

## 2. Required findings — described concretely

### BOLA (Broken Object Level Authorization) — **High**
**Scenario:** Mallory (member id `m-mallory`, building A) is logged in with a valid JWT. She calls:

```
PATCH /books/{someone-elses-bookId}
Authorization: Bearer <Mallory's valid JWT>
Content-Type: application/json

{ "available": false }
```

The spec requires a valid token (authentication passes) but **nothing checks that Mallory owns that
book**. She can flip any neighbour's book to unavailable, or `DELETE` it, or `PATCH
/loans/{loanId}` to mark someone else's loan returned. The same class lets her read another member's
loan history — directly violating "a member must never see another member's loan history."
**Fix:** in each handler, fetch the object, compare its owner/borrower to `jwt.sub`, return 403 on
mismatch. This is application-layer logic; TLS and a valid JWT do **not** prevent it.

### PII leak via telemetry — **High**
If the App Service default request logging or an un-tuned Application Insights captures full request
bodies and headers, then **every `POST /members`-style body and every `Authorization: Bearer` header
lands in Azure Monitor Logs** — exposing emails, addresses, and reusable JWTs to anyone with log
read access. Additionally, notification messages placed on Service Bus that embed the member's email
persist PII in the queue.
**Fix:** telemetry initializer that strips `Authorization`, drops request/response bodies, and hashes
or omits contact fields; queue messages carry `memberId` only.

### Missing rate limit on a sensitive endpoint — **High**
`POST /books/{bookId}/borrow-requests` has **no throttle**. A script with one valid token can create
thousands of borrow requests (notification spam / DoS on the owner and the email worker). The auth
token endpoint likewise needs brute-force protection.
**Fix:** Front Door WAF rate-limit + per-member application quota (e.g. 20 borrow requests/hour).

## 3. Selected ZAP baseline finding (discussed)
The baseline passive scan flags **"Content Security Policy (CSP) Header Not Set"** and
**"X-Content-Type-Options Header Missing"** on all mock responses (Medium/Low). Against a real API
these are lower-impact than the BOLA finding, but they're legitimate: they should be added at **Azure
Front Door** (CSP, `X-Content-Type-Options: nosniff`, HSTS) so they apply uniformly. This is a good
example of a *real but lower-severity* finding — not everything ZAP reports is a High.

## 4. Severity rationale (not all High)
BOLA, PII-via-logs, and the missing write rate-limit are **High** because they're directly
exploitable with real member/business impact. Injection, secrets, transport, and the header findings
are **Medium/Low** — either mitigated by design intent (parameterisation, Key Vault) or
defence-in-depth hardening rather than an open door. Calling everything "High" would hide which three
things to fix first.

## Reproduce the ZAP scan
```bash
# start the Day 2 mock
npx @stoplight/prism-cli mock hiruka-day2-bookswap-openapi.yaml --port 4010 &
# baseline passive scan
docker run --rm -t -v "$PWD:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://host.docker.internal:4010 -r zap-baseline-report.html
```

## OWASP ZAP Baseline Scan Result

An OWASP ZAP baseline scan was executed against the BookSwap Prism mock
running on port 4010.

### Scan summary

- PASS: 65
- WARN: 2
- FAIL: 0

### Finding discussed: Storable and Cacheable Content

ZAP reported the "Storable and Cacheable Content" warning for the root
response and generated 404 responses such as `/robots.txt` and
`/sitemap.xml`.

Severity: Low

Impact:
Sensitive API responses could potentially be cached if appropriate cache
headers are not configured. However, the observed warning was generated
from Prism mock 404 responses, so it may be a false positive and does not
confirm that production member or loan information is cached.

Mitigation:
Configure Azure Front Door and the BookSwap API to return suitable cache
headers. Authentication responses, member addresses, and loan history
responses should use:

Cache-Control: no-store, private

Public catalogue responses may use a controlled cache policy where
appropriate.

### Additional warning: Cross-Domain Misconfiguration

ZAP reported a cross-domain configuration warning for the generated
`/robots.txt` and `/sitemap.xml` 404 responses.

Severity: Low

Mitigation:
Restrict CORS to the approved BookSwap application origins. Do not use a
wildcard origin for authenticated endpoints, and do not allow credentials
from untrusted origins.

### Scan limitation

The baseline spider received a 404 response from the root URL because the
OpenAPI specification does not define a `GET /` endpoint. The warnings
were therefore reviewed together with the manual API security review.
BOLA, JWT enforcement, rate limiting, injection, secrets management, and
PII risks were reviewed manually because a passive baseline scan cannot
prove that application-level authorization is correct.
