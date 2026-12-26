// Museum Relay's schedule and route rules. Plain data and functions with no page access,
// so the page, the agents' actions and the action bridge all use the same code.
// The museums, entry times and shuttle departures are fictional.

/**
 * The two museums, their timed entries and the shuttle between them.
 * Times are minutes since midnight, local time.
 */
export const SCHEDULE = Object.freeze({
  note: "Fictional museums and schedules for a demo. No bookings, no live availability.",
  museums: Object.freeze({
    A: Object.freeze({ id: "A", name: "Archive of Form", visitMinutes: 80, entries: Object.freeze([540, 630, 720, 825, 930]) }),
    B: Object.freeze({ id: "B", name: "Bay Museum", visitMinutes: 90, entries: Object.freeze([565, 675, 750, 885, 990]) }),
  }),
  // Each departure runs one way, from the museum named in "from" to the other one.
  departures: Object.freeze([
    Object.freeze({ from: "A", leave: 635, minutes: 22, stepFree: false }),
    Object.freeze({ from: "A", leave: 665, minutes: 25, stepFree: true }),
    Object.freeze({ from: "B", leave: 675, minutes: 20, stepFree: true }),
    Object.freeze({ from: "A", leave: 735, minutes: 20, stepFree: true }),
    Object.freeze({ from: "B", leave: 790, minutes: 22, stepFree: false }),
    Object.freeze({ from: "A", leave: 850, minutes: 20, stepFree: true }),
    Object.freeze({ from: "B", leave: 860, minutes: 25, stepFree: true }),
    Object.freeze({ from: "A", leave: 965, minutes: 20, stepFree: true }),
  ]),
  rules: Object.freeze([
    "Visit both museums once each, in either order.",
    "The first visit must end before the shuttle leaves from that museum.",
    "The shuttle must run from the first museum to the second.",
    "After the shuttle arrives, keep the arrival buffer before the second entry.",
    "The second visit must end by the finish time.",
    "With step free only, use only step free departures.",
  ]),
});

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Turn minutes since midnight into "HH:MM".
 *
 * :param minutes: Minutes since midnight.
 * :return: The time as "HH:MM".
 */
