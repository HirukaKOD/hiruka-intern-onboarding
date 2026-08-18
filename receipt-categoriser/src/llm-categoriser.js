// LLM-backed suggestion path. In the real system this calls Azure OpenAI
// (gpt-4.1 family, BISTEC tenant) with the OCR'd receipt text. This first cut
// has no Azure OpenAI credentials wired up, so `callAzureOpenAiStub` stands
// in for that call. It is injected as `llmClient` so it can be swapped for
// the real Azure OpenAI client later, and swapped for a failing fake in
// tests, without touching categoriser.js.

class LlmUnavailableError extends Error {
  constructor(message = 'LLM upstream unavailable') {
    super(message);
    this.name = 'LlmUnavailableError';
  }
}

const KEYWORDS = {
  Meals: ['restaurant', 'cafe', 'food', 'lunch', 'dinner', 'breakfast', 'rice', 'curry', 'coffee', 'bill'],
  Travel: ['taxi', 'airport', 'flight', 'uber', 'pickme', 'bus', 'train', 'fuel', 'petrol', 'mileage'],
  Lodging: ['hotel', 'inn', 'lodging', 'resort', 'guesthouse', 'room'],
  'Office Supplies': ['stationery', 'paper', 'pen', 'printer', 'ink', 'notebook', 'staples', 'supplies'],
};

async function callAzureOpenAiStub(ocrText) {
  const text = (ocrText || '').toLowerCase();
  const scores = Object.entries(KEYWORDS)
    .map(([category, words]) => ({ category, hits: words.filter((word) => text.includes(word)).length }))
    .sort((a, b) => b.hits - a.hits);

  const [top, runnerUp] = scores;
  if (!top || top.hits === 0) {
    return { category: 'Other', confidence: 0.3 };
  }

  // A close runner-up means the receipt genuinely reads as mixed/ambiguous
  // (spec Example 2) rather than clearly belonging to one category, so
  // confidence should drop, not just default to "whoever scored highest".
  const margin = runnerUp ? top.hits - runnerUp.hits : top.hits;
  const confidence = margin <= 0 ? 0.5 : Math.min(0.95, 0.4 + margin * 0.15 + top.hits * 0.05);
  return { category: top.category, confidence };
}

async function categoriseWithLlm(ocrText, llmClient = callAzureOpenAiStub) {
  const { category, confidence } = await llmClient(ocrText);
  return { category, confidence, source: 'llm' };
}

module.exports = { categoriseWithLlm, callAzureOpenAiStub, LlmUnavailableError };
