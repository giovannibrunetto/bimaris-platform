import "server-only";
import nodemailer from "nodemailer";

// Outgoing mail for BIMARIS notifications.
// 1) BIMARIS mailbox on Aruba (SMTP), when BIMARIS_SMTP_USER and BIMARIS_SMTP_PASSWORD are set.
// 2) Otherwise Resend, when RESEND_API_KEY is set (legacy Production setup).
// 3) Otherwise nothing is sent and the caller gets reason "not-configured".
// Preview builds send only when BIMARIS_MAIL_ON_PREVIEW=1, so test sites stay silent by default.

export type MailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  bcc?: string;
  // Optional dedicated mailbox (e.g. for experience requests); falls back to the default sender when not fully configured.
  sender?: { user?: string; pass?: string };
};
export type MailResult = { sent: true; via: "smtp" | "resend" } | { sent: false; reason: "not-configured" | "provider-error" };

const SMTP_HOST = process.env.BIMARIS_SMTP_HOST || "smtps.aruba.it";
const SMTP_PORT = Number(process.env.BIMARIS_SMTP_PORT || 465);
const SENDER_NAME = process.env.BIMARIS_EMAIL_SENDER_NAME || "BIMARIS";

function previewBlocked() {
  return process.env.VERCEL_ENV === "preview" && process.env.BIMARIS_MAIL_ON_PREVIEW !== "1";
}

async function sendViaSmtp(input: MailInput, user: string, pass: string): Promise<MailResult> {
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  try {
    const result = await transport.sendMail({
      from: { name: SENDER_NAME, address: user },
      to: input.to,
      bcc: input.bcc,
      replyTo: input.replyTo,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    const accepted = (result.accepted as (string | { address: string })[]).map(a => (typeof a === "string" ? a : a.address).toLowerCase());
    if (!accepted.includes(input.to.toLowerCase())) throw new Error("SMTP recipient not accepted");
    return { sent: true, via: "smtp" };
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    console.warn("BIMARIS mail SMTP failure", typeof code === "string" && /^[A-Z0-9_]{1,30}$/.test(code) ? code : "UNKNOWN");
    return { sent: false, reason: "provider-error" };
  } finally {
    transport.close();
  }
}

async function sendViaResend(input: MailInput, apiKey: string): Promise<MailResult> {
  const from = process.env.BIMARIS_EMAIL_FROM || "BIMARIS <no-reply@auth.bimarisnet.it>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html, text: input.text, ...(input.replyTo ? { reply_to: input.replyTo } : {}), ...(input.bcc ? { bcc: [input.bcc] } : {}) }),
  }).catch(error => {
    console.error("BIMARIS mail Resend request failed", error);
    return null;
  });
  if (!response) return { sent: false, reason: "provider-error" };
  if (!response.ok) {
    const detail = await response.text();
    console.error("BIMARIS mail Resend failed", response.status, detail.slice(0, 500));
    return { sent: false, reason: "provider-error" };
  }
  return { sent: true, via: "resend" };
}

export async function sendBimarisMail(input: MailInput): Promise<MailResult> {
  if (previewBlocked()) {
    console.info("BIMARIS mail skipped on preview (BIMARIS_MAIL_ON_PREVIEW not set)");
    return { sent: false, reason: "not-configured" };
  }
  if (input.sender?.user && input.sender.pass) return sendViaSmtp(input, input.sender.user, input.sender.pass);
  const user = process.env.BIMARIS_SMTP_USER;
  // The candidature mailbox password is already stored on Vercel: reuse it when the sender is that mailbox.
  const pass = process.env.BIMARIS_SMTP_PASSWORD || (user === "candidature@bimarisnet.it" ? process.env.BIMARIS_CANDIDATURE_SMTP_PASSWORD : undefined);
  if (user && pass) return sendViaSmtp(input, user, pass);
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) return sendViaResend(input, apiKey);
  console.warn("BIMARIS mail skipped: no SMTP or Resend configured");
  return { sent: false, reason: "not-configured" };
}
