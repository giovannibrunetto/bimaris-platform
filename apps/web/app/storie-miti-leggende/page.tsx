import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getPublishedStories } from "@/data/stories";
import { bilingual, type Lang } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "./stories-mobile.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    metaTitle: "Messina, tra mito e leggenda | BIMARIS",
    metaDescription: "Scopri miti e leggende di Messina e dello Stretto: Colapesce, Mata e Grifone, Fata Morgana, Scilla e Cariddi e i luoghi reali cui sono legati.",
    types: { natural: "Leggenda naturale", devotional: "Tradizione devozionale", myth: "Mito", popularLegend: "Leggenda popolare", popularTradition: "Tradizione popolare", legend: "Leggenda", tradition: "Tradizione" },
    places: (n: number) => n === 1 ? "1 luogo collegato" : n > 1 ? `${n} luoghi collegati` : "Racconto dello Stretto",
    title: "Messina, tra mito e leggenda",
    lead: "Racconti che nascono dal mare, dai quartieri e dalla memoria della città. Leggi la storia e poi raggiungi i luoghi reali cui è legata.",
    kicker: "Tra racconto e territorio",
    sectionTitle: "Le storie dello Stretto",
    sectionLead: "Ogni scheda collega il racconto ai luoghi di Messina che permettono di leggerlo direttamente nel paesaggio.",
    read: "Leggi la storia →",
    emptyTitle: "Contenuti in preparazione",
    emptyText: "Stiamo raccogliendo le storie, i miti e le leggende del territorio messinese.",
    mapKicker: "Esplora",
    mapTitle: "Trova le storie sulla mappa.",
    mapLead: "Orientati tra Messina e lo Stretto.",
    mapCta: "Apri la mappa BIMARIS",
  },
  en: {
    metaTitle: "Messina: myths and legends | BIMARIS",
    metaDescription: "Discover the myths and legends of Messina and the Strait: Colapesce, Mata and Grifone, Fata Morgana, Scylla and Charybdis, and the real places linked to them.",
    types: { natural: "Nature legend", devotional: "Religious tradition", myth: "Myth", popularLegend: "Folk legend", popularTradition: "Folk tradition", legend: "Legend", tradition: "Tradition" },
    places: (n: number) => n === 1 ? "1 linked place" : n > 1 ? `${n} linked places` : "A tale of the Strait",
    title: "Messina: myths and legends",
    lead: "Tales born from the sea, the neighbourhoods and the memory of the city. Read the story, then visit the real places it is linked to. The stories are in Italian.",
    kicker: "Between story and place",
    sectionTitle: "Stories of the Strait",
    sectionLead: "Each page links the story to the places in Messina where you can see it in the landscape.",
    read: "Read the story →",
    emptyTitle: "Coming soon",
    emptyText: "We are gathering the stories, myths and legends of the Messina area.",
    mapKicker: "Explore",
    mapTitle: "Find the stories on the map.",
    mapLead: "Find your way between Messina and the Strait.",
    mapCta: "Open the BIMARIS map",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription, alternates: { canonical: "/storie-miti-leggende" } };
}

const cardImagePositions: Record<string, string> = {
  "orione-origini-mitiche-messina": "center 35%",
  "crono-falce-porto": "center 80%",
  "truvatura-via-cardines": "center 25%",
  "dina-e-clarenza": "center 32%",
};

const cardImageFits: Record<string, "cover" | "contain"> = {};

function storyTypeLabel(storyType: string, lang: Lang) {
  const types = text[lang].types;
  const normalized = storyType.trim().toLowerCase();
  if (normalized.includes("fenomeno naturale")) return types.natural;
  if (normalized.includes("religioso") || normalized.includes("devozionale")) return types.devotional;
  if (normalized.includes("mito")) return types.myth;
  if (normalized.includes("leggenda popolare")) return types.popularLegend;
  if (normalized.includes("tradizione popolare")) return types.popularTradition;
  if (normalized.includes("leggenda")) return types.legend;
  if (normalized.includes("tradizione")) return types.tradition;
  return storyType;
}

export default async function StoriesPage() {
  const lang = await getLang();
  const t = text[lang];
  const stories = await getPublishedStories();
  return (
    <>
      <section className="page-hero discovery-page-hero bimaris-ambient-hero stories-page-hero ux-brand-05-hero ux-brand-05-hero--standard" style={{ minHeight: 0 }}>
        <h1 style={{ marginTop: 0, marginBottom: 14 }}>{t.title}</h1>
        <p style={{ marginBottom: 0 }}>{t.lead}</p>
      </section>

      <section className="section discovery-page-first bimaris-ambient-section stories-page-first">
        <div className="section-head">
          <div><div className="kicker stories-section-kicker ux-brand-05-section-kicker">{t.kicker}</div><h2>{t.sectionTitle}</h2></div>
          <p>{t.sectionLead}</p>
        </div>

        {stories.length > 0 ? (
          <div className="cards stories-cards">
            {stories.map((story, index) => {
              const cardImage = story.imageUrl;
              const cardAlt = story.imageAlt ?? story.title;
              const isBundledImage = Boolean(cardImage?.startsWith("/storie-miti-leggende/"));
              const cardImagePosition = cardImagePositions[story.slug] ?? "center";
              const cardImageFit = cardImageFits[story.slug] ?? "cover";
              const containClass = cardImageFit === "contain" ? " story-card-media--contain" : "";
              return (
                <Link className="card story-card public-discovery-card" href={`/storie-miti-leggende/${story.slug}`} key={story.id}>
                  <div className={`card-media story-card-media${containClass}`} style={{ position: "relative", minHeight: 0, height: "190px", padding: 0, overflow: "hidden", background: "linear-gradient(135deg, #8d7354, #4f3b28)" }}>
                    {cardImage && cardImageFit === "contain" && (
                      <img src={cardImage} alt="" aria-hidden="true" loading="lazy" decoding="async" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", filter: "blur(24px) brightness(.76)", transform: "scale(1.14)", pointerEvents: "none" }} />
                    )}
                    {cardImage && (isBundledImage ? (
                      <Image src={cardImage} alt={cardAlt} fill unoptimized={story.slug === "fata-morgana-stretto"} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : undefined} style={{ objectFit: cardImageFit, objectPosition: cardImagePosition }} />
                    ) : (
                      <img src={cardImage} alt={cardAlt} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : undefined} decoding="async" style={{ width: "100%", height: "100%", display: "block", objectFit: cardImageFit, objectPosition: cardImagePosition }} />
                    ))}
                    <span style={{ position: "absolute", top: 12, right: 12 }}>{storyTypeLabel(story.storyType, lang)}</span>
                  </div>
                  <div className="card-body story-card-body" style={{ padding: "18px 20px 20px" }}>
                    <div className="eyebrow">{t.places(story.places.length)}</div>
                    <h3 style={{ marginTop: 8, marginBottom: 8 }}>{story.title}</h3>
                    <p className="story-card-excerpt" style={{ marginBottom: 14 }}>{story.excerpt}</p>
                    <span className="text-link">{t.read}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="detail-panel"><h3>{t.emptyTitle}</h3><p>{t.emptyText}</p></div>
        )}
      </section>

      <section className="section sand bimaris-ambient-section stories-map-cta">
        <div className="section-head">
          <div><div className="kicker">{t.mapKicker}</div><h2>{t.mapTitle}</h2></div>
          <p>{t.mapLead}</p>
        </div>
        <Link className="button" href="/mappa">{t.mapCta}</Link>
      </section>
    </>
  );
}
