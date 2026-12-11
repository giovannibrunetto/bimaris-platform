"use client";

import { useMemo, useState } from "react";
import { track } from "@/lib/analytics";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import type { VillagePoint } from "@/data/villages";
import { bilingual, type Lang } from "@/lib/i18n";

const text = bilingual({
  it: {
    stop: (n: number) => `Tappa ${n} del tuo itinerario`, select: "Seleziona questa tappa", toSee: (v: string) => `Cosa vedere a ${v}`,
    lead: "Seleziona i luoghi che vuoi visitare. BIMARIS manterrà l'ordine con cui li scegli e creerà il percorso tra le sole tappe selezionate.",
    nearby: "Nei dintorni di Montalbano",
    nearbyLead: "Argimusco e Bosco di Malabotta sono tappe naturalistiche fuori dal centro storico. Se ne selezioni almeno una, BIMARIS imposterà automaticamente il percorso in auto.",
    myRoute: (v: string) => `Il mio itinerario a ${v}`, count: (n: number) => `${n} ${n === 1 ? "tappa selezionata" : "tappe selezionate"}`,
    clear: "Svuota", walking: "A piedi", driving: "In auto", directions: "Indicazioni per le tappe selezionate",
    carNote: "Percorso in auto attivato perché hai incluso una tappa naturalistica fuori dal borgo.",
    limit: "Puoi scegliere fino a 10 tappe. L'itinerario segue l'ordine di selezione.",
  },
  en: {
    stop: (n: number) => `Stop ${n} of your route`, select: "Select this stop", toSee: (v: string) => `What to see in ${v}`,
    lead: "Choose the places you want to visit. BIMARIS keeps the order in which you pick them and builds a route between the selected stops only.",
    nearby: "Around Montalbano",
    nearbyLead: "Argimusco and the Malabotta Wood are nature stops outside the old town. If you select at least one, BIMARIS will switch the route to driving.",
    myRoute: (v: string) => `My route in ${v}`, count: (n: number) => `${n} ${n === 1 ? "stop selected" : "stops selected"}`,
    clear: "Clear", walking: "On foot", driving: "By car", directions: "Directions for the selected stops",
    carNote: "Driving route turned on because you included a nature stop outside the village.",
    limit: "You can choose up to 10 stops. The route follows the order you picked them in.",
  },
});

type Props = { villageName: string; points: VillagePoint[]; lang?: Lang };
type Mode = "walking" | "driving";

function pointLocation(point: VillagePoint) {
  if (typeof point.latitude === "number" && typeof point.longitude === "number") return `${point.latitude},${point.longitude}`;
  return point.googleMapsQuery;
}

