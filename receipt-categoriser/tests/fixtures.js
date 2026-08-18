// Stand-ins for what Azure AI Document Intelligence would have returned for
// each receipt image. This first cut doesn't call real OCR, so fixtures
// encode the OCR output directly rather than an actual image file.
const FIXTURES = {
  'meal-receipt': { ocrAvailable: true, ocrText: 'Restaurant Bill - 2 rice and curry, 1 coffee - Total LKR 2400' },
  'ambiguous-receipt': { ocrAvailable: true, ocrText: 'Lunch LKR 800, A4 paper LKR 800' },
  'travel-receipt': { ocrAvailable: true, ocrText: 'Airport taxi to terminal 1 LKR 3500' },
  'unreadable-receipt': { ocrAvailable: true, ocrText: null },
  'ocr-service-down-receipt': { ocrAvailable: false, ocrText: undefined },
};

function loadFixture(name) {
  const fixture = FIXTURES[name];
  if (!fixture) {
    throw new Error(`Unknown fixture: ${name}`);
  }
  return { ...fixture };
}

module.exports = { loadFixture };
