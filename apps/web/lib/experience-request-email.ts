import "server-only";
import { sendBimarisMail, type MailResult } from "@/lib/bimaris-mail";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || process.env.PUBLIC_SITE_URL || "https://www.bimarisnet.it";
// Dedicated mailbox for experience requests (chosen: info@bimarisnet.it). Without its password the default BIMARIS sender is used.
const REQUESTS_USER = process.env.BIMARIS_REQUESTS_SMTP_USER || "info@bimarisnet.it";
const REQUESTS_PASS = process.env.BIMARIS_REQUESTS_SMTP_PASSWORD;

export type ExperienceRequestMail = {
  to: string;
  operatorName: string;
  experienceName: string;
  experienceSlug: string;
  operatorSlug: string;
  visitorName: string;
  visitorEmail: string;
  visitorPhone: string | null;
  preferredDate: string | null;
  partySize: number | null;
  message: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] ?? ch));
}

function italianDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function buildExperienceRequestMail(input: ExperienceRequestMail) {
  const rows: [string, string][] = [
    ["Nome", input.visitorName],
    ["Email", input.visitorEmail],
    ...(input.visitorPhone ? [["Telefono", input.visitorPhone] as [string, string]] : []),
    ...(input.preferredDate ? [["Data desiderata", italianDate(input.preferredDate)] as [string, string]] : []),
    ...(input.partySize ? [["Persone", String(input.partySize)] as [string, string]] : []),
  ];
  const area = `${SITE_URL}/area-operatore?operatore=${encodeURIComponent(input.operatorSlug)}&tab=richieste`;
  const page = `${SITE_URL}/esperienze/${encodeURIComponent(input.experienceSlug)}`;
  const subject = `BIMARIS · Nuova richiesta per «${input.experienceName}»`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#1f2a33">
<h1 style="font-size:22px">Nuova richiesta da BIMARIS</h1>
<p>Ciao ${escapeHtml(input.operatorName)}, una persona vorrebbe informazioni sull'esperienza <a href="${page}">${escapeHtml(input.experienceName)}</a>.</p>
<table style="border-collapse:collapse;margin:16px 0">${rows.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#5b6770">${k}</td><td style="padding:4px 0"><strong>${escapeHtml(v)}</strong></td></tr>`).join("")}</table>
<p style="white-space:pre-wrap;background:#f5f1e8;padding:14px;border-radius:8px">${escapeHtml(input.message)}</p>
<p><strong>Per rispondere basta premere «Rispondi»</strong>: la risposta arriva direttamente a ${escapeHtml(input.visitorName)}.</p>
<p><a href="${area}">Vedi tutte le richieste nella tua Area Operatore</a></p>
<p style="font-size:12px;color:#5b6770">Hai ricevuto questa email perché la tua attività è pubblicata su BIMARIS. Usa questi dati solo per rispondere a questa richiesta.</p>
</div>`;
  const text = [
    `Nuova richiesta da BIMARIS per «${input.experienceName}».`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    input.message,
    "",
    `Per rispondere premi «Rispondi»: la risposta arriva direttamente a ${input.visitorName}.`,
    `Tutte le richieste: ${area}`,
  ].join("\n");
  return { subject, html, text };
}

export async function sendExperienceRequestMail(input: ExperienceRequestMail): Promise<MailResult> {
  const { subject, html, text } = buildExperienceRequestMail(input);
  return sendBimarisMail({
    to: input.to,
    subject,
    html,
    text,
    replyTo: input.visitorEmail,
    sender: { user: REQUESTS_USER, pass: REQUESTS_PASS },
  });
}

export type ExperienceRequestConfirmation = {
  to: string;
  visitorName: string;
  operatorName: string;
  experienceName: string;
  experienceSlug: string;
  preferredDate: string | null;
  partySize: number | null;
};

// Short receipt for the person who sent the form. It deliberately does not repeat the free-text message,
// so the public form cannot be used to send arbitrary text to arbitrary addresses through BIMARIS.
export function buildExperienceRequestConfirmation(input: ExperienceRequestConfirmation) {
  const page = `${SITE_URL}/esperienze/${encodeURIComponent(input.experienceSlug)}`;
  const details = [
    input.preferredDate ? `data desiderata ${italianDate(input.preferredDate)}` : null,
    input.partySize ? `${input.partySize} ${input.partySize === 1 ? "persona" : "persone"}` : null,
  ].filter(Boolean).join(", ");
  const subject = `BIMARIS · Abbiamo inoltrato la tua richiesta a ${input.operatorName}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#1f2a33">
<h1 style="font-size:22px">Richiesta inoltrata</h1>
<p>Ciao ${escapeHtml(input.visitorName)}, abbiamo inoltrato la tua richiesta per <a href="${page}">${escapeHtml(input.experienceName)}</a> a <strong>${escapeHtml(input.operatorName)}</strong>${details ? ` (${escapeHtml(details)})` : ""}.</p>
<p>L'operatore ti risponderà direttamente a questo indirizzo email.</p>
<p style="font-size:12px;color:#5b6770">Se non hai inviato tu questa richiesta, ignora questa email: non riceverai altri messaggi da BIMARIS.</p>
</div>`;
  const text = [
    `Ciao ${input.visitorName},`,
    `abbiamo inoltrato la tua richiesta per «${input.experienceName}» a ${input.operatorName}${details ? ` (${details})` : ""}.`,
    "L'operatore ti risponderà direttamente a questo indirizzo email.",
    page,
    "",
    "Se non hai inviato tu questa richiesta, ignora questa email.",
  ].join("\n");
  return { subject, html, text };
}

export async function sendExperienceRequestConfirmation(input: ExperienceRequestConfirmation): Promise<MailResult> {
  const { subject, html, text } = buildExperienceRequestConfirmation(input);
  return sendBimarisMail({ to: input.to, subject, html, text, sender: { user: REQUESTS_USER, pass: REQUESTS_PASS } });
}
