// Deterministic keyword-based fallback used when the LLM path is unavailable.
// Confidence is capped at 0.5 per AC-03 ("LLM unavailable falls back to
// rule-based" must report confidence <= 0.5) and per the spec's NFR that the
// categoriser must keep working, in a visibly lower-confidence way, during a
// transient Azure OpenAI outage.

const KEYWORDS = {
  Meals: ['restaurant', 'cafe', 'food', 'lunch', 'dinner', 'breakfast', 'rice', 'curry', 'coffee', 'bill'],
  Travel: ['taxi', 'airport', 'flight', 'uber', 'pickme', 'bus', 'train', 'fuel', 'petrol', 'mileage'],
  Lodging: ['hotel', 'inn', 'lodging', 'resort', 'guesthouse', 'room'],
  'Office Supplies': ['stationery', 'paper', 'pen', 'printer', 'ink', 'notebook', 'staples', 'supplies'],
};

function categoriseRuleBased(ocrText) {
  const text = (ocrText || '').toLowerCase();
  let best = { category: 'Other', hits: 0 };

  for (const [category, words] of Object.entries(KEYWORDS)) {
    const hits = words.filter((word) => text.includes(word)).length;
    if (hits > best.hits) {
      best = { category, hits };
    }
  }

  const confidence = best.hits === 0 ? 0.0 : Math.min(0.5, 0.2 + best.hits * 0.1);
  return { category: best.category, confidence, source: 'rule-based' };
}

module.exports = { categoriseRuleBased };
