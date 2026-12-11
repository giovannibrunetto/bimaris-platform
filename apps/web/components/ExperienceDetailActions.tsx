"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import type { AnalyticsEventName, Experience } from "@/lib/types";

function externalUrl(value?: string) {
  if (!value) return undefined;
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function whatsappUrl(value?: string, message?: string) {
  if (!value) return undefined;
  const digits = value.replace(/\D/g, "");
  if (!digits) return undefined;
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

function phoneUrl(value?: string) {
  if (!value) return undefined;
  const cleaned = value.replace(/[^\d+]/g, "");
  return cleaned.replace(/\D/g, "").length >= 6 ? `tel:${cleaned}` : undefined;
}

function emailUrl(value?: string, subject?: string, body?: string) {
  const address = value?.trim();
  if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return undefined;
  const query = new URLSearchParams();
  if (subject) query.set("subject", subject);
  if (body) query.set("body", body);
  const params = query.toString().replace(/\+/g, "%20");
  return `mailto:${address}${params ? `?${params}` : ""}`;
}

function interestForCategory(category: string) {
  if (category === "degustazioni") return "sapori";
  if (category === "mare") return "mare";
  if (category === "avventura") return "avventura";
  if (category === "trekking-natura") return "natura-trekking";
  return "esperienze";
}

async function recordIntent(experience: Experience, eventType: string, weight: number, actionType: string) {
  const supabase = createBrowserSupabaseClient();
  if (!supabase) return;
  const auth = await supabase.auth.getUser();
  if (!auth.data.user) return;
  const { error } = await supabase.rpc("record_user_behavior", {
    p_event_type: eventType,
    p_content_type: "experience",
    p_content_id: experience.slug,
    p_interest_key: interestForCategory(experience.category),
    p_weight: weight,
    p_operator_id: experience.operatorSlug ?? experience.operatorName ?? null,
    p_operator_name: experience.operatorName ?? null,
    p_source_type: "experience",
    p_source_id: experience.slug,
    p_action_type: actionType,
  });
  if (error) console.warn("BIMARIS behavior signal failed", { eventType, actionType, code: error.code });
}

export function ExperienceDetailActions({ experience }: { experience: Experience }) {
  useEffect(() => {
    track("experience_view", {
      experience_id: experience.id,
      experience_name: experience.name,
      territory: experience.territory,
      category: experience.category,
      source: "detail",
      operator_id: experience.operatorSlug ?? experience.operatorName ?? null,
      operator_name: experience.operatorName ?? null,
      source_type: "experience",
      source_id: experience.slug,
      action_type: "view",
    });
  }, [experience]);

  const booking = externalUrl(experience.bookingUrl);
  const whatsappMessage = `Buongiorno, vi contatto tramite BIMARIS. Sono interessato all'esperienza “${experience.name}” e vorrei ricevere maggiori informazioni.`;
  const whatsapp = whatsappUrl(experience.operatorWhatsapp, whatsappMessage);
  const phone = phoneUrl(experience.operatorPhone);
  const email = emailUrl(experience.operatorEmail, `Richiesta informazioni: ${experience.name}`, whatsappMessage);
  const website = externalUrl(experience.operatorWebsite);
  const instagram = externalUrl(experience.operatorInstagram);
  const directions = experience.googleMapsQuery ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(experience.googleMapsQuery)}` : undefined;

  const signal = (analyticsEvent: AnalyticsEventName, behaviorEvent: string, weight: number, actionType: string) => {
    track(analyticsEvent, {
      experience_id: experience.id,
      experience_name: experience.name,
      operator_id: experience.operatorSlug ?? experience.operatorName ?? null,
      operator_name: experience.operatorName ?? null,
      source_type: "experience",
      source_id: experience.slug,
      action_type: actionType,
    });
    void recordIntent(experience, behaviorEvent, weight, actionType);
  };

  return (
    <div className="actions" style={{ marginTop: 22 }}>
      {experience.bookable && booking && <a className="button" href={booking} target="_blank" rel="noreferrer" data-analytics-tracked onClick={() => signal("booking_click", "booking_intent", 4, "booking")}>Prenota</a>}
      {whatsapp && <a className="button" href={whatsapp} target="_blank" rel="noreferrer" data-analytics-tracked onClick={() => signal("whatsapp_click", "contact_intent", 3, "whatsapp")}>WhatsApp</a>}
      {phone && <a className="button" href={phone} data-analytics-tracked onClick={() => signal("phone_click", "contact_intent", 3, "phone")}>Chiama</a>}
      {email && <a className="button ghost" href={email} data-analytics-tracked onClick={() => signal("phone_click", "contact_intent", 3, "email")}>Email</a>}
      {directions && <a className="button ghost" href={directions} target="_blank" rel="noreferrer" data-analytics-tracked onClick={() => signal("directions_click", "directions_open", 2, "directions")}>Indicazioni</a>}
      {website && <a className="button ghost" href={website} target="_blank" rel="noreferrer" data-analytics-tracked onClick={() => signal("website_click", "operator_site_open", 2, "website")}>Sito operatore</a>}
      {instagram && <a className="button ghost" href={instagram} target="_blank" rel="noreferrer" data-analytics-tracked onClick={() => signal("instagram_click", "operator_social_open", 1.5, "instagram")}>Instagram</a>}
    </div>
  );
}
