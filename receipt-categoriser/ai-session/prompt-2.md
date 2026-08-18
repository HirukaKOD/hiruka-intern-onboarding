Good catch on the sentinel value — that's not in the spec and it's exactly
the kind of invented behaviour the constraints told you to avoid. Fix it:

- Remove the `__FORCE_LLM_FAILURE__` string from fixtures entirely; fixture
  OCR text should only ever look like real receipt content.
- Simulate an LLM outage by injecting a fake `llmClient` function directly
  into `categorise(receipt, { llmClient })` from the test, not by encoding
  failure into the receipt data.
- Re-run the acceptance tests and confirm AC-01 through AC-05 still pass
  after the change.
