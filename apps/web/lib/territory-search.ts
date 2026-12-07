import type { DiscoveryIntent } from "./discovery";

export type SearchItem = {
  title: string;
  description?: string | null;
  keywords?: string | null;
  href: string;
  kind: "Luoghi" | "Appuntamenti" | "Esperienze";
  startsAt?: string;
  imageUrl?: string;
  imageAlt?: string;
  location?: string | null;
  interestKeys?: readonly string[];
};

const stopWords = new Set("a al alla alle ai allo all con che come cosa da dal dei del della di dov e ed gli il in la le lo mi nel nella ne per piu quale qualche qualcuno qualcosa si su sul sulla uno un una vorrei voglio fare vedere trovare posso consigliami adatto adatta".split(" "));
const meanings = [
  /^(passeggiat\w*|pasggiat\w*|camminat\w*|trekking|escursion\w*|sentier\w*)$/,
  /^(mare|costa|coste|costier\w*|spiagg\w*|balnear\w*|litor\w*)$/,
  /^(bambin\w*|famigli\w*|piccol\w*|ragazz\w*)$/,
  /^(muse\w*|monument\w*|cultur\w*|stori\w*|chies\w*)$/,
  /^(degust\w*|vin[oi]|cantin\w*|sapori|gastronom\w*)$/,
  /^(event[oi]|appuntament\w*|manifestazion\w*)$/,
  /^(borg[oh]i?|villagg\w*)$/,
  /^(teatr\w*|spettacol\w*|commedi\w*|prosa|dramm\w*|palcoscenic\w*)$/,
  /^(music\w*|concert\w*|jazz|orchestr\w*|band|live|dj)$/,
  /^(mostr\w*|esposizion\w*|galleri\w*|vernissage|arte|artistic\w*)$/,
  /^(sagr\w*|gastronom\w*|enogastronom\w*|food)$/,
  /^(mercatin\w*|fier\w*|mercato)$/,
  /^(natal\w*|presepi?\w*|capodann\w*|befan\w*|festiv\w*)$/,
];

const appointmentGenres: [RegExp, string][] = [
  [/teatr|spettacol|commedi|dramm|palcoscenic|sipario|prosa|compagnia|cabaret/i, "teatro spettacoli teatrali spettacolo prosa"],
  [/concert|music|jazz|orchestr|coro|quartet|live|dj\b|band|festival|opera|lirica/i, "musica concerto concerti spettacolo musicale"],
  [/mostr|esposizion|galleri|vernissage|museo|arte\b|artistic/i, "mostra mostre arte esposizione cultura"],
  [/sagr|degust|gastronom|enogastronom|vino|cantina|food|cibo/i, "sagra sagre gastronomia degustazione sapori"],
  [/mercatin|fiera|mercato/i, "mercatini mercato fiera"],
  [/natal|presepe|babbo|befana|immacolata|capodanno|christmas|villaggio/i, "natale natalizio feste presepe"],
  [/bambin|famigli|ragazz|piccol|giostr|burattin|marionett|laboratorio/i, "bambini famiglie ragazzi"],
  [/escursion|trekking|cammin|sentier|passeggiat/i, "escursione trekking passeggiata natura"],
  [/libro|libri|presentazione|convegno|incontro|conferenza|cinema|film|proiezion/i, "cultura incontro libri cinema"],
  [/volley|pallavolo|basket|calcio|torneo|campionato|gara|sport|maratona/i, "sport campionato torneo"],
];

/** Genre synonyms for an appointment, derived from its title and venue; used only as search keywords. */
export function appointmentSearchKeywords(title: string, location?: string | null): string {
  const text = `${title} ${location ?? ""}`;
  return ["evento appuntamento", ...appointmentGenres.filter(([pattern]) => pattern.test(text)).map(([, words]) => words)].join(" ");
}

const romeDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
const weekdays = ["domenica", "lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato"];

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function words(value: string) {
  return normalize(value).split(" ").filter(word => word.length > 1);
}

