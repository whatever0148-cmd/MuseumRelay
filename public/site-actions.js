// Registers Museum Relay's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Every time and every check comes from relay.js, the same code the page's form uses.
import { App } from "./script.js";
import {
  CHECK_DESCRIPTION, CHECK_SCHEMA, DEPARTURES_DESCRIPTION, DEPARTURES_SCHEMA, ENTRIES_DESCRIPTION, ENTRIES_SCHEMA,
  PLAN_DESCRIPTION, PLAN_SCHEMA, RULES_DESCRIPTION, checkRoute, planDay, readRules, shuttleDepartures, timedEntries,
} from "./relay-tools.js";

/**
 * Describes the site's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.read("get_rules", RULES_DESCRIPTION, { type: "object", properties: {}, additionalProperties: false }, readRules));
    actions.register(SiteActions.read("timed_entries", ENTRIES_DESCRIPTION, ENTRIES_SCHEMA, timedEntries));
    actions.register(SiteActions.read("shuttle_departures", DEPARTURES_DESCRIPTION, DEPARTURES_SCHEMA, shuttleDepartures));
    actions.register(SiteActions.read("plan_day", PLAN_DESCRIPTION, PLAN_SCHEMA, planDay));
    actions.register(SiteActions.read("check_route", CHECK_DESCRIPTION, CHECK_SCHEMA, checkRoute));
    actions.register(SiteActions.pageStateAction());
    actions.register(SiteActions.showRouteAction());
  }

  /**
   * Describe one read.
   *
   * :param name: The action name.
   * :param description: What it does, for the model.
   * :param inputSchema: Its input.
   * :param execute: The function that runs it.
   * :return: The action definition.
   */
  static read(name, description, inputSchema, execute) {
    return { name, description, effect: "read", inputSchema, execute };
  }

  /**
   * Describe the read of what the page's planner shows now.
   *
   * :return: The action definition.
   */
  static pageStateAction() {
    return {
      name: "get_page_state",
      description: "Read what the planner on the page shows now: the visitor's window, how many routes fit, which route is shown and its checks. Call it when the visitor refers to the route or numbers on the page: they can also use the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.pageState,
    };
  }

  /**
   * Return the page's state.
   *
   * :return: Plain data.
   */
  static pageState() {
    return App.page.getState();
  }

  /**
   * Describe the reversible write that shows a window's routes in the page's planner.
   *
   * :return: The action definition.
   */
  static showRouteAction() {
    return {
      name: "show_route",
      description: "Call it only when the visitor asks to see the route on the page. Fills the planner on the page with this window and shows its first route, as if the visitor typed it. The visitor can change it back in the form. Returns the page state, or ok false with a reason and nothing changed. Books nothing.",
      effect: "write",
      inputSchema: PLAN_SCHEMA,
      execute: SiteActions.showRoute,
    };
  }

  /**
   * Fill the planner through the page's own method.
   *
   * :param args: The validated window.
   * :return: The page state, or a refusal.
   */
  static showRoute(args) {
    return App.page.fill(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
