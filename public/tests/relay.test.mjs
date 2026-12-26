// Checks Museum Relay's route rules on the fictional schedule.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { SCHEDULE, checkRoute, clock, minutes, planDay, readWindow, shuttleDepartures, timedEntries } from "../relay.js";

const DAY = { start: "09:00", end: "16:00" };

test("the default day finds seven routes, the first finishing at 12:45", () => {
  const plan = planDay(DAY);
  assert.equal(plan.ok, true);
  assert.equal(plan.count, 7);
  const first = plan.routes[0];
  assert.equal(first.finishes, "12:45");
  assert.equal(first.first.museumName, "Archive of Form");
  assert.equal(first.shuttle.leaves, "10:35");
  assert.equal(first.second.entry, "11:15");
  assert.equal(first.waitingMinutes, 33);
});

test("every route passes every rule, in both orders", () => {
  const plan = planDay({ ...DAY, bufferMinutes: 10 });
  assert.equal(new Set(plan.routes.map((route) => route.first.museum)).size, 2);
  for (const route of plan.routes) {
    assert.ok(route.checks.every((check) => check.ok));
    assert.equal(route.shuttle.from, route.first.museum);
    assert.ok(minutes(route.first.visitEnds) <= minutes(route.shuttle.leaves));
    assert.ok(minutes(route.shuttle.arrives) + 10 <= minutes(route.second.entry));
    assert.ok(minutes(route.finishes) <= minutes(DAY.end));
  }
});

test("step free only keeps step free departures", () => {
  const plan = planDay({ ...DAY, stepFreeOnly: true });
  assert.equal(plan.count, 3);
  assert.ok(plan.routes.every((route) => route.shuttle.stepFree));
  assert.ok(plan.routes.every((route) => route.checks.some((check) => check.rule === "Step free shuttle" && check.ok)));
});

test("orders rank the same routes differently", () => {
  const latest = planDay({ ...DAY, order: "latest_start" });
  const waiting = planDay({ ...DAY, order: "least_waiting" });
  assert.equal(latest.count, 7);
  assert.ok(minutes(latest.routes[0].startsAt) >= Math.max(...latest.routes.map((route) => minutes(route.startsAt))));
  assert.ok(waiting.routes[0].waitingMinutes <= Math.min(...waiting.routes.map((route) => route.waitingMinutes)));
});

test("a window that is too short gives no route and the closest miss with the rule it breaks", () => {
  const plan = planDay({ start: "09:00", end: "12:30" });
  assert.equal(plan.count, 0);
  const miss = plan.closestMisses[0];
  assert.equal(miss.finishes, "12:45");
  assert.equal(miss.broken.rule, "Second visit ends by the finish time");
  assert.match(miss.broken.evidence, /12:45/);
});

test("a proposed day with too little buffer fails that check and gets a fix", () => {
  const result = checkRoute({ ...DAY, bufferMinutes: 25, firstMuseum: "A", firstEntry: "09:00", shuttleLeaves: "10:35", secondEntry: "11:15" });
  assert.equal(result.ok, true);
  assert.equal(result.works, false);
  const failed = result.checks.filter((check) => !check.ok);
  assert.equal(failed.length, 1);
  assert.equal(failed[0].rule, "Arrival buffer before the second entry");
  assert.match(failed[0].evidence, /18 min before entry 11:15/);
  assert.ok(result.fixes.length >= 1);
  assert.ok(result.fixes[0].checks.every((check) => check.ok));
  assert.equal(result.fixes[0].first.entry, "09:00");
});

test("a proposed day that works passes every check", () => {
  const result = checkRoute({ ...DAY, firstMuseum: "A", firstEntry: "09:00", shuttleLeaves: "10:35", secondEntry: "11:15" });
  assert.equal(result.works, true);
  assert.equal(result.fixes, undefined);
});

test("an entry or departure that does not exist is refused with the real times", () => {
  const entry = checkRoute({ ...DAY, firstMuseum: "A", firstEntry: "09:30", shuttleLeaves: "10:35", secondEntry: "11:15" });
  assert.equal(entry.ok, false);
  assert.match(entry.reason, /09:00, 10:30, 12:00, 13:45, 15:30/);
  const ride = checkRoute({ ...DAY, firstMuseum: "B", firstEntry: "09:25", shuttleLeaves: "10:35", secondEntry: "12:00" });
  assert.equal(ride.ok, false);
  assert.match(ride.reason, /No shuttle leaves Bay Museum at 10:35/);
});

