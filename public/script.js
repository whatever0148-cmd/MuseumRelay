// The planner on Museum Relay's page. The page's own form and the assistant's actions
// call the same methods on App.page, so both follow one set of rules from relay.js.
import { SCHEDULE, planDay, clock, minutes, museumName } from "./relay.js";

/**
 * The page's planner: reads the form, plans the day and shows one route at a time.
 */
class Planner {
  constructor() {
    this.version = 0;
    this.query = null;
    this.plan = null;
    this.index = 0;
  }

  /**
   * Read the form's fields as the arguments relay.js takes.
   *
   * :return: start, end, bufferMinutes, stepFreeOnly and order.
   */
  readForm() {
    const value = (id) => document.querySelector(id).value;
    const buffer = value("#f-buffer").trim();
    return {
      start: value("#f-start"),
      end: value("#f-end"),
      bufferMinutes: buffer === "" || !/^\d+$/.test(buffer) ? Number.NaN : Number(buffer),
      stepFreeOnly: document.querySelector("#f-stepFree").checked,
      order: value("#f-order"),
    };
  }

  /**
   * Put a query in the form's fields.
   *
   * :param query: start, end, bufferMinutes, stepFreeOnly and order.
   */
  writeForm(query) {
    document.querySelector("#f-start").value = query.start;
    document.querySelector("#f-end").value = query.end;
    document.querySelector("#f-buffer").value = String(query.bufferMinutes);
    document.querySelector("#f-stepFree").checked = query.stepFreeOnly === true;
    document.querySelector("#f-order").value = query.order || "earliest_finish";
  }

  /**
   * Plan the day for a query and show the first route. A refused query changes nothing
   * but the error line.
   *
   * :param query: start and end as "HH:MM", optional bufferMinutes, stepFreeOnly and order.
   * :return: The page state, or {ok: false, reason, field}.
   */
  show(query) {
    const full = { bufferMinutes: 10, stepFreeOnly: false, order: "earliest_finish", ...query };
    const plan = planDay(full);
    const error = document.querySelector("#form-error");
    if (!plan.ok) {
      error.textContent = plan.reason;
      error.hidden = false;
      return plan;
    }
    error.hidden = true;
    this.query = full;
    this.plan = plan;
    this.index = 0;
    this.version += 1;
    this.render();
    return this.getState();
  }

  /**
   * Fill the form with a query and show its routes, as if the visitor typed it.
   *
   * :param query: start and end as "HH:MM", optional bufferMinutes, stepFreeOnly and order.
   * :return: The page state, or a refusal that leaves the page as it was.
   */
  fill(query) {
    const full = { bufferMinutes: 10, stepFreeOnly: false, order: "earliest_finish", ...query };
    const check = planDay(full);
    if (!check.ok) {
      return this.show(full);
    }
    this.writeForm(full);
    return this.show(full);
  }

  /**
   * Show the next route, wrapping round.
   *
   * :return: The page state.
   */
  next() {
    if (this.plan && this.plan.count > 1) {
      this.index = (this.index + 1) % this.plan.count;
      this.version += 1;
      this.render();
    }
    return this.getState();
  }

  /**
   * What the page shows now, as plain data.
   *
   * :return: version, the query, how many routes, which one is shown and its details.
   */
  getState() {
    const routes = this.plan ? this.plan.routes : [];
    return {
      version: this.version,
      query: this.query ? { ...this.query } : null,
      routeCount: routes.length,
      shownRoute: routes.length ? this.index + 1 : null,
      route: routes.length ? JSON.parse(JSON.stringify(routes[this.index])) : null,
      closestMisses: this.plan && this.plan.closestMisses ? JSON.parse(JSON.stringify(this.plan.closestMisses)) : null,
      changesThatFit: this.plan && this.plan.changesThatFit ? JSON.parse(JSON.stringify(this.plan.changesThatFit)) : null,
    };
  }

