# Museum Relay

[Open the live page](https://whatever0148-cmd.github.io/MuseumRelay/public/)

To try the assistant for free, open ⚙ AI model settings on the page and select **Connect with OpenRouter**: it makes a key on a free OpenRouter account and uses a free model, with no card needed (free models have a daily limit). If it says the free model is busy (HTTP 429), open Advanced settings, set Model to `nvidia/nemotron-3.5-super-vl:free` and select Save and start. On Dec 19, 2026 the default free model was rate-limited upstream, and this one answered using the site's own tools.

Plan one day across two museums, the Archive of Form and the Bay Museum. Both have timed
entries, and a one-way shuttle runs between them. Museum Relay checks both orders, every
entry and every departure, keeps the arrival buffer you ask for, and shows the rule-by-rule
evidence for each route. Ask its assistant for a day that fits, or ask whether a day you
have in mind works.

Built by Ahmed (BS Artificial Intelligence, University of Management and Technology,
Lahore) for the Open Agentic Web Challenge. The museums and schedules are fictional. An AI coding assistant (Claude) wrote most of the code, directed by Ahmed.

Network: https://whatever0148-cmd.github.io/MuseumRelay/public/museum_relay.network.json

## Why

Two museums can both show open slots and still not fit in one day. The shuttle runs one
way at set times, the first visit has to end before it leaves, and people want a few
minutes after they arrive before the next entry. Finding a slot is half the problem.
Checking the transfer is what makes the day usable, and a planner should say when no day
works.

## How it works

- `public/relay.js` holds the schedule and the rules: timed entries, one-way departures,
  the six checks a route must pass, ranking, the closest misses when nothing fits, the smallest single change that makes a day fit, and the
  check of a day the visitor proposes. Plain JavaScript with tests and no page access.
- The page's planner calls that code directly. It works with no AI and no key.
- The assistant is a two-agent network run in the visitor's browser by the Open Agentic
  Web reference runtime:
  - `museum_relay_curator` talks to the visitor and plans days with the site's tools.
  - `museum_relay_route_checker` checks a day the visitor proposes, rule by rule, and
    finds the closest fix. It cannot see the chat, so the curator sends it every time.
- Every time, entry, departure and waiting time comes from a tool result. The model
  explains; the code checks.
- The action bridge (`public/bridge/`) shares five reads with every agent site:
  `get_rules`, `timed_entries`, `shuttle_departures`, `plan_day` and `check_route`. A
  city guide or travel assistant can call Museum Relay's network and get checked routes
  instead of guessing.

## Privacy

The planner runs in the browser and sends nothing. The assistant sends the visitor's
messages, and the page data it reads, to the LLM provider the visitor picks in
**⚙ AI model settings**. The site does not pay for model calls, so the visitor brings a
key (or signs in with OpenRouter or Otari). Museum Relay books nothing and asks for no
name, email or payment details.

## Limits

- Two fictional museums, one day, local time. No bookings, prices, live availability or
  walking routes.
- The buffer applies after the shuttle arrives.

## Run it

With Node.js 22 or newer and a copy of
[agentic-web](https://github.com/cognizant-ai-labs/agentic-web) next to this folder:

```shell
cd public
node --test "tests/*.test.mjs"
node ../../agentic-web/skills/agentify-website/scripts/build_network.mjs museum_relay.hocon --manifest agent-manifest.json --check
node ../../agentic-web/skills/agentify-website/scripts/serve_site.mjs . --port 8080
```

Then open http://127.0.0.1:8080/. On `localhost` and `127.0.0.1` the runtime keeps saved
setups, keys included, in a cookie for every local port, so use a key with a low spending
limit and delete the setup afterwards.

`museum_relay.hocon` is the source of the network. After changing it, run
`build_network.mjs` without `--check` to write `museum_relay.network.json`,
`agent-mcp.json`, `.well-known/` and `bridge/agent-manifest.json` again.

The `check` workflow runs the tests, checks the network file and runs the challenge's
conformance check on the page in Chrome, on every push.

## Files (in `public/`)

| File | What it is |
| --- | --- |
| `index.html`, `style.css`, `script.js` | The page: planner, route card, assistant |
| `relay.js` | The schedule and the route rules |
| `relay-tools.js` | Input schemas shared by the page's actions and the bridge |
| `site-actions.js` | The page's actions for the agents |
| `site.js` | Mounts the assistant |
| `museum_relay.hocon` | The agent network source |
| `museum_relay.network.json` | The built network |
| `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` | Manifest and discovery files |
| `bridge/` | The action bridge other sites call |
| `runtime/` | The Open Agentic Web browser runtime, copied unchanged |
| `tests/` | Tests for the rules, the agents and the page |

## What changed during the challenge

The first version (December 15) planned routes with its own rule-based runtime. This
version moves the planner onto the reference runtime with a real model, adds the route
checker agent, rule-by-rule evidence, closest misses, ranking choices and the action
bridge, and passes the challenge's conformance file check.
