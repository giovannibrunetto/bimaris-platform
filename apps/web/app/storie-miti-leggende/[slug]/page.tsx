import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BehaviorTrackedLink } from "@/components/BehaviorTrackedLink";
import { ExpandableStoryText } from "@/components/ExpandableStoryText";
import { SaveToCollectionButton } from "@/components/SaveToCollectionButton";
import { UserBehaviorSignal } from "@/components/UserBehaviorSignal";
import { getPublishedStoryBySlug } from "@/data/stories";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "./story-detail-mobile.css";

const text = bilingual({
  it: {
    titleSuffix: "Miti e leggende di Messina",
    types: { natural: "Leggenda naturale", devotional: "Tradizione devozionale", popularLegend: "Leggenda popolare", myth: "Mito", legend: "Leggenda", popularTradition: "Tradizione popolare" },
    image: "Immagine", source: "fonte", terms: "condizioni di utilizzo",
    seeOnMap: "Vedi sulla mappa BIMARIS", strait: "Messina e lo Stretto", story: "Il racconto", originalLanguage: null as string | null,
    documented: "Cosa è documentato", tradition: "La tradizione", interpretations: "Interpretazioni", unverifiable: "Cosa non è verificabile",
    deeper: "Approfondisci", details: "Dettagli del racconto", origin: "Origine della tradizione",
    inArea: "Nel territorio", places: "Luoghi collegati", howToGet: "Come arrivare →", noPlaces: "Il racconto è legato a un’area o a una tradizione diffusa.",
    map: "Mappa BIMARIS", back: "Torna alle storie", check: "Verifica", sources: "Fonti e riferimenti", showSources: "Mostra fonti ↓", openSource: "Consulta la fonte →",
  },
  en: {
    titleSuffix: "Myths and legends of Messina",
    types: { natural: "Nature legend", devotional: "Religious tradition", popularLegend: "Folk legend", myth: "Myth", legend: "Legend", popularTradition: "Folk tradition" },
    image: "Image", source: "source", terms: "terms of use",
    seeOnMap: "See on the BIMARIS map", strait: "Messina and the Strait", story: "The story", originalLanguage: "The story is written by the BIMARIS editorial team and is shown in Italian.",
    documented: "What is documented", tradition: "The tradition", interpretations: "Interpretations", unverifiable: "What cannot be verified",
    deeper: "Find out more", details: "About the story", origin: "Origin of the tradition",
    inArea: "On the ground", places: "Linked places", howToGet: "How to get there →", noPlaces: "The story is linked to a wider area or a widespread tradition.",
    map: "BIMARIS map", back: "Back to the stories", check: "Check", sources: "Sources and references", showSources: "Show sources ↓", openSource: "Open the source →",
  },
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

const storyTypeKeys: Record<string, keyof (typeof text)["it"]["types"]> = {
  "tradizione leggendaria legata a un fenomeno naturale": "natural",
  "racconto religioso/devozionale": "devotional",
  "racconto religioso / devozionale": "devotional",
  "leggenda popolare": "popularLegend",
  mito: "myth",
  leggenda: "legend",
  "tradizione popolare": "popularTradition",
};

function shortStoryType(value: string, types: (typeof text)["it"]["types"]) {
  const key = storyTypeKeys[value.trim().toLowerCase()];
  return key ? types[key] : value;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const story = await getPublishedStoryBySlug(slug);
  if (!story) return {};
  const image = story.imageUrl;
  return { title: `${story.title} | ${text[await getLang()].titleSuffix} | BIMARIS`, description: story.excerpt, openGraph: image ? { images: [image] } : undefined };
}

export default async function StoryDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await getPublishedStoryBySlug(slug);
  if (!story) notFound();
  const t = text[await getLang()];

  const normalizedBody = story.body.replace(/\\n/g, "\n");
  const paragraphs = normalizedBody.split(/\n\s*\n+/).map(paragraph => paragraph.trim()).filter(Boolean);
  const isLongStory = paragraphs.length > 5;
  const visibleParagraphs = isLongStory ? paragraphs.slice(0, 3) : paragraphs;
  const hiddenParagraphs = isLongStory ? paragraphs.slice(3) : [];
  const heroImage = story.imageUrl;
  const heroAlt = story.imageAlt ?? story.title;
  const heroCaption = story.images.find(image => image.imageUrl === heroImage)?.caption;
  const hasHeroCredit = Boolean(story.imageAuthor || story.imageLicense || story.imageSourceUrl || story.imageLicenseUrl);
  const heroObjectPosition = slug === "mata-e-grifone" ? "center top" : "center center";
  const heroObjectFit: "cover" | "contain" = slug === "dina-e-clarenza" ? "contain" : "cover";
  const heroContainClass = heroObjectFit === "contain" ? " story-detail-figure--contain" : "";
  const typeLabel = shortStoryType(story.storyType, t.types);
  const actionStyle = { width: "100%", height: 48, minHeight: 48, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 12px", textAlign: "center" as const, whiteSpace: "nowrap" as const, fontSize: 14 };
  const paragraphStyle = { fontSize: 15, lineHeight: 1.5, color: "#344448" };
  const contextItems = [
    [t.documented, story.editorial?.documentedText],
    [t.tradition, story.editorial?.traditionText],
    [t.interpretations, story.editorial?.interpretationsText],
    [t.unverifiable, story.editorial?.unverifiableText],
  ].filter((item): item is [string, string] => Boolean(item[1]));
  const hasContextDetails = contextItems.length > 0 || Boolean(story.editorial?.originText);

  return <>
    <UserBehaviorSignal contentType="story" contentId={story.slug} interestKey="miti-leggende" weight={0.5} />

    <section className="section story-detail-hero" style={{ paddingTop: 24, paddingBottom: 20 }}>
      <div className="story-detail-hero-grid" style={{ display: "grid", gridTemplateColumns: "minmax(280px,.72fr) minmax(0,1.38fr)", gap: 30, alignItems: "start" }}>
        <div className="story-detail-media-column">
          {heroImage && <figure className={`culture-hero-figure story-detail-figure${heroContainClass}`} style={{ margin: 0, overflow: "hidden" }}>
            <img src={heroImage} alt={heroAlt} decoding="async" style={{ width: "100%", height: 286, objectFit: heroObjectFit, objectPosition: heroObjectPosition, display: "block" }} />
            {(heroCaption || hasHeroCredit) && <figcaption className="photo-credit" data-testid="story-image-credit" style={{ margin: 0, padding: "8px 10px", fontSize: 12, lineHeight: 1.5, overflowWrap: "anywhere", whiteSpace: "normal" }}>
              {heroCaption && <>{heroCaption}{hasHeroCredit && " · "}</>}
              {story.imageAuthor && <>{t.image}: {story.imageAuthor}</>}
              {story.imageLicense && <>{story.imageAuthor && " · "}{story.imageLicense}</>}
              {story.imageSourceUrl && <> · <a href={story.imageSourceUrl} target="_blank" rel="noreferrer">{t.source}</a></>}
              {story.imageLicenseUrl && <> · <a href={story.imageLicenseUrl} target="_blank" rel="noreferrer">{t.terms}</a></>}
            </figcaption>}
          </figure>}
          <div className="story-detail-actions" style={{ display: "grid", gridTemplateColumns: story.places.length > 0 ? "repeat(2,minmax(0,1fr))" : "1fr", gap: 10, marginTop: 12 }}>
            {story.places.length > 0 && <BehaviorTrackedLink className="button" style={actionStyle} href={`/mappa?storia=${encodeURIComponent(story.slug)}`} analyticsEvent="map_open" analyticsData={{ source: "story", story_id: story.id }} behaviorEvent="map_open" contentType="story" contentId={story.slug} interestKey="miti-leggende" weight={1.5}>{t.seeOnMap}</BehaviorTrackedLink>}
            <SaveToCollectionButton itemType="story" itemId={story.slug} interestKey="miti-leggende" buttonClassName="button" buttonStyle={actionStyle} wrapperStyle={{ marginTop: 0, width: "100%", height: 48 }} />
          </div>
        </div>

        <article className="story-detail-article">
          <div className="kicker">{typeLabel} · {t.strait}</div>
          <h1 style={{ fontFamily: "Georgia,serif", fontSize: "clamp(34px,3.2vw,48px)", lineHeight: 1.02, margin: "7px 0 9px" }}>{story.title}</h1>
          <p style={{ fontSize: 16.5, lineHeight: 1.4, color: "#4d5962", margin: "0 0 12px" }}>{story.excerpt}</p>
          <div className="kicker" style={{ marginBottom: 6 }}>{t.story}</div>
          {t.originalLanguage && <p className="muted" style={{ fontSize: 13, margin: "0 0 8px" }}>{t.originalLanguage}</p>}
          {visibleParagraphs.map((paragraph, index) => {
            const isDinnammareHeading = slug === "leggende-madonna-dinnammare" && paragraph === "L’immagine arrivata dal mare";
            return isDinnammareHeading
              ? <h2 className="story-detail-internal-heading" key={index}>{paragraph}</h2>
              : <p key={index} style={{ ...paragraphStyle, margin: index === 0 ? 0 : "8px 0 0" }}>{paragraph}</p>;
          })}
          {hiddenParagraphs.length > 0 && <ExpandableStoryText paragraphs={hiddenParagraphs} />}
        </article>
      </div>
    </section>

    <section className="section sand story-detail-context" style={{ paddingTop: 20, paddingBottom: 20 }}>
      <div className="story-detail-context-grid" style={{ display: "grid", gridTemplateColumns: hasContextDetails ? "minmax(0,1.62fr) minmax(270px,.5fr)" : "minmax(270px,420px)", justifyContent: hasContextDetails ? undefined : "end", gap: 18, alignItems: "start" }}>
        {hasContextDetails && <div className="story-detail-context-main">
          <div style={{ marginBottom: 10 }}><div className="kicker">{t.deeper}</div><h2 style={{ fontFamily:"Georgia,serif", fontSize: 32, fontWeight:500, margin:"3px 0 0" }}>{t.details}</h2></div>
          {contextItems.length > 0 && <div className="cards story-detail-context-cards" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
            {contextItems.map(([label, text]) => <article className="card" key={label}><div className="card-body" style={{ padding: 12 }}><div className="eyebrow">{label}</div><p style={{ margin: "5px 0 0", fontSize: 13.5, lineHeight: 1.35 }}>{text}</p></div></article>)}
          </div>}
          {story.editorial?.originText && <div className="story-detail-origin" style={{ marginTop: 10, padding: "10px 12px", background: "rgba(255,255,255,.72)", borderRadius: 14 }}><div className="eyebrow">{t.origin}</div><p style={{ margin:"5px 0 0", fontSize:13.5, lineHeight:1.35 }}>{story.editorial.originText}</p>{story.editorial.periodLabel && <p className="muted" style={{ margin: "4px 0 0", fontSize: 12.5 }}>{story.editorial.periodLabel}</p>}</div>}
        </div>}

        <aside className="detail-panel story-detail-places" style={{ padding: 16 }}>
          <div className="kicker">{t.inArea}</div>
          <h3 style={{ margin:"5px 0 8px" }}>{t.places}</h3>
          {story.editorial?.geographicReference && <p className="muted" style={{ fontSize:13.5, marginTop:0 }}>{story.editorial.geographicReference}</p>}
          {story.places.length > 0 ? <ul className="list">{story.places.map(place => {
            const hasCoordinates = Number.isFinite(place.latitude) && Number.isFinite(place.longitude);
            const destination = hasCoordinates ? `${place.latitude},${place.longitude}` : place.googleMapsQuery;
            const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
            return <li key={`${place.position}-${place.googleMapsQuery}`} style={{ fontSize:13.5 }}><strong>{place.label ?? place.name}</strong>{place.address && <><br />{place.address}</>}{place.note && <><br /><span className="muted">{place.note}</span></>}<div style={{ marginTop: 5 }}><BehaviorTrackedLink className="text-link" href={directionsUrl} target="_blank" rel="noreferrer" external analyticsEvent="directions_click" analyticsData={{ content_type: "story", content_id: story.id }} behaviorEvent="directions_open" contentType="story" contentId={story.slug} interestKey="miti-leggende" weight={2}>{t.howToGet}</BehaviorTrackedLink></div></li>;
          })}</ul> : <p className="muted">{t.noPlaces}</p>}
          <div className="story-detail-place-actions" style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:10 }}>{story.places.length > 0 && <BehaviorTrackedLink className="button" href={`/mappa?storia=${encodeURIComponent(story.slug)}`} analyticsEvent="map_open" analyticsData={{ source: "story", story_id: story.id }} behaviorEvent="directions_open" contentType="story" contentId={story.slug} interestKey="miti-leggende" weight={1.5}>{t.map}</BehaviorTrackedLink>}<Link className="button ghost" href="/storie-miti-leggende">{t.back}</Link></div>
        </aside>
      </div>
    </section>

    {story.sources.length > 0 && <section className="section story-detail-sources" style={{ paddingTop: 14, paddingBottom: 16 }}>
      <details className="detail-panel" style={{ padding: "12px 16px" }}>
        <summary style={{ cursor:"pointer", listStyle:"none", display:"flex", justifyContent:"space-between", alignItems:"center", gap:20 }}><span><span className="kicker">{t.check}</span><strong style={{ display:"block", fontFamily:"Georgia,serif", fontSize:24, marginTop:2 }}>{t.sources}</strong></span><span className="text-link">{t.showSources}</span></summary>
        <ul className="list" style={{ columns: story.sources.length > 3 ? 2 : 1, columnGap: 36, marginTop:14 }}>{story.sources.map(source => <li key={`${source.sortOrder}-${source.label}`} style={{ breakInside: "avoid", fontSize:13.5 }}><strong>{source.label}</strong>{source.sourceType && <> · <span className="muted">{source.sourceType}</span></>}{source.note && <><br /><span className="muted">{source.note}</span></>}{source.url && <><br /><a className="text-link" href={source.url} target="_blank" rel="noreferrer">{t.openSource}</a></>}</li>)}</ul>
      </details>
    </section>}
  </>;
}
