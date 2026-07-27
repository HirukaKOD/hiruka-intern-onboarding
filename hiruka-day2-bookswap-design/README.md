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
