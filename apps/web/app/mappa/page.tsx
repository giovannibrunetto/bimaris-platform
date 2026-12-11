import Link from "next/link";
import "./map-filters.css";
import { getVillageHistoricalPeriods, getVillagePointHistoricalPeriods } from "@/data/village-historical-periods";
import { BimarisGoogleMap, type BimarisMapPoint, type MapFilterKey } from "@/components/BimarisGoogleMapV2";
import { getPublishedCultureEntries, getPublishedExperiences } from "@/data/live";
import { getPublishedOperators } from "@/data/operators";
import { getPublishedStories } from "@/data/stories";
import { getPublishedVillagePoints, getPublishedVillages } from "@/data/villages";
import { bilingual, type Lang } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { experienceCategoryLabel, isExperienceCategory } from "@/lib/experience-categories";

const text = bilingual({
  it: {
    poi: { church: "Chiesa", museum: "Museo", castle: "Castello e fortificazione", archaeology: "Area archeologica e paesaggistica", nature: "Natura", gate: "Porta storica", monument: "Monumento", other: "Luogo da vedere" },
    openCulture: "Apri la scheda culturale", myths: "Miti e leggende", openOperator: "Apri la scheda operatore", openExperience: "Apri l'esperienza", openVillage: "Apri la scheda del borgo",
    backToVillage: (name: string) => `Torna alla scheda di ${name}`,
    storyContext: (title: string) => `Sono mostrati i luoghi collegati alla leggenda “${title}”. Gli altri punti BIMARIS restano disponibili nei filtri della mappa.`,
    cultureContext: (title: string) => `Hai aperto la mappa da ${title}. Il luogo resta come riferimento, mentre tutti gli altri punti BIMARIS rimangono disponibili nei filtri.`,
    villageContext: (name: string) => `Sulla mappa sono state aggiunte le singole tappe da vedere a ${name}, insieme agli altri punti BIMARIS.`,
    defaultContext: "Monumenti e cultura, miti e leggende, sapori e territori, borghi ed esperienze sono organizzati anche geograficamente. Puoi filtrare la mappa e combinare le singole tappe nel tuo percorso.",
    title: "Mappa BIMARIS", lead: "Esplora la mappa e seleziona i marker per scoprire i luoghi e le attività di BIMARIS.",
    activeStory: "Leggenda attiva:", general: "Mappa generale", backStory: "Torna alla leggenda", activeCulture: "Luogo culturale attivo:", backPlace: "Torna alla scheda", activeVillage: "Contesto borgo attivo:",
  },
  en: {
    poi: { church: "Church", museum: "Museum", castle: "Castle and fortification", archaeology: "Archaeological and scenic area", nature: "Nature", gate: "Historic gate", monument: "Monument", other: "Place to see" },
    openCulture: "Open the culture page", myths: "Myths and legends", openOperator: "Open the business page", openExperience: "Open the experience", openVillage: "Open the village page",
    backToVillage: (name: string) => `Back to the ${name} page`,
    storyContext: (title: string) => `Showing the places linked to the legend “${title}”. All other BIMARIS points are still available in the map filters.`,
    cultureContext: (title: string) => `You opened the map from ${title}. The place stays as a reference, and all other BIMARIS points are still available in the filters.`,
    villageContext: (name: string) => `The individual stops to see in ${name} have been added to the map, together with the other BIMARIS points.`,
    defaultContext: "Monuments and culture, myths and legends, food and places, villages and experiences are also arranged on the map. You can filter the map and combine stops into your own route.",
    title: "BIMARIS map", lead: "Explore the map and select the markers to discover BIMARIS places and activities.",
    activeStory: "Legend shown:", general: "Full map", backStory: "Back to the legend", activeCulture: "Cultural site shown:", backPlace: "Back to the page", activeVillage: "Village shown:",
  },
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

function uniqueFilters(filters: MapFilterKey[]) { return Array.from(new Set(filters)); }
function operatorFilters(category?: string): MapFilterKey[] { const filters: MapFilterKey[] = ["operatori"]; const value = (category ?? "").toLowerCase(); if (/ristor|enotec|cantin|vino|vinicol|degust|gastronom|produtt|caseific|salum|pastic|panific|agritur|food|sapori/.test(value)) filters.push("sapori-territori"); return uniqueFilters(filters); }
function categoryDisplayName(category: string, lang: Lang) { return isExperienceCategory(category) ? experienceCategoryLabel(category, lang) : lang === "en" ? "Experience" : "Esperienza"; }
function villagePoiType(name: string, lang: Lang) { const poi = text[lang].poi; const value = name.toLowerCase(); if (/chiesa|duomo|basilio|salvatore/.test(value)) return poi.church; if (/museo|manos/.test(value)) return poi.museum; if (/castello|torre/.test(value)) return poi.castle; if (/tempio|archeolog|argimusco/.test(value)) return poi.archaeology; if (/bosco|malabotta/.test(value)) return poi.nature; if (/porta/.test(value)) return poi.gate; if (/monumento/.test(value)) return poi.monument; return poi.other; }
function normalized(value?: string) { return (value ?? "").trim().toLowerCase(); }

export default async function MapPage({ searchParams }: { searchParams: Promise<{ borgo?: string; storia?: string; espandi?: string; lat?: string; lng?: string; q?: string }> }) {
  const { borgo, storia, lat, lng, q } = await searchParams;
  const lang = await getLang();
  const t = text[lang];
  const [cultureEntries, stories, operators, experiences, villages] = await Promise.all([getPublishedCultureEntries(), getPublishedStories(), getPublishedOperators(), getPublishedExperiences(), getPublishedVillages()]);
  const activeVillage = borgo ? villages.find(village => village.slug === borgo) : undefined;
  const activeStory = storia ? stories.find(story => story.slug === storia) : undefined;
  const requestedLat = lat ? Number(lat) : NaN;
  const requestedLng = lng ? Number(lng) : NaN;
  const requestedQuery = normalized(q);
  const activeCulture = cultureEntries.find(entry => {
    if (Number.isFinite(requestedLat) && Number.isFinite(requestedLng) && Number.isFinite(entry.latitude) && Number.isFinite(entry.longitude)) {
      return Math.abs(entry.latitude! - requestedLat) < 0.00001 && Math.abs(entry.longitude! - requestedLng) < 0.00001;
    }
    if (!requestedQuery) return false;
    return [entry.googleMapsQuery, entry.address, entry.title].some(value => normalized(value) === requestedQuery);
  });
  const allVillagePointGroups = await Promise.all(villages.map(village => getPublishedVillagePoints(village.id)));
  const villagePointsById = new Map(villages.map((village, index) => [village.id, allVillagePointGroups[index]]));
  const activeVillagePoints = activeVillage ? villagePointsById.get(activeVillage.id) ?? [] : [];
  const culturePoints: BimarisMapPoint[] = cultureEntries.map(entry => ({ id: `culture-${entry.id}`, kind: "culture", title: entry.title, address: entry.address, googleMapsQuery: entry.googleMapsQuery, latitude: entry.latitude, longitude: entry.longitude, filterCategories: ["cultura"], historicalPeriods: Array.from(new Set([...(entry.primaryHistoricalPeriod ? [entry.primaryHistoricalPeriod] : []), ...(entry.historicalPeriods ?? [])])), categoryLabel: entry.category, links: [{ label: t.openCulture, href: `/cultura/${entry.slug}` }] }));
  const legendPointsByQuery = new Map<string, BimarisMapPoint>();
  stories.forEach(story => { story.places.forEach(place => { const key = place.googleMapsQuery.trim().toLowerCase(); const existing = legendPointsByQuery.get(key); const storyLink = { label: story.title, href: `/storie-miti-leggende/${story.slug}` }; if (existing) { if (!existing.links.some(link => link.href === storyLink.href)) existing.links.push(storyLink); return; } legendPointsByQuery.set(key, { id: `legend-${story.slug}-${place.position}`, kind: "legend", title: place.label ?? place.name, address: place.address, googleMapsQuery: place.googleMapsQuery, latitude: place.latitude, longitude: place.longitude, filterCategories: ["miti-leggende"], categoryLabel: t.myths, links: [storyLink] }); }); });
  const legendPoints = Array.from(legendPointsByQuery.values());
  const operatorPoints: BimarisMapPoint[] = operators.map(operator => ({ id: `operator-${operator.id}`, kind: "operator", title: operator.name, address: operator.address, googleMapsQuery: operator.googleMapsQuery, latitude: operator.latitude, longitude: operator.longitude, filterCategories: operatorFilters(operator.category), categoryLabel: operator.category, links: [{ label: t.openOperator, href: `/operatori/${operator.slug}` }] }));
  const experiencePoints: BimarisMapPoint[] = experiences.filter(experience => Boolean(experience.meetingPoint && experience.googleMapsQuery)).map(experience => ({ id: `experience-${experience.id}`, kind: "experience", title: experience.name, address: experience.meetingPoint, googleMapsQuery: experience.googleMapsQuery as string, latitude: experience.latitude, longitude: experience.longitude, filterCategories: ["esperienze"], categoryLabel: categoryDisplayName(experience.category, lang), links: [{ label: t.openExperience, href: `/esperienze/${experience.slug}` }] }));
  const villagePoints: BimarisMapPoint[] = villages.map(village => ({ id: `village-${village.id}`, kind: "village", title: village.name, address: village.address, googleMapsQuery: village.googleMapsQuery, latitude: village.latitude, longitude: village.longitude, filterCategories: ["borghi"], historicalPeriods: getVillageHistoricalPeriods(village.slug, (villagePointsById.get(village.id) ?? []).map(point => point.slug)), links: [{ label: t.openVillage, href: `/borghi/${village.slug}` }] }));
  const villagePoiPoints: BimarisMapPoint[] = activeVillage ? activeVillagePoints.map(point => ({ id: `village-poi-${point.id}`, kind: "village-poi", title: point.name, address: point.address, googleMapsQuery: point.googleMapsQuery, latitude: point.latitude, longitude: point.longitude, filterCategories: ["borghi"], historicalPeriods: getVillagePointHistoricalPeriods(activeVillage.slug, point.slug), categoryLabel: villagePoiType(point.name, lang), links: [{ label: t.backToVillage(activeVillage.name), href: `/borghi/${activeVillage.slug}` }] })) : [];
  const allPoints = [...culturePoints, ...legendPoints, ...operatorPoints, ...experiencePoints, ...villagePoints, ...villagePoiPoints];

  // A story deep-link starts focused on that story, while the map keeps the complete
  // BIMARIS dataset available to the filters. Selecting any filter exits the contextual
  // focus without requiring a page reload.
  const activeStoryHref = activeStory ? `/storie-miti-leggende/${activeStory.slug}` : undefined;
  const activeStoryPoints = activeStoryHref ? legendPoints.filter(point => point.links.some(link => link.href === activeStoryHref)) : [];
  const activeStoryPointKeys = activeStoryPoints.map(point => `${point.kind}:${point.id}`);

  const contextText = activeStory ? t.storyContext(activeStory.title) : activeCulture ? t.cultureContext(activeCulture.title) : activeVillage ? t.villageContext(activeVillage.name) : t.defaultContext;

  return <>
    <header className="map-page-intro ux-brand-05-hero ux-brand-05-hero--compact"><h1>{t.title}</h1><p>{activeStory || activeVillage || activeCulture ? contextText : t.lead}</p></header>
    <section className="section map-page-section map-page-unified ux-brand-05-map-content">
      {activeStory && <div style={{ marginBottom: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}><span style={{ color: "#87642d", fontWeight: 700 }}>{t.activeStory} {activeStory.title}</span><Link className="button" href="/mappa">{t.general}</Link><Link className="button" href={`/storie-miti-leggende/${activeStory.slug}`}>{t.backStory}</Link></div>}
      {!activeStory && activeCulture && <div style={{ marginBottom: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}><span style={{ color: "#87642d", fontWeight: 700 }}>{t.activeCulture} {activeCulture.title}</span><Link className="button" href="/mappa">{t.general}</Link><Link className="button" href={`/cultura/${activeCulture.slug}`}>{t.backPlace}</Link></div>}
      {!activeStory && !activeCulture && activeVillage && <div style={{ marginBottom: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}><span style={{ color: "#87642d", fontWeight: 700 }}>{t.activeVillage} {activeVillage.name}</span><Link className="button" href="/mappa">{t.general}</Link></div>}
      <BimarisGoogleMap lang={lang} points={allPoints} initialVisiblePointKeys={activeStory ? activeStoryPointKeys : undefined} />
    </section>
  </>;
}
