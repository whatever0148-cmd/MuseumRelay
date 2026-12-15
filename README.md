# Museum Relay

[Open the live demo](https://whatever0148-cmd.github.io/MuseumRelay/public/)

Plan one day across two fictional museums. The browser searches both orders, checks the shuttle direction and departure, reserves the requested arrival margin and ranks feasible combinations by finish time then idle minutes.

## Run locally

1. Open a terminal in the MuseumRelay folder.
2. Run `node --test test.mjs` with Node 24. Use free ports 8311 and 8312.
3. Run `node server.mjs`.
4. Open http://127.0.0.1:8311/ and select Find my route. Open Network settings to exercise a separate origin or MCP.
5. Stop the server with Control C before testing again.

No installs, credentials, audio or external services. Both listeners bind to loopback. The second listener mirrors the static files to demonstrate browser origin separation.

## Public bundle

GitHub Pages can serve the repository root with the app at `/MuseumRelay/public/`. No build or path substitutions are needed. The published manifest permits only the same origin. The app removes development controls and rejects local MCP and second origin options outside the exact development base. The Node server adds the loopback permission only to the development response. Preserve JavaScript MIME types for modules and allow CORS for public JSON if accepting external callers.

The museum network URL ends in /museum. Resolve agent-manifest.json, museum.network.json and links.json relative to the site base. The transfers network at /peer/transfers has its own manifest and schedule. Import run from runtime.mjs and call `await run({start:540,end:960,buffer:10,accessible:false})` in a page at that base. Times are integer minutes since midnight. Empty results mean no feasible trip. Failures throw. Inspect agent activity for fetches and delegation.

## Scope against the [MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)

Resolved JSON uses Neuro SAN style tools and function schemas. The caller loads exact names, runs peer decisions locally and ignores peer inference settings. Only the four planning fields enter the network. Artifact fetches omit credentials and reject redirects. Each second origin fetch requires consent. Execution is serial with four agent or action invocations, depth two, three turns per agent, five artifact requests, four optional MCP requests and a 30 second timeout. MCP sends the four fields to the local server for a read and checks against the site schedule.

## Optional inference

The default router runs deterministic rules. If the browser reports an installed [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) model as available, select Use on device AI and optionally enter a ranking preference such as “I want a late start”. The equivalent runtime options are `{ai:true, preference:"I want a late start"}`. One browser session streams constrained JSON decisions for the curator and admissions agents. The runtime validates tool selections, binds arguments to checked form values and computes feasibility independently. The preference can change ranking among valid results only. Inspect agent activity for the selected ranking. The dispatcher uses rules. Each run makes at most four model prompts. Model failures stop the run. No model installation request, remote inference, API credentials or BYOK.

## Remaining limits

This is a restricted implementation. Default inference is symbolic. Native model availability and structured output depend on the browser. Roles, schemas, names, peer paths and read actions are constrained to this bundle. Peer instructions are never used as model prompts. No arbitrary network execution, remote MCP, write capabilities, private field forwarding or general conversation. MCP supports only the included development service. Schedules and step free labels are fictional. No bookings, live availability or walking estimates. Buffer applies only after the shuttle.

Node tests use real local servers, simulated Pages retrieval and a mock streaming model. The published browser planner returned seven sample routes and the next route control worked. Native model validation, public CORS and general interoperability remain unverified.
