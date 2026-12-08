// Regression: "Cosa fare oggi a Messina" listed past seasons, legends and museums instead of today's events.
// Run: node --test tests/territory-search-today.test.mjs (Node >= 22.18, type stripping)
import test from "node:test";
import assert from "node:assert/strict";
import { appointmentSearchKeywords, rankTerritorySearch } from "../lib/territory-search.ts";

const now = new Date("2026-12-08T11:24:00Z");
const appointment = (title, startsAt, endsAt, location) => ({ title, location, keywords: appointmentSearchKeywords(title, location), href: `/e/${title}`, startsAt, endsAt, kind: "Appuntamenti" });
const catalog = [
  appointment("Mercato delle Pulci di Messina", "2026-01-03T23:00:00Z", "2026-12-26T23:00:00Z", "Messina (ME)"),
  appointment("Campionato Serie B Interregionale di Basket - Messina Basket School", "2026-09-26T22:00:00Z", "2026-12-12T23:00:00Z", "PalaTracuzzi, Via Leopoldo Nicotra, Messina, Messina, Sicilia"),
  appointment("Natale con i Pupi al Museo Gargano", "2026-12-07T23:00:00Z", "2027-01-01T23:00:00Z", "Museo dei Pupi Gargano, Via Oratorio San Francesco, Messina, Messina, Sicilia"),
  appointment("Natale a Messina 2026 - Messina si accende", "2026-12-07T23:00:00Z", "2027-01-06T23:00:00Z", "Messina, Messina, Sicilia"),
  appointment("XV Edizione del Presepe Vivente a Curcuraci", "2026-11-30T23:00:00Z", "2026-12-30T23:00:00Z", "Via Marco Longo, località Curcuraci, Messina, Messina, Sicilia"),
  appointment("Natale a Taormina", "2026-11-13T23:00:00Z", "2027-01-05T23:00:00Z", "Taormina (ME)"),
  appointment("Miti sotto l'albero - canti e balli", "2026-12-10T23:00:00Z", "2026-12-10T23:00:00Z", "Auditorium del Palacultura Antonello da Messina, Messina, Messina, Sicilia"),
  { title: "Mata e Grifone, i Giganti di Messina", description: "Il gigante che dovette cambiare", keywords: "Messina", href: "/storie/mata", kind: "Storie" },
  { title: "Museo Regionale Interdisciplinare di Messina — MuMe", description: "Antonello da Messina e Caravaggio", keywords: "cultura museo Messina", href: "/cultura/mume", kind: "Luoghi" },
  { title: "Degustazione nello Stretto di Messina", description: "Degustazione panoramica nello Stretto.", keywords: "Degustazioni Messina", href: "/esperienze/degustazione", kind: "Esperienze" },
];

test("cosa fare oggi a messina: today's Messina events first, seasons and elsewhere only as suggestions", () => {
  const results = rankTerritorySearch("Cosa fare oggi a messina", catalog, now);
  const hits = results.filter(r => !r.partial).map(r => r.item.title);
  const suggestions = results.filter(r => r.partial).map(r => r.item.title);
  assert.deepEqual(new Set(hits), new Set(["Natale con i Pupi al Museo Gargano", "Natale a Messina 2026 - Messina si accende", "XV Edizione del Presepe Vivente a Curcuraci"]));
  for (const title of ["Mercato delle Pulci di Messina", "Campionato Serie B Interregionale di Basket - Messina Basket School", "Natale a Taormina", "Degustazione nello Stretto di Messina"]) assert.ok(suggestions.includes(title), title);
  for (const title of ["Mata e Grifone, i Giganti di Messina", "Museo Regionale Interdisciplinare di Messina — MuMe", "Miti sotto l'albero - canti e balli"]) assert.ok(!results.some(r => r.item.title === title), title);
  // events starting today come before those already running
  assert.ok(hits.indexOf("Natale con i Pupi al Museo Gargano") < hits.indexOf("XV Edizione del Presepe Vivente a Curcuraci"));
});

test("topic queries keep matching on venue and seasons when no day is asked", () => {
  assert.ok(rankTerritorySearch("pupi messina", catalog, now).some(r => r.item.title.includes("Pupi") && !r.partial));
  assert.ok(rankTerritorySearch("basket", catalog, now).some(r => r.item.title.includes("Basket") && !r.partial));
  assert.ok(rankTerritorySearch("museo oggi", catalog, now).some(r => r.item.title.includes("MuMe") && !r.partial));
});