test("bad windows are refused before anything is planned", () => {
  assert.equal(readWindow({ start: "9am", end: "16:00" }).field, "start");
  assert.equal(readWindow({ start: "12:00", end: "11:00" }).field, "end");
  assert.equal(readWindow({ ...DAY, bufferMinutes: 90 }).field, "bufferMinutes");
  assert.equal(planDay({ ...DAY, order: "cheapest" }).ok, false);
});

test("entries and departures stay inside the window", () => {
  const entries = timedEntries({ start: "09:00", end: "12:00" });
  assert.deepEqual(entries.entries.map((entry) => `${entry.museum} ${entry.entry}`), ["A 09:00", "A 10:30", "B 09:25"]);
  const rides = shuttleDepartures({ ...DAY, from: "B", stepFreeOnly: true });
  assert.deepEqual(rides.departures.map((ride) => ride.leaves), ["11:15", "14:20"]);
  assert.ok(rides.departures.every((ride) => ride.to === "A"));
});

test("clock and minutes turn times both ways", () => {
  assert.equal(clock(765), "12:45");
  assert.equal(minutes("12:45"), 765);
  assert.equal(minutes("25:00"), null);
  assert.match(SCHEDULE.note, /Fictional/);
});

test("when nothing fits, each suggested change works and is the smallest that does", () => {
  for (const day of [
    { start: "09:00", end: "12:30" }, { start: "10:00", end: "12:00" }, { start: "13:00", end: "17:00", bufferMinutes: 40 },
    { start: "09:00", end: "13:00", bufferMinutes: 30 }, { start: "09:00", end: "12:45", stepFreeOnly: true },
  ]) {
    const plan = planDay(day);
    assert.equal(plan.count, 0, JSON.stringify(day));
    for (const change of plan.changesThatFit) {
      assert.ok(planDay({ ...day, [change.field]: change.to }).count > 0, change.say);
      assert.ok(change.route.checks.every((check) => check.ok));
      if (change.field === "end" || change.field === "start") {
        const step = change.field === "end" ? -1 : 1;
        assert.equal(planDay({ ...day, [change.field]: clock(minutes(change.to) + step) }).count, 0, `${change.say} is not the smallest`);
      }
      if (change.field === "bufferMinutes") {
        assert.equal(planDay({ ...day, bufferMinutes: change.to + 1 }).count, 0);
      }
    }
  }
  assert.equal(planDay({ start: "09:00", end: "12:30" }).changesThatFit[0].say, "Finish by 12:45 instead of 12:30");
  assert.equal(planDay(DAY).changesThatFit, undefined);
});

test("the planner agrees with a separate brute-force count on every window", () => {
  // Written apart from relay.js: plain arithmetic on the schedule, no shared rule code.
  const count = (start, end, buffer, stepFree) => {
    let total = 0;
    for (const ride of SCHEDULE.departures) {
      const from = SCHEDULE.museums[ride.from];
      const to = SCHEDULE.museums[ride.from === "A" ? "B" : "A"];
      if (stepFree && !ride.stepFree) continue;
      const firsts = from.entries.filter((t) => t >= start && t + from.visitMinutes <= ride.leave).length;
      const seconds = to.entries.filter((t) => t >= ride.leave + ride.minutes + buffer && t + to.visitMinutes <= end).length;
      total += firsts * seconds;
    }
    return total;
  };
  let windows = 0;
  for (let start = 480; start <= 960; start += 15) {
    for (let end = start + 60; end <= 1140; end += 15) {
      for (const buffer of [0, 10, 25, 60]) {
        for (const stepFree of [false, true]) {
          assert.equal(planDay({ start: clock(start), end: clock(end), bufferMinutes: buffer, stepFreeOnly: stepFree }).count, count(start, end, buffer, stepFree));
          windows += 1;
        }
      }
    }
  }
  assert.ok(windows > 5000);
});

test("a proposed day whose steps overlap says so without negative minutes", () => {
  const result = checkRoute({ ...DAY, firstMuseum: "A", firstEntry: "10:30", shuttleLeaves: "11:05", secondEntry: "11:15" });
  assert.equal(result.works, false);
  assert.equal(result.route.waitingMinutes, null);
  assert.match(result.checks[4].evidence, /arrives 11:30, 15 min after entry 11:15/);
  assert.doesNotMatch(JSON.stringify(result.checks), /-\d+ min/);
  assert.equal(checkRoute({ ...DAY, firstMuseum: "C", firstEntry: "10:30", shuttleLeaves: "11:05", secondEntry: "11:15" }).field, "firstMuseum");
});
