import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedVillages } from "@/data/villages";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    metaTitle: "Borghi di Messina | BIMARIS",
    metaDescription: "Scopri i borghi del territorio messinese attraverso schede dedicate alla loro storia, identità, paesaggio e patrimonio.",
    title: "Borghi",
    lead: "Storia, paesaggio, tradizioni e patrimonio dei borghi che raccontano le diverse identità del territorio messinese.",
    sectionTitle: "Scopri i luoghi e le loro storie.",
    sectionLead: "Ogni borgo ha una scheda dedicata per conoscere la sua identità, la sua storia e i luoghi più significativi da vedere.",
    photo: "Foto", imageSource: "Fonte immagine:", area: "Territorio messinese",
    discoverAria: (name: string) => `Scopri il borgo di ${name}`, discover: "Scopri il borgo →",
  },
  en: {
    metaTitle: "Villages around Messina | BIMARIS",
    metaDescription: "Discover the villages of the Messina area, with pages on their history, identity, landscape and heritage.",
    title: "Villages",
    lead: "History, landscape, traditions and heritage of the villages that show the many identities of the Messina area.",
    sectionTitle: "Discover the places and their stories.",
    sectionLead: "Each village has its own page about its identity, its history and the most important places to see. The descriptions are in Italian.",
    photo: "Photo", imageSource: "Image source:", area: "Messina area",
    discoverAria: (name: string) => `Discover the village of ${name}`, discover: "Discover the village →",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function VillagesPage() {
  const t = text[await getLang()];
  const villages = await getPublishedVillages();

  return (
    <>
      <section
        className="page-hero discovery-page-hero ux-brand-05-hero ux-brand-05-hero--standard ux-brand-05-borghi-hero"
      >
        <h1 style={{ color: "#ffffff" }}>{t.title}</h1>
        <p style={{ color: "#e2e8ed" }}>{t.lead}</p>
      </section>

      <section className="section sand discovery-page-first ux-brand-05-borghi-first">
        <div className="section-head">
          <div><h2>{t.sectionTitle}</h2></div>
          <p>{t.sectionLead}</p>
        </div>

        {villages.length > 0 ? (
          <div className="cards village-cards">
            {villages.map((village, index) => (
              <article className="card village-card public-discovery-card" key={village.id}>
                {village.imageUrl && (
                  <div className="village-card-media">
                    <img src={village.imageUrl} alt={village.imageAlt ?? village.name} loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : undefined} decoding="async" />
                    {village.imageAuthor && <div className="photo-credit">{t.photo}: {village.imageAuthor}{village.imageLicense && ` · ${village.imageLicense}`}</div>}
                    {village.slug === "san-marco-d-alunzio" && !village.imageAuthor && (
                      <div style={{ fontSize: "0.72rem", lineHeight: 1.35, padding: "0.35rem 0.55rem", color: "#5f6368" }}>
                        {t.imageSource} <a href="https://www.comune.sanmarcodalunzio.me.it/" target="_blank" rel="noreferrer">Comune di San Marco d’Alunzio</a>
                      </div>
                    )}
                  </div>
                )}
                <div className="card-body">
                  <div className="kicker">{village.territory?.name ?? t.area}</div>
                  <h3>{village.name}</h3>
                  <p>{village.excerpt}</p>
                  <Link className="text-link village-card-primary-link" href={`/borghi/${village.slug}`} aria-label={t.discoverAria(village.name)}>{t.discover}</Link>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}
