import Link from "next/link";
import type { CultureStory } from "@/data/ti-racconto-messina";
import { bilingual, type Lang } from "@/lib/i18n";

const text = bilingual({
  it: {
    periods: {
      medioevo: "Messina medievale · XII–XIII secolo",
      cinquecento: "Messina rinascimentale · XVI secolo",
      "1908-rinascita": "Terremoto e ricostruzione · 1908–1943",
    } as Record<string, string>,
    enter: "Entra nel racconto",
  },
  en: {
    periods: {
      medioevo: "Medieval Messina · 12th–13th century",
      cinquecento: "Renaissance Messina · 16th century",
      "1908-rinascita": "Earthquake and rebuilding · 1908–1943",
    },
    enter: "Enter the story",
  },
});

export default function HistoricalStoryCard({ story, href, index, lang = "it" }: {
  story: Pick<CultureStory, "key" | "title" | "subtitle" | "theme">;
  href?: string;
  index?: number;
  lang?: Lang;
}) {
  const t = text[lang];
  const className = "storytelling-card public-discovery-card";
  const content = <>
    {index !== undefined && <div className="storytelling-number">{String(index + 1).padStart(2, "0")}</div>}
    <div className="kicker">{t.periods[story.key] ?? story.theme}</div>
    <h3>{story.title}</h3>
    <p className="storytelling-card-summary">{story.subtitle}</p>
    <span className="text-link" aria-hidden="true">{t.enter} →</span>
  </>;

  return href
    ? <Link className={className} href={href} aria-label={`${t.enter}: ${story.title}`}>{content}</Link>
    : <article className={className}>{content}</article>;
}