export function clock(minutes) {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Turn "HH:MM" into minutes since midnight.
 *
 * :param text: The time as "HH:MM", 24-hour.
 * :return: Minutes since midnight, or null when the text is not a time.
 */
export function minutes(text) {
  if (typeof text !== "string" || !TIME.test(text)) {
    return null;
  }
  const [hours, mins] = text.split(":").map(Number);
  return hours * 60 + mins;
}

/**
 * The name of a museum by id.
 *
 * :param id: "A" or "B".
 * :return: The museum's name.
 */
export function museumName(id) {
  return SCHEDULE.museums[id].name;
}

/**
 * Read the visitor's window and refuse a bad one, as the page's form does.
 *
 * :param args: start and end as "HH:MM", with optional bufferMinutes and stepFreeOnly.
 * :return: {ok: true, start, end, buffer, stepFree} in minutes, or {ok: false, reason, field}.
 */
export function readWindow(args) {
  const start = minutes(args.start);
  const end = minutes(args.end);
  if (start === null) {
    return { ok: false, reason: "Give the start time as HH:MM, for example 09:00.", field: "start" };
  }
  if (end === null) {
    return { ok: false, reason: "Give the finish time as HH:MM, for example 16:00.", field: "end" };
  }
  if (end <= start) {
    return { ok: false, reason: "The finish time must be after the start time.", field: "end" };
  }
  const buffer = args.bufferMinutes === undefined ? 10 : args.bufferMinutes;
  if (!Number.isInteger(buffer) || buffer < 0 || buffer > 60) {
    return { ok: false, reason: "The arrival buffer must be a whole number of minutes from 0 to 60.", field: "bufferMinutes" };
  }
  return { ok: true, start, end, buffer, stepFree: args.stepFreeOnly === true };
}

/**
 * The timed entries whose whole visit fits inside the window.
 *
 * :param args: start and end as "HH:MM"; optional museum "A" or "B".
 * :return: {ok: true, entries, note}, or a refusal.
 */
export function timedEntries(args) {
  const window = readWindow(args);
  if (!window.ok) {
    return window;
  }
  const ids = args.museum ? [args.museum] : ["A", "B"];
  const entries = [];
  for (const id of ids) {
    const museum = SCHEDULE.museums[id];
    for (const start of museum.entries) {
      const end = start + museum.visitMinutes;
      if (start >= window.start && end <= window.end) {
        entries.push({ museum: id, museumName: museum.name, entry: clock(start), visitEnds: clock(end), visitMinutes: museum.visitMinutes });
      }
    }
  }
  return { ok: true, window: { start: clock(window.start), end: clock(window.end) }, entries, note: SCHEDULE.note };
}

/**
 * The shuttle departures that run inside the window.
 *
 * :param args: start and end as "HH:MM"; optional from "A" or "B" and stepFreeOnly.
 * :return: {ok: true, departures, note}, or a refusal.
 */
export function shuttleDepartures(args) {
  const window = readWindow(args);
  if (!window.ok) {
    return window;
  }
  const departures = SCHEDULE.departures
    .filter((ride) => ride.leave >= window.start && ride.leave + ride.minutes <= window.end)
    .filter((ride) => !args.from || ride.from === args.from)
    .filter((ride) => !window.stepFree || ride.stepFree)
    .map(describeRide);
  return { ok: true, window: { start: clock(window.start), end: clock(window.end) }, departures, note: SCHEDULE.note };
}

/**
 * One departure as plain data with readable times.
 *
 * :param ride: A departure from SCHEDULE.
 * :return: The departure with from, to, leaves, arrives, minutes and stepFree.
 */
function describeRide(ride) {
  const to = ride.from === "A" ? "B" : "A";
  return {
    from: ride.from,
    fromName: museumName(ride.from),
    to,
    toName: museumName(to),
    leaves: clock(ride.leave),
    arrives: clock(ride.leave + ride.minutes),
    minutes: ride.minutes,
    stepFree: ride.stepFree,
  };
}

/**
 * Check one route, rule by rule, with the numbers behind each check.
 *
 * :param first: The first visit {museum, start}.
 * :param ride: The departure from SCHEDULE.
 * :param second: The second visit {museum, start}.
 * :param window: The window from readWindow.
 * :return: {ok, checks, ...times}; ok is true when every check passes.
 */
function judge(first, ride, second, window) {
  const firstEnd = first.start + SCHEDULE.museums[first.museum].visitMinutes;
  const secondEnd = second.start + SCHEDULE.museums[second.museum].visitMinutes;
  const arrival = ride.leave + ride.minutes;
  const checks = [
    { rule: "Two different museums", ok: first.museum !== second.museum, evidence: `${museumName(first.museum)}, then ${museumName(second.museum)}` },
    { rule: "First visit starts after the start time", ok: first.start >= window.start, evidence: `entry ${clock(first.start)}, start ${clock(window.start)}` },
    { rule: "Shuttle runs from the first museum", ok: ride.from === first.museum, evidence: `shuttle leaves ${museumName(ride.from)}` },
    { rule: "First visit ends before the shuttle leaves", ok: firstEnd <= ride.leave, evidence: `visit ends ${clock(firstEnd)}, shuttle leaves ${clock(ride.leave)}` },
    { rule: "Arrival buffer before the second entry", ok: arrival + window.buffer <= second.start, evidence: second.start < arrival
      ? `arrives ${clock(arrival)}, ${arrival - second.start} min after entry ${clock(second.start)}`
      : `arrives ${clock(arrival)}, ${second.start - arrival} min before entry ${clock(second.start)}, buffer ${window.buffer} min` },
    { rule: "Second visit ends by the finish time", ok: secondEnd <= window.end, evidence: `visit ends ${clock(secondEnd)}, finish ${clock(window.end)}` },
  ];
  if (window.stepFree) {
    checks.push({ rule: "Step free shuttle", ok: ride.stepFree, evidence: ride.stepFree ? "this departure is step free" : "this departure is not step free" });
  }
  return {
    ok: checks.every((check) => check.ok),
    checks,
    firstEnd,
    secondEnd,
    arrival,
    // A day whose steps overlap has no waiting time to give.
    waitingMinutes: firstEnd <= ride.leave && arrival <= second.start ? ride.leave - firstEnd + second.start - arrival : null,
  };
}

/**
 * One feasible route as plain data.
 *
 * :param first: The first visit.
 * :param ride: The departure.
 * :param second: The second visit.
 * :param verdict: The result of judge().
 * :return: The route with readable times and its checks.
 */
function describeRoute(first, ride, second, verdict) {
  return {
    first: { museum: first.museum, museumName: museumName(first.museum), entry: clock(first.start), visitEnds: clock(verdict.firstEnd) },
    shuttle: describeRide(ride),
    second: { museum: second.museum, museumName: museumName(second.museum), entry: clock(second.start), visitEnds: clock(verdict.secondEnd) },
    finishes: clock(verdict.secondEnd),
    startsAt: clock(first.start),
    waitingMinutes: verdict.waitingMinutes,
    minutesBeforeSecondEntry: second.start >= verdict.arrival ? second.start - verdict.arrival : null,
    checks: verdict.checks,
  };
}

const ORDERS = Object.freeze({
  earliest_finish: (a, b) => a.secondEnd - b.secondEnd || a.waitingMinutes - b.waitingMinutes,
  least_waiting: (a, b) => a.waitingMinutes - b.waitingMinutes || a.secondEnd - b.secondEnd,
  latest_start: (a, b) => b.firstStart - a.firstStart || a.secondEnd - b.secondEnd,
});

/**
 * Try both orders, every entry and every departure in one window.
 *
 * :param window: The window from readWindow.
 * :return: {found, misses}: the days that pass every rule, and the real sequences that
 *   break one rule only.
 */
function search(window) {
  const found = [];
  const misses = [];
  for (const firstId of ["A", "B"]) {
    const secondId = firstId === "A" ? "B" : "A";
    for (const firstStart of SCHEDULE.museums[firstId].entries) {
      for (const ride of SCHEDULE.departures.filter((item) => item.from === firstId)) {
        for (const secondStart of SCHEDULE.museums[secondId].entries) {
          const first = { museum: firstId, start: firstStart };
          const second = { museum: secondId, start: secondStart };
          const verdict = judge(first, ride, second, window);
          const item = { first, ride, second, verdict, secondEnd: verdict.secondEnd, waitingMinutes: verdict.waitingMinutes, firstStart };
          if (verdict.ok) {
            found.push(item);
          } else if (verdict.waitingMinutes !== null && verdict.checks.filter((check) => !check.ok).length === 1) {
            misses.push(item);
          }
        }
      }
    }
  }
  return { found, misses };
}

/**
 * When nothing fits: the smallest change to one thing the visitor gave that makes a day fit.
 *
 * :param window: The window that has no route.
 * :return: Up to four changes, each {field, from, to, say, route}. Empty when no single change is enough.
 */
function singleChanges(window) {
  const changes = [];
  const add = (field, from, to, say, item) => {
    changes.push({ field, from, to, say, route: describeRoute(item.first, item.ride, item.second, item.verdict) });
  };
  const later = search({ ...window, end: 24 * 60 - 1 }).found.sort(ORDERS.earliest_finish)[0];
  if (later) {
    add("end", clock(window.end), clock(later.secondEnd), `Finish by ${clock(later.secondEnd)} instead of ${clock(window.end)}`, later);
  }
  const earlier = search({ ...window, start: 0 }).found.sort(ORDERS.latest_start)[0];
  if (earlier) {
    add("start", clock(window.start), clock(earlier.firstStart), `Start at ${clock(earlier.firstStart)} instead of ${clock(window.start)}`, earlier);
  }
  for (let buffer = window.buffer - 1; buffer >= 0; buffer -= 1) {
    const tighter = search({ ...window, buffer }).found.sort(ORDERS.earliest_finish)[0];
    if (tighter) {
      add("bufferMinutes", window.buffer, buffer, `Keep a ${buffer} minute buffer instead of ${window.buffer}`, tighter);
      break;
    }
  }
  if (window.stepFree) {
    const anyShuttle = search({ ...window, stepFree: false }).found.sort(ORDERS.earliest_finish)[0];
    if (anyShuttle) {
      add("stepFreeOnly", true, false, "Take a shuttle that is not step free", anyShuttle);
    }
  }
  return changes;
}

/**
 * Every feasible day in the window: both orders, every entry and every departure, ranked.
 *
 * :param args: start and end as "HH:MM", optional bufferMinutes, stepFreeOnly and order.
 * :return: {ok: true, routes, count, order}, with closestMisses and changesThatFit when count is 0, or a refusal.
 */
export function planDay(args) {
  const window = readWindow(args);
  if (!window.ok) {
    return window;
  }
  const order = args.order || "earliest_finish";
  if (!Object.hasOwn(ORDERS, order)) {
    return { ok: false, reason: "Order must be earliest_finish, least_waiting or latest_start.", field: "order" };
  }
  const { found, misses } = search(window);
  found.sort(ORDERS[order]);
  const routes = found.map((item) => describeRoute(item.first, item.ride, item.second, item.verdict));
  const result = { ok: true, window: { start: clock(window.start), end: clock(window.end), bufferMinutes: window.buffer, stepFreeOnly: window.stepFree }, order, count: routes.length, routes, note: SCHEDULE.note };
  if (!routes.length) {
    // When nothing fits, say what came closest and the one rule it broke.
    result.closestMisses = misses
      .sort((a, b) => a.verdict.secondEnd - b.verdict.secondEnd)
      .slice(0, 3)
      .map((item) => ({ ...describeRoute(item.first, item.ride, item.second, item.verdict), broken: item.verdict.checks.find((check) => !check.ok) }));
    result.changesThatFit = singleChanges(window);
  }
  return result;
}

/**
 * Check a day the visitor proposes: their first museum and entry, the shuttle they want
 * and their second entry. Says which rule fails and what would fix it.
 *
 * :param args: firstMuseum, firstEntry, shuttleLeaves and secondEntry (times as "HH:MM"),
 *   start and end of their window, optional bufferMinutes and stepFreeOnly.
 * :return: {ok: true, works, checks, fixes}, or a refusal.
 */
export function checkRoute(args) {
  const window = readWindow(args);
  if (!window.ok) {
    return window;
  }
  const firstId = args.firstMuseum;
  if (firstId !== "A" && firstId !== "B") {
    return { ok: false, reason: "The first museum must be A (Archive of Form) or B (Bay Museum).", field: "firstMuseum" };
  }
  const secondId = firstId === "A" ? "B" : "A";
  const firstStart = minutes(args.firstEntry);
  const secondStart = minutes(args.secondEntry);
  const leave = minutes(args.shuttleLeaves);
  for (const [value, field] of [[firstStart, "firstEntry"], [leave, "shuttleLeaves"], [secondStart, "secondEntry"]]) {
    if (value === null) {
      return { ok: false, reason: `Give ${field} as HH:MM.`, field };
    }
  }
  if (!SCHEDULE.museums[firstId].entries.includes(firstStart)) {
    return { ok: false, reason: `${museumName(firstId)} has no entry at ${args.firstEntry}. Its entries are ${SCHEDULE.museums[firstId].entries.map(clock).join(", ")}.`, field: "firstEntry" };
  }
  if (!SCHEDULE.museums[secondId].entries.includes(secondStart)) {
    return { ok: false, reason: `${museumName(secondId)} has no entry at ${args.secondEntry}. Its entries are ${SCHEDULE.museums[secondId].entries.map(clock).join(", ")}.`, field: "secondEntry" };
  }
  const ride = SCHEDULE.departures.find((item) => item.leave === leave && item.from === firstId);
  if (!ride) {
    const from = SCHEDULE.departures.filter((item) => item.from === firstId).map((item) => clock(item.leave));
    return { ok: false, reason: `No shuttle leaves ${museumName(firstId)} at ${args.shuttleLeaves}. Departures from there are ${from.join(", ")}.`, field: "shuttleLeaves" };
  }
  const first = { museum: firstId, start: firstStart };
  const second = { museum: secondId, start: secondStart };
  const verdict = judge(first, ride, second, window);
  const route = describeRoute(first, ride, second, verdict);
  const result = { ok: true, works: verdict.ok, route, checks: verdict.checks, note: SCHEDULE.note };
  if (!verdict.ok) {
    // The closest working days that keep the visitor's first museum and first entry.
    const plan = planDay({ start: clock(window.start), end: clock(window.end), bufferMinutes: window.buffer, stepFreeOnly: window.stepFree });
    result.fixes = plan.routes.filter((item) => item.first.museum === firstId && item.first.entry === clock(firstStart)).slice(0, 2);
    if (!result.fixes.length) {
      result.fixes = plan.routes.slice(0, 2);
    }
  }
  return result;
}
