"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Experience } from "@/lib/types";
import { ExperienceCard } from "@/components/ExperienceCard";
import { track } from "@/lib/analytics";
import { experienceCategories, isExperienceCategory } from "@/lib/experience-categories";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";

const text = bilingual({
  it: {
    filterLabel: "Filtra le esperienze", category: "Categoria", allCategories: "Tutte le categorie", area: "Zona", allAreas: "Tutte le zone",
    count: (n: number) => `${n} ${n === 1 ? "esperienza disponibile" : "esperienze disponibili"}`,
    noResults: "Nessun risultato", noMatch: "Nessuna esperienza corrisponde ai filtri selezionati.", change: "Modifica la categoria o la zona per vedere le altre proposte disponibili.",
    ionian: "Area Ionica", tyrrhenian: "Area Tirrenica",
  },
  en: {
    filterLabel: "Filter experiences", category: "Category", allCategories: "All categories", area: "Area", allAreas: "All areas",
    count: (n: number) => `${n} ${n === 1 ? "experience available" : "experiences available"}`,
    noResults: "No results", noMatch: "No experience matches the filters you chose.", change: "Change the category or the area to see the other experiences.",
    ionian: "Ionian coast", tyrrhenian: "Tyrrhenian coast",
  },
});

export function ExperienceExplorer({ experiences, initialCategory = "all" }: { experiences: Experience[]; initialCategory?: string }) {
  const searchParams = useSearchParams();
  const lang = useLang();
  const t = text[lang];
  const [category, setCategory] = useState(initialCategory);
  const [territory, setTerritory] = useState("all");
  const categoryFromUrl = searchParams.get("categoria") ?? "all";

  useEffect(() => {
    setCategory(isExperienceCategory(categoryFromUrl) ? categoryFromUrl : "all");
  }, [categoryFromUrl]);

  const territories = useMemo(() => {
    const values = new Map([
      ["messina-stretto", "Messina"],
      ["area-ionica", t.ionian],
      ["area-tirrenica", t.tyrrhenian],
    ]);
    experiences.forEach(item => {
      if (item.territory !== "milazzo-tirrenica" && !values.has(item.territory)) {
        values.set(item.territory, item.location);
      }
    });
    return Array.from(values.entries());
  }, [experiences, t]);

  const filtered = experiences.filter(item =>
    (category === "all" || item.category === category) &&
    (territory === "all" || item.territory === territory
      || (territory === "area-tirrenica" && item.territory === "milazzo-tirrenica")),
  );

  function chooseCategory(value: string) {
    setCategory(value);
    track("filter_used", { section: "experiences", filter: "category", value });
  }

  function chooseTerritory(value: string) {
    setTerritory(value);
    track("filter_used", { section: "experiences", filter: "territory", value });
  }

  return (
    <>
      <div className="detail-panel experience-filters" aria-label={t.filterLabel}>
        <div className="experience-filter-grid">
          <label className="experience-filter-field">
            <span>{t.category}</span>
            <select value={category} onChange={event => chooseCategory(event.target.value)}>
              <option value="all">{t.allCategories}</option>
              {experienceCategories.map(({ slug, title, titleEn }) => <option key={slug} value={slug}>{lang === "en" ? titleEn : title}</option>)}
            </select>
          </label>
          <label className="experience-filter-field">
            <span>{t.area}</span>
            <select value={territory} onChange={event => chooseTerritory(event.target.value)}>
              <option value="all">{t.allAreas}</option>
              {territories.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          </label>
        </div>
        <p className="muted experience-filter-count" aria-live="polite">
          {t.count(filtered.length)}
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className="cards experience-results">{filtered.map(experience => <ExperienceCard key={experience.id} experience={experience} />)}</div>
      ) : (
        <div className="detail-panel experience-empty" role="status">
          <div className="kicker">{t.noResults}</div>
          <h3>{t.noMatch}</h3>
          <p className="muted">{t.change}</p>
        </div>
      )}

      <style jsx>{`
        .experience-filters { margin-bottom: 28px; }
        .experience-filter-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
        .experience-filter-field { display: grid; gap: 8px; font-weight: 700; }
        .experience-filter-field span { font-size: 14px; }
        .experience-filter-field select { width: 100%; min-height: 48px; padding: 10px 12px; border-radius: 10px; }
        .experience-filter-field select:focus-visible { outline: 3px solid var(--color-accent, #CAA86A); outline-offset: 2px; }
        .experience-filter-count { margin: 14px 0 0; }
        .experience-empty h3 { margin-bottom: 8px; }
        .experience-empty p { margin-bottom: 0; }
        @media (max-width: 700px) {
          .experience-filter-grid { grid-template-columns: 1fr; gap: 14px; }
          .experience-filters { margin-bottom: 20px; }
        }
      `}</style>
    </>
  );
}
