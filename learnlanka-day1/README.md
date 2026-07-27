<<<<<<< HEAD
# LearnLanka Day 1 Submission

Prepared by **Hiruka Sathnindu**.

This version uses simple language and contains the minimum required work for the Day 1 challenge.

## Files

- `hiruka-sathnindu-day1-requirements.md`
- `hiruka-sathnindu-day1-user-stories.md`
- `hiruka-sathnindu-day1-ambiguity-log.md`
- `hiruka-sathnindu-day1-context-diagram.png`

## What Each File Contains

### Requirements document
Explains the problem, three users, system functions, measurable quality requirements, assumptions, and items not included in the first version.

### User stories
Contains six simple user stories for the Student, Tutor, and Operations Admin. Each story includes Given/When/Then acceptance criteria and an INVEST check.

### Ambiguity log
Contains twelve unclear points from the brief, questions for the founders, priorities, a summary, and a short reflection.

### Context diagram
Shows three people, the LearnLanka Platform, and four external systems: PayHere, Daily.co/100ms, Sampath Vishwa, and SMS Gateway.

## Submission Checklist

- [x] Requirements document contains all six required sections.
- [x] Functional requirements are grouped by persona.
- [x] Non-functional requirements have measurable targets.
- [x] At least six assumptions are included.
- [x] At least four out-of-scope items are included.
- [x] Six user stories cover all three personas.
- [x] Every story has Given/When/Then acceptance criteria.
- [x] At least one story includes a non-functional requirement.
- [x] Twelve ambiguity items are included.
- [x] Context diagram has three people and four external systems.

## Main lesson I learned
  - The main idea is that developers should not start cording immediately. First they should understand,
  **What problem is being sloved**
  **who will use the system**
  **what the system must do**
  **How well it must perform**
  **what is inside and outside the project boundary**
  **Which reqs are unclear**

## The C4 diagram levels
1. Context diagram
2. Container diagram
3. Component diagram
4. Code diagram

## REST APIs
- ia an architectural style designed for network-based applications to commiunicate over the web.

**Client**--------->|HTTP| |URL|--------->**Server**
                    GET                        
                    POST
                    DELETE
                    PUT
=======
# BookSwap — Day 2 Backend Design

A per-building community marketplace for neighbours to list, search, borrow, and lend books.
This repo is a **design deliverable** (no application code) that another developer could pick up
on Day 3 and implement.

## Repository layout

```
hiruka-day2-bookswap-design/
├── openapi/
│   └── hiruka-day2-bookswap-openapi.yaml    # OpenAPI 3.1 spec (validates clean)
├── decisions/
│   ├── hiruka-day2-storage-decisions.md     # storage + cache + queue memo
│   └── hiruka-day2-mock-report.md           # Prism mock smoke-test results
├── diagrams/
│   ├── hiruka-day2-container-diagram.png     # C4 Level 2 (render)
│   ├── container-diagram.drawio              # editable source (diagrams.net)
│   └── container-diagram.dot                 # Graphviz source that generated the PNG
└── README.md
```

## How to read the container diagram (5 sentences)

1. The **Member** actor only ever touches the **Mobile app** — never the API directly — which is
   why the only arrow out of the actor goes to the React Native client.
2. **Solid blue arrows are synchronous** request/response calls where the caller waits for an
   answer (mobile → API, API → SQL/Redis/Blob, API → Identity to validate the JWT).
3. **Dashed orange arrows are asynchronous** queue messages: the API drops a job on Azure Service
   Bus and returns immediately, and a separate worker consumes it later.
4. **Cache and Queue sit exactly where the decisions memo puts them** — Redis on the API's hot
   read paths, Service Bus between the API and the notification/digest worker.
5. Every box names its **technology and responsibility**, and every arrow names its **protocol**
   (HTTPS / TDS-SQL / RESP / AMQP) and a **verb-led action**, so the diagram doubles as an
   integration checklist for Sprint 0.

## Reproduce the checks

```bash
cd openapi
npx @apidevtools/swagger-cli validate hiruka-day2-bookswap-openapi.yaml   # -> valid
npx @stoplight/prism-cli mock hiruka-day2-bookswap-openapi.yaml --port 4010
# then run the 5 requests in decisions/hiruka-day2-mock-report.md
```
>>>>>>> 0cbc9604b3435cbab93f6121b6caa2cceed385a8
