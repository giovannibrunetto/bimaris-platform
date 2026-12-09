import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import ManualEventsForm from "./ManualEventsForm";
import "../admin-events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function NewManualEventsPage() {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  return <div className="admin-events">
    <header className="admin-events__hero"><div className="admin-events__container">
      <span className="admin-events__eyebrow">Amministrazione · Appuntamenti</span>
      <h1>Inserisci appuntamenti</h1>
      <p>Aggiungi tu un appuntamento che il MAI non ha trovato, oppure caricane molti insieme da un file. Ogni appuntamento passa dalla coda «Da esaminare»: nulla diventa pubblico finché non lo approvi e pubblichi.</p>
      <nav className="admin-events__links" aria-label="Navigazione appuntamenti">
        <Link href="/admin/eventi#pending-events">← Appuntamenti da esaminare</Link>
        <Link href="/admin/fonti-mai">Fonti MAI</Link>
      </nav>
    </div></header>
    <section className="admin-events__body"><div className="admin-events__container admin-events__container--detail">
      <ManualEventsForm/>
    </div></section>
  </div>;
}
