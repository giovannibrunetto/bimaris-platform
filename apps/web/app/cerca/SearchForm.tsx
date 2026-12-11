import type { ReactNode } from "react";
import "./search-form.css";

type SearchFormProps = {
  query?: string;
  placeholder?: string;
  buttonLabel?: ReactNode;
  label?: string;
};

export default function SearchForm({
  query = "",
  placeholder = "Es. passeggiata sul mare",
  buttonLabel,
  label = "Cerca luoghi, eventi ed esperienze",
}: SearchFormProps) {
  return (
    <form action="/cerca" method="get" className="territory-search-form" role="search">
      <label className="sr-only" htmlFor="territory-query">{label}</label>
      <input id="territory-query" name="q" type="search" defaultValue={query} required maxLength={180}
        placeholder={placeholder} />
      <button type="submit">
        {buttonLabel ?? <>Scopri Messina <span aria-hidden="true">→</span></>}
      </button>
    </form>
  );
}
