You are implementing a feature in JavaScript (Node.js). Below is the complete
spec and acceptance criteria. Implement the feature so that all acceptance
criteria can be made to pass with a small test runner.

Constraints:
- Touch only files under `src/` and `tests/`
- Use a plain console/no-op logger; do not add new dependencies (use Node's
  built-in `node:test` runner, not Jest/Mocha)
- Do NOT invent fields, endpoints, or behaviour not in the spec
- Before writing code, list any ambiguities in the spec you would want
  clarified

---

# Receipt Categoriser — Feature Spec v0.1

## 1. Why

Claimants currently pick an expense category by hand after uploading a receipt.
This is slow and inconsistent — different claimants categorise the same kind of
expense differently, which creates avoidable recategorisation work for managers
and Finance during claim review. The Receipt Categoriser suggests a category
automatically from the receipt content; the claimant still confirms or changes
it before the claim is submitted, so accountability for the final category
stays with them.

**Metric this feature is expected to move:** median time-to-categorise per
claim (time between receipt upload and the claimant confirming a category),
targeting a measurable reduction over a pilot period. Acceptance/override
rates are tracked as secondary signals, not the primary target.

## 2. Scope

**In scope**
- Suggest one of five categories (Meals, Travel, Lodging, Office Supplies,
  Other) for a single uploaded receipt image, with a confidence score.
- Let the claimant accept or override the suggestion before the claim is
  submitted.
- Fall back to a rule-based suggestion when the LLM is unavailable, and log
  every suggestion (and the claimant's eventual decision) for later model
  evaluation.

**Affects these Day 4 containers/services**
- GreenChit web app — adds the upload → suggestion → confirm UI step.
- GreenChit Claims API — hosts the new endpoint, calls OCR + LLM, applies
  fallback logic. No new microservice is introduced.
- Azure AI Document Intelligence and Azure OpenAI (BISTEC tenant) — called by
  the Claims API as external dependencies.
- Application Insights — receives the new `categoriser.suggested` event.

## 3. Contract

### Inputs
- `POST /claims/{claimId}/receipts/categorise`, `multipart/form-data`, one
  part named `receipt`.
- `receipt`: JPEG or PNG, ≤ 10 MB, declared MIME type must match the file's
  actual signature.
- `claimId`: path parameter; must reference a claim owned by the
  authenticated caller.

### Outputs (200 OK)
```json
{ "category": "Meals", "confidence": 0.87, "source": "llm", "needs_review": false }
```
| Field | Type | Rules |
|---|---|---|
| `category` | enum | `Meals \| Travel \| Lodging \| Office Supplies \| Other` |
| `confidence` | float | 0.0–1.0 |
| `source` | enum | `"llm" \| "rule-based"` |
| `needs_review` | boolean | `true` iff `confidence < 0.6`; derived, not independently settable |

### Errors
| Status | Code | Condition |
|---|---|---|
| 400 | `invalid_claim_id` / `unsupported_receipt_type` | bad claim ID, or file isn't a valid JPEG/PNG |
| 401 | `unauthenticated` | caller not authenticated |
| 403 | `claim_forbidden` | caller doesn't own the claim |
| 404 | `categoriser_disabled` | feature flag is off |
| 413 | `receipt_too_large` | receipt > 10 MB |
| 502 | `upstream_ocr_unavailable` | Document Intelligence service itself is unreachable/down |

**Not an error — OCR-can't-read-this-receipt path:** OCR runs but can't
extract readable fields from *this specific* receipt (blurry, unreadable,
non-receipt image). This returns `200 OK` with `category: "Other"`,
`confidence: 0.0`, `source: "rule-based"`, `needs_review: true`, and a clear
claimant-facing message. This is distinct from the 502 case above, where the
OCR *service* itself cannot be reached at all.

**LLM outage:** a transient Azure OpenAI failure also returns `200 OK` using
the rule-based path, `source: "rule-based"`, `confidence ≤ 0.5`. This is the
NFR-required fallback, not an error response.

### Side effects
- Emits an Application Insights `customEvent` named `categoriser.suggested`
  with category, confidence, source, needs_review, and latency (ms).
- The event payload never contains receipt bytes, OCR text, merchant/customer
  names, card numbers, or any other PII.

## 6. Out of scope
- Multi-receipt batch upload.
- Auto-submission of a claim without claimant confirmation.
- Active learning / retraining the model from claimant overrides in v1.
- A dashboard for Finance showing override rates by category.
- OCR support for PDF, HEIC, or handwritten-only receipts.

---

# Receipt Categoriser — Acceptance Criteria

## AC-01 Happy path: clear meal receipt
**Given** a receipt image of a restaurant bill totalling LKR 2,400 with clearly
readable food-related line items
**When** the claimant uploads it via `POST /claims/{id}/receipts/categorise`
**Then** the response is `200 OK` with
`{ "category": "Meals", "confidence": >= 0.7, "source": "llm", "needs_review": false }`
**And** an Application Insights `customEvent` named `categoriser.suggested`
is emitted within 4 seconds of the upload completing

## AC-02 Ambiguous receipt
**Given** a receipt containing both food items and stationery items with no
single dominant category
**When** the claimant uploads it via the categorise endpoint
**Then** the response is `200 OK` with a `category` chosen from the five
allowed values, a `confidence` between 0.0 and 1.0, and `needs_review: true`
whenever `confidence < 0.6`

## AC-03 LLM unavailable — fallback
**Given** Azure OpenAI is returning `503` or timing out
**When** the claimant uploads a valid receipt
**Then** the response is `200 OK` (not an error) with `"source": "rule-based"`
and `confidence <= 0.5`

## AC-04 OCR cannot parse this receipt
**Given** an uploaded image that Document Intelligence processes successfully
as a service call, but returns no readable receipt fields
**When** the claimant uploads it via the categorise endpoint
**Then** the response is `200 OK` with category `Other`, confidence `0.0`,
source `rule-based`, `needs_review: true`, and a claimant-facing message

## AC-05 OCR service unavailable
**Given** Document Intelligence itself cannot be reached
**When** the claimant uploads a valid receipt
**Then** the response is `502` with code `upstream_ocr_unavailable`

## AC-06 Oversized payload
**Given** a JPEG receipt file of 10,485,761 bytes
**When** the claimant attempts to upload it
**Then** the response is `413` with code `receipt_too_large`

## AC-07 PII boundary
**Given** a receipt containing a customer name and a partial card number
**When** a suggestion is returned
**Then** the `categoriser.suggested` customEvent payload contains only
allow-listed fields and no PII
