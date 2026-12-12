"use client";

import Link from "next/link";
import type { Experience } from "@/lib/types";
import { track } from "@/lib/analytics";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";
import { experienceCategoryLabel, isExperienceCategory } from "@/lib/experience-categories";

const text = bilingual({
  it: { from: "Da", bookable: "Prenotabile", discover: "Scopri", cta: "Scopri l'esperienza →" },
  en: { from: "From", bookable: "Bookable", discover: "Discover", cta: "See the experience →" },
});

export function ExperienceCard({ experience, href, availabilityNote }: { experience: Experience; href?: string; availabilityNote?: string }) {
  const lang = useLang();
  const t = text[lang];
  const categoryName = lang === "en" && isExperienceCategory(experience.category) ? experienceCategoryLabel(experience.category, "en") : experience.categoryName;
  return (
    <article className="card culture-card card-hit-area">
      {experience.imageUrl ? (
        <div className="culture-card-media">
          <img src={experience.imageUrl} alt={experience.imageAlt ?? experience.name} loading="lazy" decoding="async" />
          <span>{categoryName}</span>
        </div>
      ) : (
        <div className={`card-media media-${experience.category}`}>
          <span>{categoryName}</span>
        </div>
      )}
      <div className="card-body">
        <div className="eyebrow">{experience.location}</div>
        <h3>{experience.name}</h3>
        <p>{experience.excerpt}</p>
        <div className="meta-row">
          {experience.duration && <span>{experience.duration}</span>}
          {experience.priceFrom != null && <span>{t.from} € {experience.priceFrom}</span>}
          {experience.bookable && <span>{t.bookable}</span>}
        </div>
        {availabilityNote && <p>{availabilityNote}</p>}
        <Link
          className="text-link card-primary-link"
          aria-label={`${t.discover} ${experience.name}`}
          href={href ?? `/esperienze/${experience.slug}`}
          onClick={() => track("experience_view", { experience_id: experience.id, source: "card" })}
        >
          {t.cta}
        </Link>
      </div>
    </article>
  );
}