  /**
   * Draw the shown route, or what came closest when nothing fits.
   */
  render() {
    const head = document.querySelector("#result-head");
    const title = document.querySelector("#result-title");
    const rows = document.querySelector("#result-rows");
    const list = document.querySelector("#result-check-list");
    const checks = document.querySelector("#result-checks");
    const next = document.querySelector("#next");
    rows.replaceChildren();
    list.replaceChildren();
    if (!this.plan.count) {
      head.textContent = "NO ROUTE FITS";
      title.textContent = "Give the day more time.";
      const miss = this.plan.closestMisses && this.plan.closestMisses[0];
      rows.append(Planner.note(miss
        ? `Closest: ${miss.first.museumName} at ${miss.first.entry}, shuttle at ${miss.shuttle.leaves}, ${miss.second.museumName} at ${miss.second.entry}. It breaks one rule: ${miss.broken.rule.toLowerCase()} (${miss.broken.evidence}).`
        : "Neither order fits. Try a later finish or an earlier start."));
      for (const change of this.plan.changesThatFit) {
        rows.append(this.changeButton(change));
      }
      checks.hidden = true;
      next.hidden = true;
      return;
    }
    const route = this.plan.routes[this.index];
    head.textContent = `ROUTE ${this.index + 1} OF ${this.plan.count} · ${route.waitingMinutes} MIN WAITING`;
    title.textContent = `Finish by ${route.finishes}`;
    rows.append(
      Planner.row(route.first.entry, route.first.museumName, `Visit until ${route.first.visitEnds}`),
      Planner.row(route.shuttle.leaves, route.shuttle.stepFree ? "Step free shuttle" : "Standard shuttle", `Arrive ${route.shuttle.arrives} · ${route.minutesBeforeSecondEntry} min before entry`),
      Planner.row(route.second.entry, route.second.museumName, `Visit until ${route.second.visitEnds}`),
    );
    for (const check of route.checks) {
      const item = document.createElement("li");
      item.textContent = `${check.ok ? "✓" : "✗"} ${check.rule}: ${check.evidence}`;
      list.append(item);
    }
    checks.hidden = false;
    next.hidden = this.plan.count < 2;
  }

  /**
   * A button that makes one change to the visitor's window and plans again.
   *
   * :param change: One entry of changesThatFit.
   * :return: The button element.
   */
  changeButton(change) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "change";
    button.textContent = change.say;
    button.addEventListener("click", () => this.fill({ ...this.query, [change.field]: change.to }));
    return button;
  }

  /**
   * One row of the route card.
   *
   * :param time: The time shown on the left.
   * :param name: The stop's name.
   * :param detail: The line under the name.
   * :return: The row element.
   */
  static row(time, name, detail) {
    const row = document.createElement("div");
    row.className = "row";
    const when = document.createElement("b");
    when.textContent = time;
    const what = document.createElement("div");
    what.textContent = name;
    const more = document.createElement("span");
    more.textContent = detail;
    what.append(more);
    row.append(when, what);
    return row;
  }

  /**
   * A plain paragraph for the route card.
   *
   * :param text: The text.
   * :return: The paragraph element.
   */
  static note(text) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    return paragraph;
  }
}

/**
 * The page object the actions module and site.js import.
 */
export class App {
  static page = new Planner();

  /**
   * Wire the page's own controls and show the default day.
   */
  static start() {
    document.querySelector("#planner").addEventListener("submit", App.submit);
    document.querySelector("#next").addEventListener("click", App.next);
    App.drawSchedule();
    App.page.show(App.page.readForm());
  }

  /**
   * List every entry and departure from SCHEDULE, so the page and the code show one timetable.
   */
  static drawSchedule() {
    const list = document.querySelector("#schedule-list");
    const add = (text) => {
      const item = document.createElement("li");
      item.textContent = text;
      list.append(item);
    };
    for (const museum of Object.values(SCHEDULE.museums)) {
      add(`${museum.name}: entries at ${museum.entries.map(clock).join(", ")}. A visit takes ${museum.visitMinutes} minutes.`);
    }
    for (const id of ["A", "B"]) {
      const rides = SCHEDULE.departures.filter((ride) => ride.from === id);
      add(`Shuttle from ${museumName(id)}: ${rides.map((ride) => `${clock(ride.leave)} (${ride.minutes} min${ride.stepFree ? ", step free" : ""})`).join(", ")}.`);
    }
  }

  /**
   * The form's submit handler.
   *
   * :param event: The submit event.
   */
  static submit(event) {
    event.preventDefault();
    App.page.show(App.page.readForm());
  }

  /**
   * The Next route button's handler.
   */
  static next() {
    App.page.next();
  }
}

export { Planner, clock, minutes };

App.start();