function nearbyWord(first: string, second: string) {
  if (first.length < 6 || second.length < 6 || Math.abs(first.length - second.length) > 1) return false;
  for (let index = 0; index < first.length; index++) {
    if (first[index] === second[index]) continue;
    return first.slice(index + 1) === second.slice(index + 1)
      || first.slice(index + 1) === second.slice(index)
      || first.slice(index) === second.slice(index + 1)
      || (first[index] === second[index + 1] && first[index + 1] === second[index] && first.slice(index + 2) === second.slice(index + 2));
  }
  return true;
}

export function interpretTerritorySearch(query: string, now = new Date()) {
  const tokens = words(query);
  const requestedWeekday = weekdays.findIndex(day => tokens.includes(day));
  const today = new Date(`${romeDate.format(now)}T00:00:00Z`);
  const offset = tokens.includes("oggi") ? 0 : tokens.includes("domani") ? 1
    : requestedWeekday >= 0 ? (requestedWeekday - today.getUTCDay() + 7) % 7 : null;
  if (offset !== null) today.setUTCDate(today.getUTCDate() + offset);
  return {
    terms: [...new Set(tokens.filter(word => !stopWords.has(word) && !weekdays.includes(word) && word !== "oggi" && word !== "domani"))].slice(0, 14),
    date: offset === null ? null : today.toISOString().slice(0, 10),
  };
}

export function suggestedDiscoveryIntents(query: string): DiscoveryIntent[] {
  const { terms } = interpretTerritorySearch(query);
  const options: [DiscoveryIntent, RegExp][] = [
    ["sea", meanings[1]],
    ["nature", meanings[0]],
    ["culture", meanings[3]],
    ["food-wine", meanings[4]],
    ["stories-places", meanings[6]],
    ["relax", /^relax$/],
    ["adventure", /^avventur\w*$/],
  ];
  return options.filter(([, pattern]) => terms.some(term => pattern.test(term))).map(([intent]) => intent).slice(0, 3);
}

function termScore(term: string, title: string[], body: string[]): number {
  if (title.includes(term)) return 9;
  if (body.includes(term)) return 5;
  const meaning = meanings.find(pattern => pattern.test(term));
  if (meaning && title.some(word => meaning.test(word))) return 6;
  if (meaning && [...title, ...body].some(word => meaning.test(word))) return 4;
  if (title.some(word => nearbyWord(term, word))) return 3;
  return 0;
}

export type SearchInterest = { interest_key: string; explicit_score?: number | null };

// Explicit preferences only; never let personalization outrank textual relevance.
export function searchInterestKeys(interests: readonly SearchInterest[]): ReadonlySet<string> {
  const allowed = new Set(["cultura", "miti-leggende", "borghi", "sapori", "mare", "natura-trekking", "avventura", "esperienze"]);
  return new Set(interests.filter(item => Number(item.explicit_score) > 0).map(item => item.interest_key === "culture" ? "cultura" : item.interest_key === "food-wine" ? "sapori" : item.interest_key).filter(key => allowed.has(key)));
}

export function rankTerritorySearch(query: string, items: SearchItem[], now = new Date(), interests: ReadonlySet<string> = new Set()) {
  const { terms, date } = interpretTerritorySearch(query, now);
  const meaningfulTerms = terms.filter(term => !meanings[2].test(term));
  return items.flatMap(item => {
    const title = words(item.title);
    const body = words(`${item.description ?? ""} ${item.keywords ?? ""}`);
    const knownDay = item.startsAt ? romeDate.format(new Date(item.startsAt)) : null;
    if (date && knownDay && date !== knownDay) return [];
    const scores = meaningfulTerms.map(term => termScore(term, title, body));
    const matches = scores.filter(Boolean).length;
    if ((meaningfulTerms.length && !matches) || (!meaningfulTerms.length && !date)) return [];
    const score = scores.reduce((sum, value) => sum + value, 0)
      + (date && knownDay ? 10 : 0)
      + (terms.some(term => meanings[2].test(term)) && body.some(word => meanings[2].test(word)) ? 3 : 0);
    if (!score) return [];
    return [{ item, score, partial: matches < meaningfulTerms.length, dateUnconfirmed: Boolean(date && !knownDay) }];
  }).sort((first, second) => Number(first.partial) - Number(second.partial) || second.score - first.score || Number(Boolean(second.item.interestKeys?.some(key => interests.has(key)))) - Number(Boolean(first.item.interestKeys?.some(key => interests.has(key))))).slice(0, 24);
}
