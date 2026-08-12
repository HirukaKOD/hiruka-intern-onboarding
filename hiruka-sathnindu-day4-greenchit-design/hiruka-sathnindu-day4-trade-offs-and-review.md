# GreenChit — Trade-offs and Design Review

**Author:** Hiruka Sathnindu  
**Prepared:** 2026-08-10

## Setup

- **Option A:** App Service modular monolith—one release artifact containing the Web App, Claims API, and hosted background handlers.
- **Option B:** Azure Container Apps split—separate API, notification worker, and export worker containers.
- Six quality attributes were weighted by the current team and business situation. A score is an argument backed by a written reason, not an automatic decision.
- Full scoring and sensitivity analysis: [`trade-offs/hosting-options.md`](trade-offs/hosting-options.md).

## Results summary

| Metric | Target | Achieved |
|---|---:|---:|
| Quality attributes scored | 6 | 6 |
| Option score cells with a written justification | 12 | 12 |
| Decision-affecting attributes identified | 2–3 | 2 |
| Required ADRs present and dated | At least 4 | 5 |
| Feedback received from another pair | 3 strengths, 3 risks, 2 actions | **Pending paired review** |
| Feedback given to another pair | 3 strengths, 3 risks, 2 actions | **Pending paired review** |

## Decision and rationale

We choose **Option A: App Service modular monolith**. The two decision-driving attributes are **time-to-first-deploy** and **operability for a ten-person team**. The team has a six-week deadline, low forecast traffic, and limited container/IaC experience. App Service gives up independent module deployment and per-worker scaling, but those benefits do not currently outweigh delivery and operational risk. ADR-0002 defines measurable triggers for revisiting the decision.

## Design review feedback received from another pair

> This section must contain the other pair’s real words or an accurate summary agreed with them. It is intentionally not fabricated in advance.

**Reviewing pair / names:** ____________________  
**Review date and time:** ____________________

### Three strengths they identified

1. **File/diagram and specific evidence:** ________________________________________________
2. **File/diagram and specific evidence:** ________________________________________________
3. **File/diagram and specific evidence:** ________________________________________________

### Three weaknesses or risks they identified

1. **Risk, affected requirement, and likely impact:** ______________________________________
2. **Risk, affected requirement, and likely impact:** ______________________________________
3. **Risk, affected requirement, and likely impact:** ______________________________________

### Two actionable improvements they requested

1. **Exact file/section + exact proposed change:** _________________________________________
2. **Exact file/section + exact proposed change:** _________________________________________

### Response to received feedback

| Feedback item | Accept / reject | Reason | ADR or file changed |
|---|---|---|---|
| 1 |  |  |  |
| 2 |  |  |  |

## Design review feedback given to another pair

> Complete this while looking at the other pair’s actual pack. Do not copy the example wording or claim a review that did not happen.

**Pair reviewed / names:** ____________________  
**Review date and time:** ____________________

### Three strengths in their design

1. **File/diagram and specific evidence:** ________________________________________________
2. **File/diagram and specific evidence:** ________________________________________________
3. **File/diagram and specific evidence:** ________________________________________________

### Three weaknesses or risks in their design

1. **Risk, affected requirement, and likely impact:** ______________________________________
2. **Risk, affected requirement, and likely impact:** ______________________________________
3. **Risk, affected requirement, and likely impact:** ______________________________________

### Two actionable improvements given

1. **Exact file/section + exact proposed change:** _________________________________________
2. **Exact file/section + exact proposed change:** _________________________________________

## Review checklist to use in the session

- Does the Level 2 diagram show every runtime container with technology and responsibility?
- Does the Level 3 diagram zoom into exactly the Claims API and include auth, claims, receipts, notifications, and audit?
- Does every relationship start with a verb and show a protocol?
- Do the sequence lifelines use the same names as Level 2?
- Does the happy path reach manager approval, and does an `alt` or `opt` show a real failure?
- Does the design explain how 50 MB of receipts and a 1.5-second submit target can both be true?
- Is every state transition written atomically with its audit event?
- Can a logged-in but unauthorized employee access another claim through any endpoint or receipt URL?
- Does each ADR name something that becomes harder and at least one rejected alternative?
- Does the trade-off decision name the one or two attributes that actually drove it?

