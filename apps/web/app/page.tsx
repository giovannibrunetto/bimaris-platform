import Link from "next/link";
import SearchForm from "./cerca/SearchForm";
import { PrelaunchHome } from "@/components/PrelaunchHome";
import { isPrelaunchEnabled } from "@/lib/prelaunch-mode";
import "./home-journey-v2.css";
import "./home-dual-entry.css";

export const revalidate = 300;

// Home a doppio ingresso gerarchico (BP-HOME-UX-FINAL-01, DS-HOME-UX-EXECUTION-01, 7 dicembre 2026).
// 1. Ingresso primario: la ricerca «Cosa ti piacerebbe fare?».
// 2. Ingresso secondario: «Esplora Messina attraverso BIMARIS» con quattro percorsi.
// Seguono, in forma compatta, «Ti racconto la storia di Messina» e la Rete BIMARIS.
const explorePaths = [
  {
    href: "/cultura",
    title: "Cultura",
    text: "Monumenti, chiese e luoghi che raccontano la città.",
  },
  {
    href: "/storie-miti-leggende",
    title: "Miti e leggende",
    text: "Storie tramandate nei secoli, tra la città e lo Stretto.",
  },
  {
    href: "/borghi",
    title: "Borghi",
    text: "Paesi e frazioni della provincia, da scoprire con calma.",
  },
  {
    href: "/mappa",
    title: "Mappa",
    text: "Tutti i luoghi di BIMARIS, uno accanto all’altro.",
  },
] as const;

export default function Home() {
  if (isPrelaunchEnabled()) return <PrelaunchHome />;

  return (
    <>
      <section className="home-discovery" aria-labelledby="home-discovery-title">
        <div className="home-discovery-brand">
          <img src="/brand/bimaris-home-hero.jpg" alt="BIMARIS — Messina da Vivere" />
        </div>
        <div className="home-discovery-content">
          <div className="home-discovery-heading">
            <h1 id="home-discovery-title">Cosa ti piacerebbe fare?</h1>
            <p>Trova eventi, luoghi ed esperienze a Messina e provincia.</p>
          </div>
          <SearchForm placeholder="Es. concerto nel fine settimana" buttonLabel="Cerca" />
        </div>
      </section>

      <section className="home-explore" aria-labelledby="home-explore-title">
        <div className="home-explore-inner">
          <header className="home-explore-heading">
            <h2 id="home-explore-title">Esplora Messina attraverso BIMARIS</h2>
            <p>Riscopri la storia, i luoghi e le tradizioni del territorio.</p>
          </header>
          <ul className="home-explore-grid">
            {explorePaths.map((path) => (
              <li key={path.href}>
                <Link className="home-explore-card" href={path.href}>
                  <h3>{path.title}</h3>
                  <p>{path.text}</p>
                  <span className="home-explore-action" aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>

          <Link className="home-story-band" href="/ti-racconto-la-storia-di-messina">
            <span className="home-story-band-label">Un percorso guidato</span>
            <span className="home-story-band-title">Ti racconto la storia di Messina</span>
            <span className="home-story-band-action">Inizia <b aria-hidden="true">→</b></span>
          </Link>
        </div>
      </section>

      <section className="section home-audience home-operators" aria-labelledby="home-network-title">
        <div className="home-operator-inner">
          <div>
            <div className="kicker">Rete BIMARIS</div>
            <h2 id="home-network-title">Porta la tua attività dentro BIMARIS.</h2>
          </div>
          <div className="home-operator-copy">
            <p>Entra nella rete di operatori, produttori e realtà locali che condividono qualità, autenticità e identità del territorio.</p>
            <div className="home-operator-actions">
              <Link className="button" href="/operatori/candidatura">Candida la tua attività</Link>
              <Link className="home-operator-more" href="/rete-bimaris">Scopri la Rete</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
