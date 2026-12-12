import Link from "next/link";
import { ExperienceCard } from "@/components/ExperienceCard";
import { createUserServerClient } from "@/lib/supabase/user-server";
import { getPublishedAppointments } from "@/data/public-appointments";
import { getPublishedCultureEntries, getPublishedExperiences } from "@/data/live";
import { getPublishedVillages } from "@/data/villages";
import { getPublishedStories } from "@/data/stories";
import { appointmentSearchKeywords, rankTerritorySearch, searchInterestKeys, suggestedDiscoveryIntents, type SearchItem } from "@/lib/territory-search";
import SearchForm from "./SearchForm";
import { bilingual, type Lang } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "./territory-search.css";

const text = bilingual({
  it: {
    kinds: { Luoghi: "Luoghi", Storie: "Storie", Esperienze: "Esperienze", Eventi: "Eventi" } as Record<string, string>,
    title: "Che ti va di fare?", placeholder: "Es. passeggiata sul mare", button: "Scopri Messina", label: "Cerca luoghi, eventi ed esperienze",
    noResults: "Nessun risultato per questa ricerca", noResultsText: "Non abbiamo trovato contenuti corrispondenti. Prova altre parole oppure esplora le opportunità disponibili.", moreIdeas: "Esplora altre idee",
    results: "Risultati della ricerca", related: "Potrebbe interessarti",
    severalDates: "Si svolge in più date: verifica il calendario.", checkAvailability: "Disponibilità per il giorno richiesto da verificare.",
    discover: "Scopri", more: "Scopri di più →", keepExploring: "Continua a esplorare", map: "Esplora la mappa", events: "Vedi gli eventi",
    regTitle: "E se BIMARIS si ricordasse di ciò che ti piace?", regText: "Salva ciò che ti interessa, ritrova le tue scoperte e personalizza il tuo modo di vivere Messina.", regCta: "Crea il tuo spazio BIMARIS",
    searchNote: null as string | null,
  },
  en: {
    kinds: { Luoghi: "Places", Storie: "Stories", Esperienze: "Experiences", Eventi: "Events" },
    title: "What do you feel like doing?", placeholder: "E.g. walk by the sea", button: "Discover Messina", label: "Search places, events and experiences",
    noResults: "No results for this search", noResultsText: "We couldn't find anything that matches. Try other words or explore what's available.", moreIdeas: "Explore more ideas",
    results: "Search results", related: "You might like",
    severalDates: "Takes place on several dates: check the calendar.", checkAvailability: "Availability on the requested day still to be confirmed.",
    discover: "Discover", more: "Find out more →", keepExploring: "Keep exploring", map: "Explore the map", events: "See the events",
    regTitle: "What if BIMARIS remembered what you like?", regText: "Save what interests you, find your discoveries again and shape your own way of living Messina.", regCta: "Create your BIMARIS space",
    searchNote: "Content on BIMARIS is written in Italian: Italian search words (e.g. «mare», «chiesa») may find more.",
  },
});

const dayFormat = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
const dayFormatEn = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
const timeFormat = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });

