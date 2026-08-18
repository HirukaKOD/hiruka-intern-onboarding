# Receipt Categoriser — AI-Driven Implementation Report

| # | What I asked the AI | What it produced | Did it match the spec? | My fix / follow-up |
|---|---|---|---|---|
| 1 | First implementation pass: spec-led prompt in `ai-session/prompt-1.md`, asking for `categoriser.js`, `llm-categoriser.js`, `rule-based-categoriser.js` and tests, with explicit "list ambiguities first, don't invent fields" constraints | 4 genuine ambiguities listed (throw-vs-return for OCR-down, no real Azure creds, unspecified confidence formula, no way to simulate LLM failure), plus a working first draft — but the LLM-failure simulation used a `__FORCE_LLM_FAILURE__` magic string baked into fixture OCR text | **Partial** — the core categorise/fallback logic matched the spec, but the magic-string sentinel was an invented test-only convention not present anywhere in the spec, embedded inside data that's supposed to represent real receipt content | Sent `ai-session/prompt-2.md` telling it to remove the sentinel and simulate the outage via `llmClient` dependency injection instead — see row 2 |
| 2 | Follow-up: remove the sentinel value, simulate LLM outage via `llmClient` injection, re-run tests | Rewrote `tests/fixtures.js` (removed the sentinel), updated AC-03 to pass a fake `llmClient` directly; no changes needed to `categoriser.js` since `llmClient` was already an injectable dependency | **Yes** | Ran `node --test`: all 5 automated criteria (AC-01–AC-05) passed. Accepted as final. |

## Where automated coverage stops

AC-06 (oversized payload) and AC-07 (PII boundary) are **not** exercised by
`tests/acceptance.test.js`. Both criteria live at the HTTP-endpoint layer
(request size limit) and the Application Insights logging wrapper — neither
exists in this cut, since the prompt scoped work to `src/` and `tests/` only
and the spec's own repo structure doesn't include an endpoint/logger module.
This is a deliberate scope boundary of the "first cut," not an oversight —
noted here so it isn't mistaken for silently-dropped coverage.
