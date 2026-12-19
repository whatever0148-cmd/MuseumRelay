// The reads Museum Relay shares with other agent sites, through its action bridge.
// They run the same schedule code as the page, on the window the caller passes. They read
// no page and nothing a visitor typed here, and return only the public, fictional
// schedule, so every site may call them.
import {
  CHECK_DESCRIPTION, CHECK_SCHEMA, DEPARTURES_DESCRIPTION, DEPARTURES_SCHEMA, ENTRIES_DESCRIPTION, ENTRIES_SCHEMA,
  PLAN_DESCRIPTION, PLAN_SCHEMA, RULES_DESCRIPTION, checkRoute, planDay, readRules, shuttleDepartures, timedEntries,
} from "../relay-tools.js";

/**
 * Shares Museum Relay's schedule and route checks with the partner sites that call its network.
 */
class BridgeActions {
  /**
   * Every site on the web. These reads return only the public schedule and checks on the
   * window the caller sends.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    const strip = (text) => text.replace(" Changes nothing on the page.", " Changes nothing.");
    actions.register(BridgeActions.read("get_rules", strip(RULES_DESCRIPTION), { type: "object", properties: {}, additionalProperties: false }, readRules));
    actions.register(BridgeActions.read("timed_entries", strip(ENTRIES_DESCRIPTION), ENTRIES_SCHEMA, timedEntries));
    actions.register(BridgeActions.read("shuttle_departures", strip(DEPARTURES_DESCRIPTION), DEPARTURES_SCHEMA, shuttleDepartures));
    actions.register(BridgeActions.read("plan_day", strip(PLAN_DESCRIPTION), PLAN_SCHEMA, planDay));
    actions.register(BridgeActions.read("check_route", strip(CHECK_DESCRIPTION), CHECK_SCHEMA, checkRoute));
  }

  /**
   * Describe one shared read.
   *
   * :param name: The page action's name.
   * :param description: What it does, for the model.
   * :param inputSchema: The same input as the page's action.
   * :param execute: The function that runs it.
   * :return: The action definition.
   */
  static read(name, description, inputSchema, execute) {
    return { name, description, effect: "read", availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE, inputSchema, execute };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