// Imported events often carry only a day (stored as local midnight): show the time only when there is one,
// and show the whole span for multi-day events instead of a start date that may be long past.
function appointmentWhen(startsAt: string, endsAt: string | null | undefined, lang: Lang) {
  const days = lang === "en" ? dayFormatEn : dayFormat;
  const start = new Date(startsAt);
  const end = endsAt ? new Date(endsAt) : null;
  const startDay = days.format(start);
  if (end && days.format(end) !== startDay) return lang === "en" ? `from ${startDay} to ${days.format(end)}` : `da ${startDay} a ${days.format(end)}`;
  const time = timeFormat.format(start);
  return time === "00:00" ? startDay : `${startDay} ${lang === "en" ? "at" : "alle"} ${time}`;
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const lang = await getLang();
  const t = text[lang];
  const raw = (await searchParams).q;
  const query = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 180) ?? "";
  const [culture, villages, stories, experiences, appointments] = query
    ? await Promise.all([getPublishedCultureEntries(), getPublishedVillages(), getPublishedStories(), getPublishedExperiences(), getPublishedAppointments()])
    : [[], [], [], [], []];
  const catalog: SearchItem[] = [
    ...culture.map((item): SearchItem => ({ title: item.title, description: item.excerpt, imageUrl: item.imageUrl, imageAlt: item.imageAlt, keywords: `cultura ${item.category ?? ""} ${item.address ?? ""}`, href: `/cultura/${item.slug}`, kind: "Luoghi", interestKeys: ["cultura"] })),
    ...villages.map((item): SearchItem => ({ title: item.name, description: item.excerpt, imageUrl: item.imageUrl, imageAlt: item.imageAlt, keywords: `borgo ${item.territory?.name ?? ""} ${item.address ?? ""}`, href: `/borghi/${item.slug}`, kind: "Luoghi", interestKeys: ["borghi"] })),
    ...stories.map((item): SearchItem => ({ title: item.title, description: item.excerpt, imageUrl: item.imageUrl, imageAlt: item.imageAlt, keywords: item.places.map(place => place.name).join(" "), href: `/storie-miti-leggende/${item.slug}`, kind: "Storie", interestKeys: ["miti-leggende"] })),
    ...experiences.map((item): SearchItem => ({ title: item.name, description: item.excerpt, keywords: `${item.categoryName} ${item.meetingPoint ?? ""}`, href: `/esperienze/${item.slug}`, kind: "Esperienze", interestKeys: ["esperienze", ({ degustazioni: "sapori", mare: "mare", avventura: "avventura", "trekking-natura": "natura-trekking" } as Record<string, string>)[item.category] ?? "esperienze"] })),
    ...appointments.map((item): SearchItem => ({ title: item.title, location: item.location, keywords: appointmentSearchKeywords(item.title, item.location), href: `/eventi/${item.id}`, startsAt: item.startsAt, endsAt: item.endsAt, kind: "Eventi" })),
  ];
  const userClient = query ? await createUserServerClient() : null;
  const claims = await userClient?.auth.getClaims().catch(() => null);
  const userId = claims?.data?.claims?.sub;
  let interests: ReadonlySet<string> = new Set();
  if (userClient && typeof userId === "string" && userId) {
    try {
      const { data, error } = await userClient.from("user_interests").select("interest_key,explicit_score").eq("user_id", userId);
      if (!error && data) interests = searchInterestKeys(data);
    } catch { /* Generic search remains available if preferences cannot be loaded. */ }
  }
  const matches = rankTerritorySearch(query, catalog, new Date(), interests);
  const discoveryParams = new URLSearchParams({ da: "ricerca" });
  const intents = suggestedDiscoveryIntents(query);
  if (intents.length) discoveryParams.set("intent", intents.join(","));
  const experienceByHref = new Map(experiences.map(item => [`/esperienze/${item.slug}`, item]));
  const exact = matches.filter(match => !match.partial);
  const related = matches.filter(match => match.partial);

  return (
    <main className="territory-search">
      <header className="territory-search-header">
        <h1>{t.title}</h1>
        <SearchForm query={query} placeholder={t.placeholder} label={t.label} buttonLabel={<>{t.button} <span aria-hidden="true">→</span></>} />
        {t.searchNote && <p className="muted" style={{ fontSize: 13 }}>{t.searchNote}</p>}
      </header>
      {query && <div className="territory-search-results">
        {matches.length === 0 && <section><h2>{t.noResults}</h2><p>{t.noResultsText}</p><Link href={`/cosa-faccio-oggi?${discoveryParams.toString()}`}>{t.moreIdeas}</Link></section>}
        {[{ title: t.results, entries: exact }, { title: t.related, entries: related }].map(group =>
          group.entries.length > 0 && <section key={group.title}>
            <h2>{group.title}</h2>
            <ul>{group.entries.map(({ item, dateUnconfirmed }) => {
              const experience = experienceByHref.get(item.href);
              const availabilityNote = !dateUnconfirmed || item.kind === "Storie" ? undefined
                : item.kind === "Eventi" ? t.severalDates : t.checkAvailability;
              return <li key={`${item.href}:${item.title}:${item.startsAt ?? ""}`}>
                {experience ? <ExperienceCard experience={experience} availabilityNote={availabilityNote} /> : (
                  <article className="card culture-card card-hit-area">
                    {item.imageUrl ? <div className="culture-card-media">
                      <img src={item.imageUrl} alt={item.imageAlt ?? ""} loading="lazy" decoding="async" />
                      <span>{t.kinds[item.kind] ?? item.kind}</span>
                    </div> : <div className="card-media territory-search-card-cover"><span>{t.kinds[item.kind] ?? item.kind}</span></div>}
                    <div className="card-body">
                      {item.location && <div className="eyebrow">{item.location}</div>}
                      <h3>{item.title}</h3>
                      {item.description && <p>{item.description}</p>}
                      {item.startsAt && <div className="meta-row"><time dateTime={item.startsAt}>{appointmentWhen(item.startsAt, item.endsAt, lang)}</time></div>}
                      {availabilityNote && <p>{availabilityNote}</p>}
                      <Link className="text-link card-primary-link" aria-label={`${t.discover} ${item.title}`} href={item.href}>{t.more}</Link>
                    </div>
                  </article>
                )}
              </li>;
            })}</ul>
          </section>
        )}
        <nav aria-label={t.keepExploring}><Link href="/mappa">{t.map}</Link><Link href="/eventi">{t.events}</Link></nav>
        {!claims?.data?.claims?.sub && <section className="territory-search-registration">
          <h2>{t.regTitle}</h2>
          <p>{t.regText}</p>
          <Link href="/accedi/utente">{t.regCta} <span aria-hidden="true">→</span></Link>
        </section>}
      </div>}
    </main>
  );
}
