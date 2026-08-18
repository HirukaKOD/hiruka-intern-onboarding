const test = require('node:test');
const assert = require('node:assert/strict');
const { categorise, OcrUnavailableError } = require('../src/categoriser');
const { LlmUnavailableError } = require('../src/llm-categoriser');
const { loadFixture } = require('./fixtures');

test('AC-01 happy path: clear meal receipt', async () => {
  const result = await categorise(loadFixture('meal-receipt'));
  assert.equal(result.category, 'Meals');
  assert.ok(result.confidence >= 0.7, `expected confidence >= 0.7, got ${result.confidence}`);
  assert.equal(result.source, 'llm');
  assert.equal(result.needs_review, false);
});

test('AC-02 ambiguous receipt is marked needs_review below the 0.6 threshold', async () => {
  const result = await categorise(loadFixture('ambiguous-receipt'));
  assert.equal(result.source, 'llm');
  assert.ok(result.confidence < 0.6, `expected an ambiguous receipt to score below 0.6, got ${result.confidence}`);
  assert.equal(result.needs_review, true);
});

test('AC-03 LLM unavailable falls back to rule-based with confidence <= 0.5', async () => {
  const fakeLlmClient = async () => {
    throw new LlmUnavailableError();
  };
  const result = await categorise(loadFixture('travel-receipt'), { llmClient: fakeLlmClient });
  assert.equal(result.category, 'Travel');
  assert.equal(result.source, 'rule-based');
  assert.ok(result.confidence <= 0.5, `expected confidence <= 0.5, got ${result.confidence}`);
});

test('AC-04 OCR cannot parse this receipt returns Other, not an error', async () => {
  const result = await categorise(loadFixture('unreadable-receipt'));
  assert.equal(result.category, 'Other');
  assert.equal(result.confidence, 0.0);
  assert.equal(result.source, 'rule-based');
  assert.equal(result.needs_review, true);
  assert.ok(result.message, 'expected a claimant-facing message');
});

test('AC-05 OCR service unavailable throws for the API layer to map to 502', async () => {
  await assert.rejects(() => categorise(loadFixture('ocr-service-down-receipt')), OcrUnavailableError);
});
