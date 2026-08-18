## Ambiguities before writing code

1. The Contract only defines the *HTTP* shape (502 for OCR-service-down,
   200 for everything else). It doesn't say what the internal JS function
   should do when OCR is down — return an error-shaped object, or throw?
   I'll throw a typed `OcrUnavailableError` and assume an HTTP-layer wrapper
   (out of scope for this cut) catches it and maps it to 502, since that
   keeps `categorise()`'s success-path return shape uniform.
2. There are no real Azure OpenAI/Document Intelligence credentials in this
   environment. I'll build the LLM and OCR calls as injectable functions
   with the same shape a real client would have, so swapping in the real
   client later doesn't touch `categoriser.js` or the tests.
3. The confidence formula for both the rule-based and LLM-stub paths isn't
   specified — only the `0.6` needs-review threshold and the `<= 0.5`
   fallback cap are given. Any formula I write is a placeholder for real
   model/rule output.
4. AC-03 needs a way to simulate "LLM unavailable" without a real Azure
   OpenAI client to fail. I don't yet have a clean way to do this — noting
   it and coming back to it below.

## First implementation pass

`src/rule-based-categoriser.js` and `src/categoriser.js` are as in the final
version (see `spec/spec.md` implementation). For `src/llm-categoriser.js`
and the test fixtures, my first pass simulated an LLM outage like this:

```js
// tests/fixtures.js (first draft)
'llm-down-receipt': { ocrAvailable: true, ocrText: '__FORCE_LLM_FAILURE__' },
```

```js
// src/llm-categoriser.js (first draft, callAzureOpenAiStub)
async function callAzureOpenAiStub(ocrText) {
  if (ocrText === '__FORCE_LLM_FAILURE__') {
    throw new LlmUnavailableError();
  }
  // ...keyword scoring as normal
}
```

This made AC-03 pass, but it's a real deviation from the spec: it invents a
magic sentinel value baked into what's supposed to look like real OCR'd
receipt text. Nothing in the spec or acceptance criteria mentions a
`__FORCE_LLM_FAILURE__` field or convention — a future reader of the fixture
file could easily mistake it for real receipt content, and it silently
couples the fixture data format to a test-only trick instead of testing the
actual fallback *mechanism* (an LLM client failing).

Flagging this now rather than shipping it — see prompt-2 for the fix.
