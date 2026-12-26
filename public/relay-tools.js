// Input schemas and descriptions shared by the page's actions and the action bridge.
// No page access, so the bridge frame can load it.
import { SCHEDULE, checkRoute, planDay, shuttleDepartures, timedEntries } from "./relay.js";

const TIME = { type: "string", minLength: 5, maxLength: 5 };

/**
 * The visitor's window, described for the model.
 */
export const WINDOW_PROPERTIES = Object.freeze({
  start: { ...TIME, description: "Earliest time the visitor can start, 24-hour HH:MM, such as 09:00." },
  end: { ...TIME, description: "Time the day must be finished by, 24-hour HH:MM, such as 16:00." },
  bufferMinutes: { type: "integer", minimum: 0, maximum: 60, description: "Minutes to keep between the shuttle's arrival and the second entry. Leave out for 10." },
  stepFreeOnly: { type: "boolean", description: "True when the visitor needs a step free shuttle. Leave out otherwise." },
});

/**
 * Input of the day planner.
 */
export const PLAN_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["start", "end"],
  properties: {
    ...WINDOW_PROPERTIES,
    order: { type: "string", enum: ["earliest_finish", "least_waiting", "latest_start"], description: "How to rank the routes. Leave out for earliest_finish." },
  },
});

/**
 * Input of the timed entries read.
 */
export const ENTRIES_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["start", "end"],
  properties: {
    start: WINDOW_PROPERTIES.start,
    end: WINDOW_PROPERTIES.end,
    museum: { type: "string", enum: ["A", "B"], description: "A for Archive of Form, B for Bay Museum. Leave out for both." },
  },
});

/**
 * Input of the shuttle departures read.
 */
export const DEPARTURES_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["start", "end"],
  properties: {
    start: WINDOW_PROPERTIES.start,
    end: WINDOW_PROPERTIES.end,
    from: { type: "string", enum: ["A", "B"], description: "Only departures leaving this museum: A for Archive of Form, B for Bay Museum. Leave out for both." },
    stepFreeOnly: WINDOW_PROPERTIES.stepFreeOnly,
  },
});

/**
 * Input of the route check: one day the visitor proposes.
 */
export const CHECK_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["start", "end", "firstMuseum", "firstEntry", "shuttleLeaves", "secondEntry"],
  properties: {
    ...WINDOW_PROPERTIES,
    firstMuseum: { type: "string", enum: ["A", "B"], description: "The museum visited first: A for Archive of Form, B for Bay Museum." },
    firstEntry: { ...TIME, description: "Entry time at the first museum, HH:MM." },
    shuttleLeaves: { ...TIME, description: "Departure time of the shuttle from the first museum, HH:MM." },
    secondEntry: { ...TIME, description: "Entry time at the second museum, HH:MM." },
  },
});

export const PLAN_DESCRIPTION = "Find every day that fits the visitor's window: both museum orders, every timed entry and every shuttle departure, ranked. Each route comes with the rules it passes and the times behind each check. When nothing fits, closestMisses gives the nearest routes and the one rule each breaks, and changesThatFit gives the smallest single change (finish, start, buffer or shuttle) that makes a day fit. Changes nothing on the page.";
export const ENTRIES_DESCRIPTION = "Read the timed entries whose whole visit fits in a window, with each museum's visit length. Changes nothing on the page.";
export const DEPARTURES_DESCRIPTION = "Read the shuttle departures that leave and arrive inside a window, with direction, ride minutes and whether each is step free. Each departure runs one way only. Changes nothing on the page.";
export const CHECK_DESCRIPTION = "Check one day the visitor proposes (first museum and entry, the shuttle they want, second entry) against every rule, with the times behind each check. When it fails, fixes gives the closest days that work. Returns ok false with the real times when an entry or departure does not exist. Changes nothing on the page.";
export const RULES_DESCRIPTION = "Read the planning rules, the two museums' names and visit lengths, and the note that the schedules are fictional. Changes nothing on the page.";

/**
 * The rules and museums, without the times.
 *
 * :return: Plain data.
 */
export function readRules() {
  const museums = Object.values(SCHEDULE.museums).map((museum) => ({ id: museum.id, name: museum.name, visitMinutes: museum.visitMinutes }));
  return { museums, rules: [...SCHEDULE.rules], note: SCHEDULE.note };
}

export { checkRoute, planDay, shuttleDepartures, timedEntries };