function routeUrl(points: VillagePoint[], mode: Mode) {
  if (!points.length) return "";
  const locations = points.map(pointLocation);
  const params = new URLSearchParams({ api: "1", destination: locations[locations.length - 1], travelmode: mode });
  if (locations.length > 1) params.set("origin", locations[0]);
  if (locations.length > 2) params.set("waypoints", locations.slice(1, -1).join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function isMontalbanoNaturePoint(villageName: string, point: VillagePoint) {
  if (villageName !== "Montalbano Elicona") return false;
  return point.name === "Area dell’Argimusco" || point.name === "Bosco di Malabotta";
}

export default function VillageRouteBuilder({ villageName, points, lang = "it" }: Props) {
  const t = text[lang];
  const [selected, setSelected] = useState<number[]>([]);
  const [mode, setMode] = useState<Mode>("walking");
  const selectedPoints = useMemo(() => selected.map(index => points[index]).filter(Boolean), [points, selected]);
  const hasNatureStops = selectedPoints.some(point => isMontalbanoNaturePoint(villageName, point));
  const effectiveMode: Mode = hasNatureStops ? "driving" : mode;
  const url = routeUrl(selectedPoints, effectiveMode);
  const centrePoints = points.map((point, index) => ({ point, index })).filter(({ point }) => !isMontalbanoNaturePoint(villageName, point));
  const naturePoints = points.map((point, index) => ({ point, index })).filter(({ point }) => isMontalbanoNaturePoint(villageName, point));

  const toggle = (index: number) => setSelected(current => current.includes(index) ? current.filter(value => value !== index) : current.length < 10 ? [...current, index] : current);

  const recordRouteIntent = () => {
    track("village_custom_route_open_google", { village: villageName, stops: selectedPoints.length, travel_mode: effectiveMode });
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    void (async () => {
      const auth = await supabase.auth.getUser();
      if (!auth.data.user) return;
      await supabase.rpc("record_user_behavior", { p_event_type: "route_start", p_content_type: "village", p_content_id: villageName, p_interest_key: "borghi", p_weight: 3 });
    })();
  };

  const renderPoint = (point: VillagePoint, index: number) => {
    const order = selected.indexOf(index); const active = order >= 0;
    return <button type="button" key={point.id} onClick={() => toggle(index)} aria-pressed={active} style={{ display: "grid", gridTemplateColumns: "42px 1fr auto", gap: 14, alignItems: "center", width: "100%", textAlign: "left", padding: "14px 16px", border: active ? "1px solid #caa86a" : "1px solid #dfe4e8", borderRadius: 14, background: active ? "#f7f0e4" : "#fff", color: "#101820", cursor: "pointer" }}><span style={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", background: active ? "#caa86a" : "#061624", color: active ? "#101820" : "#caa86a", fontWeight: 700 }}>{active ? order + 1 : index + 1}</span><span style={{ display: "grid", gap: 3 }}><strong>{point.name}</strong><small style={{ color: "#6e7680" }}>{active ? t.stop(order + 1) : t.select}</small></span><span aria-hidden="true" style={{ color: active ? "#101820" : "#8d6b34", fontSize: 20 }}>{active ? "✓" : "+"}</span></button>;
  };

  return <><h3>{t.toSee(villageName)}</h3><p style={{ color: "#6e7680", lineHeight: 1.6 }}>{t.lead}</p><div style={{ display: "grid", gap: 10, marginTop: 16 }}>{centrePoints.map(({ point, index }) => renderPoint(point, index))}</div>{naturePoints.length > 0 && <section style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid #e2e6e9" }}><strong style={{ display: "block", fontFamily: "Georgia, serif", fontSize: 20 }}>{t.nearby}</strong><p style={{ color: "#6e7680", lineHeight: 1.55, marginTop: 6 }}>{t.nearbyLead}</p><div style={{ display: "grid", gap: 10, marginTop: 14 }}>{naturePoints.map(({ point, index }) => renderPoint(point, index))}</div></section>}{selectedPoints.length > 0 && <div style={{ marginTop: 18, padding: 18, borderRadius: 16, background: "#061624", color: "#fff" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}><div><strong style={{ fontFamily: "Georgia, serif", fontSize: 20 }}>{t.myRoute(villageName)}</strong><div style={{ marginTop: 4, color: "#c4cdd3", fontSize: 13 }}>{t.count(selectedPoints.length)}</div></div><button type="button" onClick={() => setSelected([])} style={{ border: 0, background: "transparent", color: "#d6c29b", fontWeight: 700, cursor: "pointer" }}>{t.clear}</button></div><div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>{!hasNatureStops && <button type="button" onClick={() => setMode("walking")} aria-pressed={mode === "walking"} style={{ border: mode === "walking" ? "1px solid #caa86a" : "1px solid rgba(255,255,255,.25)", borderRadius: 999, padding: "8px 12px", background: mode === "walking" ? "#caa86a" : "transparent", color: mode === "walking" ? "#101820" : "#fff", fontWeight: 700, cursor: "pointer" }}>{t.walking}</button>}<button type="button" onClick={() => setMode("driving")} aria-pressed={effectiveMode === "driving"} style={{ border: effectiveMode === "driving" ? "1px solid #caa86a" : "1px solid rgba(255,255,255,.25)", borderRadius: 999, padding: "8px 12px", background: effectiveMode === "driving" ? "#caa86a" : "transparent", color: effectiveMode === "driving" ? "#101820" : "#fff", fontWeight: 700, cursor: "pointer" }}>{t.driving}</button><a className="button" href={url} target="_blank" rel="noreferrer" onClick={recordRouteIntent}>{t.directions}</a></div>{hasNatureStops && <div style={{ marginTop: 10, color: "#d6c29b", fontSize: 12 }}>{t.carNote}</div>}<div style={{ marginTop: 8, color: "#9eabb4", fontSize: 11 }}>{t.limit}</div></div>}</>;
}
