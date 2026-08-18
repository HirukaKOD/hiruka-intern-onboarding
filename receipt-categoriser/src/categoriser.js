const { categoriseWithLlm, LlmUnavailableError } = require('./llm-categoriser');
const { categoriseRuleBased } = require('./rule-based-categoriser');

const NEEDS_REVIEW_THRESHOLD = 0.6;

class OcrUnavailableError extends Error {
  constructor(message = 'OCR upstream unavailable') {
    super(message);
    this.name = 'OcrUnavailableError';
  }
}

function withNeedsReview(result, message = null) {
  return { ...result, needs_review: result.confidence < NEEDS_REVIEW_THRESHOLD, message };
}

// `receipt` is the already-OCR'd shape: { ocrAvailable, ocrText }.
// Turning an actual image into this shape (via Azure AI Document
// Intelligence) is the API layer's job, not this module's — see
// ai-implementation-prompt.md and the spec's Contract section for why that
// boundary was drawn here for this first cut.
async function categorise(receipt, deps = {}) {
  if (receipt.ocrAvailable === false) {
    throw new OcrUnavailableError();
  }

  if (receipt.ocrText === null || receipt.ocrText === undefined) {
    return withNeedsReview(
      { category: 'Other', confidence: 0.0, source: 'rule-based' },
      'We could not read this receipt. Please choose a category manually.'
    );
  }

  try {
    const result = await categoriseWithLlm(receipt.ocrText, deps.llmClient);
    return withNeedsReview(result);
  } catch (err) {
    if (err instanceof LlmUnavailableError) {
      return withNeedsReview(categoriseRuleBased(receipt.ocrText));
    }
    throw err;
  }
}

module.exports = { categorise, OcrUnavailableError };
