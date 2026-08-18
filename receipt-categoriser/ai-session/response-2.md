Fixed. `tests/fixtures.js` no longer has any sentinel/magic values — every
fixture's `ocrText` is now plausible real receipt text. AC-03 now looks like:

```js
test('AC-03 LLM unavailable falls back to rule-based with confidence <= 0.5', async () => {
  const fakeLlmClient = async () => {
    throw new LlmUnavailableError();
  };
  const result = await categorise(loadFixture('travel-receipt'), { llmClient: fakeLlmClient });
  assert.equal(result.source, 'rule-based');
  assert.ok(result.confidence <= 0.5);
});
```

The outage is now simulated at the actual seam the spec describes (the LLM
call failing), via dependency injection on `categorise()`'s existing `deps`
parameter — no change to `categoriser.js` or `llm-categoriser.js` was
needed, since `llmClient` was already injectable.

Ran `node --test` after the change:

```
✔ AC-01 happy path: clear meal receipt
✔ AC-02 ambiguous receipt is marked needs_review below the 0.6 threshold
✔ AC-03 LLM unavailable falls back to rule-based with confidence <= 0.5
✔ AC-04 OCR cannot parse this receipt returns Other, not an error
✔ AC-05 OCR service unavailable throws for the API layer to map to 502
tests 5, pass 5, fail 0
```

Remaining open item carried into the implementation report: AC-06
(oversized payload) and AC-07 (PII boundary) aren't exercised by these tests
because they belong to the HTTP endpoint and the Application Insights
logging wrapper, neither of which exists yet in this first cut — only
`categorise()` and its two collaborators were in scope per the prompt's
"touch only files under src/ and tests/" constraint.
