import test from "node:test";
import assert from "node:assert/strict";
import { applyEventFilter, cardWhen, eventWhen, isLongRunning, otherDateLabel, preparePublicEvents, weekendDays } from "../lib/public-events.ts";

const now = new Date("2026-12-10T08:00:00Z"); // giovedì 10 dicembre 2026, 09:00 a Roma
const row = (id, title, startsAt, extra = {}) => ({ id, title, startsAt, endsAt: null, location: null, ...extra });

test("past events, administrative notices and already finished shows are left out", () => {
  const events = preparePublicEvents([
    row("old", "Concerto passato", "2026-12-01T19:00:00Z", { startPrecision: "datetime" }),
    row("permit", "Autorizzazione per l'esercizio del commercio su aree pubbliche", "2026-06-30T22:00:00Z", { endsAt: "2026-12-30T23:00:00Z", startPrecision: "date" }),
    row("next", "Teatro stasera", "2026-12-10T19:30:00Z", { startPrecision: "datetime" }),
  ], now);
  assert.deepEqual(events.map(e => e.id), ["next"]);
});

test("date-only events never show 00:00 and use the /cerca wording", () => {
  const [event] = preparePublicEvents([row("a", "Festa di Santa Lucia", "2026-12-12T23:00:00Z", { endsAt: "2026-12-12T23:00:00Z", startPrecision: "date" })], now);
  assert.equal(eventWhen(event, now), "domenica 13 dicembre 2026");
  assert.equal(cardWhen(event, now), "");
  const [timed] = preparePublicEvents([row("b", "La Corona contro Oscar Wilde", "2026-12-11T20:00:00Z", { startPrecision: "datetime" })], now);
  assert.equal(eventWhen(timed, now), "venerdì 11 dicembre 2026 alle 21:00");
});

test("an event under way is shown as «in corso, fino a» instead of its old start date", () => {
  const [event] = preparePublicEvents([row("a", "Natale a Taormina", "2026-11-13T23:00:00Z", { endsAt: "2027-01-05T23:00:00Z", startPrecision: "date" })], now);
  assert.equal(eventWhen(event, now), "in corso, fino a mercoledì 6 gennaio 2027");
  assert.equal(isLongRunning(event), false);
  const [season] = preparePublicEvents([row("b", "Cerchio Sciamanico", "2024-10-26T08:30:00Z", { endsAt: "2027-09-25T17:30:00Z", startPrecision: "datetime" })], now);
  assert.equal(isLongRunning(season), true);
});

test("the same concert from two sources is shown once, with its time", () => {
  const events = preparePublicEvents([
    row("pif", "Concerto di Gigi D'Alessio", "2027-06-18T22:00:00Z", { endsAt: "2027-06-18T22:00:00Z", location: "Stadio Franco Scoglio, Messina", startPrecision: "date" }),
    row("chev", "Gigi Stadi 2027 – Messina", "2027-06-19T19:00:00Z", { endsAt: "2027-06-19T21:00:00Z", location: "Stadio Franco Scoglio-San Filippo", startPrecision: "datetime" }),
    row("other", "Ultimo a Messina", "2027-06-28T18:45:00Z", { location: "Stadio Franco Scoglio", startPrecision: "datetime" }),
  ], now);
  assert.deepEqual(events.map(e => e.id), ["chev", "other"]);
});

test("a show repeated on several evenings becomes one card with the other dates", () => {
  const events = preparePublicEvents([
    row("d1", "La questione dell’imbuto", "2026-12-10T19:30:00Z", { location: "Sala Laudamo", startPrecision: "datetime" }),
    row("d2", "La questione dell’imbuto", "2026-12-11T19:30:00Z", { location: "Sala Laudamo", startPrecision: "datetime" }),
    row("d3", "La questione dell’imbuto", "2026-12-12T19:30:00Z", { location: "Sala Laudamo", startPrecision: "datetime" }),
  ], now);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].otherDates.map(o => o.id), ["d2", "d3"]);
});

test("quick filters: oggi, weekend, gratis, con bambini", () => {
  const events = preparePublicEvents([
    row("today", "Concerto stasera", "2026-12-10T19:00:00Z", { startPrecision: "datetime" }),
    row("sat", "Escursione ingresso libero", "2026-12-12T08:00:00Z", { startPrecision: "datetime" }),
    row("kids", "Una Buatta di stranezze, circo per bambini e famiglie", "2026-12-28T23:00:00Z", { startPrecision: "date" }),
  ], now);
  assert.deepEqual(weekendDays(now), ["2026-12-12", "2026-12-13"]);
  assert.deepEqual(applyEventFilter(events, "oggi", now).map(e => e.id), ["today"]);
  assert.deepEqual(applyEventFilter(events, "weekend", now).map(e => e.id), ["sat"]);
  assert.deepEqual(applyEventFilter(events, "gratis", now).map(e => e.id), ["sat"]);
  assert.deepEqual(applyEventFilter(events, "bambini", now).map(e => e.id), ["kids"]);
});

test("card wording for festivals: started, not started, last day", () => {
  const [last, future] = preparePublicEvents([
    row("a", "Palcoscenico aperto", "2026-12-03T23:00:00Z", { endsAt: "2026-12-09T23:00:00Z", startPrecision: "date" }),
    row("b", "Stagione concertistica", "2026-12-11T23:00:00Z", { endsAt: "2026-12-20T23:00:00Z", startPrecision: "date" }),
  ], now);
  assert.equal(cardWhen(last, now), "Ultimo giorno oggi");
  assert.equal(cardWhen(future, now), "Dal sab 12 dic al lun 21 dic");
});

test("in English the agenda shows English dates and words (IT | EN switch)", () => {
  const [timed] = preparePublicEvents([row("b", "La Corona contro Oscar Wilde", "2026-12-11T20:00:00Z", { startPrecision: "datetime" })], now);
  assert.equal(eventWhen(timed, now, "en"), "Friday, 11 December 2026 at 21:00");
  assert.equal(otherDateLabel({ startsAt: "2026-12-11T20:00:00Z", dateOnly: false }, "en"), "Fri 11 Dec at 21:00");
  const [running] = preparePublicEvents([row("a", "Natale a Taormina", "2026-11-13T23:00:00Z", { endsAt: "2027-01-05T23:00:00Z", startPrecision: "date" })], now);
  assert.equal(eventWhen(running, now, "en"), "on now, until Wednesday, 6 January 2027");
  // Italian stays the default.
  assert.equal(eventWhen(timed, now), "venerdì 11 dicembre 2026 alle 21:00");
});
