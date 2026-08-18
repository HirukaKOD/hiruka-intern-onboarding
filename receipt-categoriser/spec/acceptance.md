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
**And** the claimant is shown "Needs review" in the UI whenever `needs_review`
is `true`

## AC-03 LLM unavailable — fallback
**Given** Azure OpenAI is returning `503` or timing out
**When** the claimant uploads a valid receipt
**Then** the response is `200 OK` (not an error) with `"source": "rule-based"`
and `confidence <= 0.5`
**And** the categoriser does not retry against Azure OpenAI more than once
before falling back, so p95 latency stays under 4 seconds

## AC-04 OCR cannot parse this receipt
**Given** an uploaded image that Azure AI Document Intelligence processes
successfully as a service call, but returns no readable receipt fields
(blurry, non-receipt, or blank image)
**When** the claimant uploads it via the categorise endpoint
**Then** the response is `200 OK` with
`{ "category": "Other", "confidence": 0.0, "source": "rule-based", "needs_review": true }`
**And** the response includes a claimant-facing message telling them to
choose a category manually

## AC-05 OCR service unavailable
**Given** Azure AI Document Intelligence itself cannot be reached (connection
failure, not a per-image parsing failure)
**When** the claimant uploads a valid receipt
**Then** the response is `502` with `{ "error": { "code": "upstream_ocr_unavailable" } }`
**And** no `categoriser.suggested` event is emitted for this attempt

## AC-06 Oversized payload
**Given** a JPEG receipt file of 10,485,761 bytes (1 byte over the 10 MB cap)
**When** the claimant attempts to upload it
**Then** the response is `413` with `{ "error": { "code": "receipt_too_large" } }`
**And** no OCR or LLM call is made for this request

## AC-07 PII boundary
**Given** a receipt containing a customer name and a partially printed card
number (last 4 digits)
**When** the request is processed and a suggestion is returned
**Then** the `categoriser.suggested` customEvent payload contains only the
allow-listed fields (category, confidence, source, needs_review, latency_ms)
**And** the payload contains no name, no card digits, no OCR text, and no
receipt image data in any field
