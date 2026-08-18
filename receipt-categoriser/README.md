# Receipt Categoriser — First Cut

Spec-driven implementation for the Day 5 challenge. See `spec/spec.md` and
`spec/acceptance.md` for the source of truth; `ai-session/` has the real
prompts/responses used to produce this code.

## Run the tests

```bash
cd receipt-categoriser
npm test        # same as: node --test
```

No install step — this uses Node's built-in test runner (Node 18+), so
there are zero extra dependencies to `npm install`.

## What this first cut is (and isn't)

- `src/categoriser.js` orchestrates: LLM path first, rule-based fallback on
  `LlmUnavailableError`, `Other`/rule-based when there's no OCR text, and it
  throws `OcrUnavailableError` when the OCR *service* itself is down.
- `src/llm-categoriser.js` and `src/rule-based-categoriser.js` are
  independent — the fallback doesn't call into or depend on the LLM module.
- There is **no real Azure OpenAI or Document Intelligence call** in this
  cut. `callAzureOpenAiStub` in `llm-categoriser.js` is a keyword-based
  stand-in with the same `async (ocrText) => { category, confidence }`
  shape a real Azure OpenAI client would have — swapping it for the real
  client shouldn't require touching `categoriser.js` or the tests.
- Turning an actual uploaded image into `{ ocrAvailable, ocrText }` (the
  real Document Intelligence call, the HTTP endpoint, the 400/413 input
  validation, and the Application Insights logging) is intentionally out of
  this cut's scope — see the AI Implementation Report for why.

## Tests vs. acceptance criteria

`tests/acceptance.test.js` automates AC-01 through AC-05. AC-06 (oversized
payload) and AC-07 (PII boundary) belong to the HTTP/logging layer that
isn't built yet in this first cut, not to `categorise()` itself.
