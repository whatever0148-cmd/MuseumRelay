# Open Agentic Web Challenge: submission text for Museum Relay

Paste these into the MuseumRelay draft on Devpost. Fields marked "his" need Ahmed.

## Project name

MuseumRelay

## Elevator pitch (200 characters max)

Both museums have openings, but can you make the second door on time? Museum Relay's agents check every entry, the one-way shuttle and your buffer, and show the evidence for each route.

## About the project

## Two tickets, one missed shuttle
Two museums can both show open slots and still not fit in one day. The shuttle between them runs one way at set times, the first visit has to end before it leaves, and people want a few minutes after they arrive before the next entry. Finding a slot is half the problem. Checking the transfer is what makes the day usable.

## What it does
- Plans one day across the Archive of Form and the Bay Museum: both orders, every timed entry, every shuttle departure, ranked by earliest finish, least waiting or latest start.
- Shows each route with the six rules it passes and the times behind each check.
- When nothing fits, says so, gives the closest misses with the one rule each breaks, and offers the smallest single change that works ("Finish by 12:45 instead of 12:30") as a button.
- Checks a day the visitor proposes ("Archive at 9, the 10:35 shuttle, Bay Museum at 11:15") and, when it fails, names the failing check and the closest fix.
- The planner on the page works with no AI and no key.

## How it is built on the open agentic web
- A two-agent network in Neuro SAN's data model, published as `museum_relay.network.json` with an `agent-manifest.json`, run in the visitor's browser by the challenge's reference runtime with the visitor's own key (BYOK, Otari or OpenRouter).
- `museum_relay_curator` plans days. `museum_relay_route_checker` is a separate workflow that verifies a proposed day; it cannot see the chat, so the curator sends it every time.
- Seven grounded site actions wrap the same code the page uses (`relay.js`): rules, timed entries, departures, plan the day, check a route, read the page and show a route on the page. Every time in an answer comes from a tool result.
- An action bridge shares five reads with every agent site, so a city guide or travel assistant can ask Museum Relay for checked routes.
- The challenge's conformance check passes in full, files and page (run locally in headless Chrome on Dec 19), and a GitHub workflow runs the tests and the page check on every push.

## How to test it for free
Open the live page and use the planner, which needs no AI. For the assistant, open ⚙ AI model settings and select Connect with OpenRouter: it makes a key on a free OpenRouter account and uses a free model, with no card needed. A Google AI Studio or Groq free-tier key, or an Otari key, also works. If it says the free model is busy (HTTP 429), open Advanced settings, set Model to `nvidia/nemotron-3.5-super-vl:free` and select Save and start. On Dec 19, 2026 the default free model was rate-limited upstream, and this one answered using the site's own tools.

## How it is tested
27 tests, including one that compares the planner with a separately written count on more than 5,000 windows, and tests that run the real agent runtime with a scripted model.

## What I learned
Verification is the product. The planner checks constraints in code and can return "no route", and the agents only explain what the checks found.

## What changed during the challenge
The first version (December 15) used its own rule-based runtime. This version moves onto the reference runtime with a real model, adds the route checker agent, rule-by-rule evidence, closest misses, ranking choices and the action bridge.

## Scope and credits
Fictional museums and schedules. No bookings, prices or live availability. Built with help from AI coding tools (OpenAI Codex for the first version, Claude for this one), with me directing and reviewing.

## Built with

javascript, html5, css3, neuro-san, open-agentic-web, byok, otari

## Try it out links

- https://whatever0148-cmd.github.io/MuseumRelay/public/
- https://github.com/whatever0148-cmd/MuseumRelay
- https://whatever0148-cmd.github.io/MuseumRelay/public/museum_relay.network.json

## Video (his)

Under 2 minutes, in the browser, in his own voice (the rules do not allow an AI voice). Script: docs/video-script.md.

## Otari feedback (his, only if he uses Otari)

His Otari account email and one or two sentences of his own feedback.

## Gallery images (docs/screenshots)

1. 1-planner.png: "The planner finds 7 routes for 09:00 to 16:00; the best finishes at 12:45 with the 10:35 shuttle."
2. 2-checks.png: "Why this route works: the six checks behind the route, each with its real times."
3. 3-no-route.png: "When nothing fits, Museum Relay says so and names the closest miss and the one rule it breaks."
