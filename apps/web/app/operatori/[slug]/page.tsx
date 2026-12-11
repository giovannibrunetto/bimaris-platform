import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BehaviorTrackedLink } from "@/components/BehaviorTrackedLink";
import { ExperienceCard } from "@/components/ExperienceCard";
import { getPublishedExperiencesByOperatorSlug, getPublishedOperatorBySlug } from "@/data/operators";
import { createUserServerClient } from "@/lib/supabase/user-server";
import { createPublicClient } from "@/lib/supabase/public";
import { formatEventSpan } from "@/lib/rome-time";
import { safeHttpUrl, safeInstagramUrl } from "@/lib/safe-url";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";

const text = bilingual({
  it: {
    titleSuffix: "Operatori BIMARIS", selected: "Operatore selezionato", ownTitle: "Questa è la tua scheda pubblica", ownText: "Puoi proporre aggiornamenti alle informazioni mostrate su BIMARIS.", edit: "Modifica profilo",
    whyKicker: "La selezione BIMARIS", whyTitle: "Perché questa realtà", whyFallback: "Realtà coerente con i criteri BIMARIS di qualità, autenticità e legame con il territorio.", area: "Territorio",
    infoKicker: "Informazioni", contactTitle: "Entra in contatto", address: "Indirizzo", phone: "Telefono", email: "Email", directions: "Indicazioni", website: "Sito web",
    eventsKicker: "Prossimi eventi", calendar: (name: string) => `Calendario di ${name}`, eventsLead: "Eventi e aggiornamenti verificati collegati direttamente a questa realtà.", officialSource: "Fonte ufficiale",
    experiences: (name: string) => `Le esperienze di ${name}`, backProfile: "← Torna all’Area personale", allOperators: "← Tutti gli operatori",
    originalLanguage: null as string | null,
  },
  en: {
    titleSuffix: "BIMARIS businesses", selected: "Selected business", ownTitle: "This is your public page", ownText: "You can suggest updates to the information shown on BIMARIS.", edit: "Edit profile",
    whyKicker: "The BIMARIS selection", whyTitle: "Why this business", whyFallback: "A business that meets the BIMARIS criteria of quality, authenticity and ties to the area.", area: "Area",
    infoKicker: "Information", contactTitle: "Get in touch", address: "Address", phone: "Phone", email: "Email", directions: "Directions", website: "Website",
    eventsKicker: "Upcoming events", calendar: (name: string) => `${name}: what's on`, eventsLead: "Checked events and updates linked directly to this business.", officialSource: "Official source",
    experiences: (name: string) => `Experiences by ${name}`, backProfile: "← Back to My account", allOperators: "← All businesses",
    originalLanguage: "The description is written by the business and is shown in Italian.",
  },
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

function externalUrl(value?: string) { return safeHttpUrl(value, { addScheme: true }) ?? undefined; }
function whatsappUrl(value?: string, message?: string) { if (!value) return undefined; const digits=value.replace(/\D/g,""); if(!digits)return undefined; return `https://wa.me/${digits}${message?`?text=${encodeURIComponent(message)}`:""}`; }

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const [operator,experiences]=await Promise.all([getPublishedOperatorBySlug(slug),getPublishedExperiencesByOperatorSlug(slug)]);if(!operator)return{};const imageUrl=operator.imageUrl??experiences.find(e=>e.imageUrl)?.imageUrl;return{title:`${operator.name} | ${text[await getLang()].titleSuffix}`,description:operator.description,openGraph:imageUrl?{images:[imageUrl]}:undefined};}

export default async function OperatorDetailPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{da?:string}>}){
 const {slug}=await params; const [operator,experiences]=await Promise.all([getPublishedOperatorBySlug(slug),getPublishedExperiencesByOperatorSlug(slug)]); if(!operator)notFound();
 const publicDb=createPublicClient(); const now=new Date().toISOString(); const {data:eventData}=publicDb?await publicDb.from("events").select("id,title,description,starts_at,ends_at,location,source_url,source_label,metadata").eq("operator_id",operator.id).eq("published",true).eq("verification_status","verified").or(`ends_at.gte.${now},and(ends_at.is.null,starts_at.gte.${now})`).order("starts_at",{ascending:true}).limit(12):{data:[]}; const events=eventData??[];
 const userClient=await createUserServerClient(); let canEdit=false; if(userClient){const {data:claimsData}=await userClient.auth.getClaims();const userId=typeof claimsData?.claims?.sub==="string"?claimsData.claims.sub:null;if(userId){const {data:membership}=await userClient.from("operator_memberships").select("operator_id").eq("user_id",userId).eq("operator_id",operator.id).maybeSingle();canEdit=Boolean(membership);}}
 const website=externalUrl(operator.website); const instagram=safeInstagramUrl(operator.instagram) ?? undefined; const whatsapp=whatsappUrl(operator.whatsapp,`Buongiorno, vi contatto tramite BIMARIS. Ho visto la vostra realtà sulla piattaforma e vorrei ricevere maggiori informazioni.`); const directions=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(operator.googleMapsQuery)}`;
 const attribution={operatorId:operator.slug,operatorName:operator.name,sourceType:"operator",sourceId:operator.slug}; const analyticsBase={operator_id:operator.slug,operator_name:operator.name,source_type:"operator",source_id:operator.slug};
 const experienceCover=experiences.find(experience=>experience.imageUrl); const heroImage=operator.imageUrl??experienceCover?.imageUrl; const heroAlt=operator.imageAlt??experienceCover?.imageAlt??operator.name;
 const origin=(await searchParams).da;
 const lang=await getLang(); const t=text[lang];
 const fromProfile=origin==="profilo";
 return <div className="operator-detail-page">
  <style>{`
    html:has(.operator-detail-hero){scroll-padding-top:80px}
    body:has(.operator-detail-page) .site-header{background:var(--bimaris-abyssal-teal)}
    .operator-detail-page{background:var(--bimaris-ivory);color:var(--ink)}
    .operator-detail-page :is(.operator-detail-grid,.section-head) .kicker{color:var(--color-text)}
    .operator-detail-shell{width:min(1120px,calc(100% - 48px));margin-inline:auto}
    .operator-detail-intro,.operator-detail-contact{padding:clamp(18px,2vw,26px)}
    .operator-detail-contact{background:var(--bimaris-ivory);border:1px solid var(--bimaris-gold);border-radius:18px}
    .operator-detail-page .operator-detail-shell .section-head h2{font-size:clamp(28px,3vw,38px)}
    .operator-experiences{border-top:1px solid var(--line);padding-block:24px}
    .operator-experiences h2{font:400 clamp(26px,3vw,38px)/1.15 Georgia,serif;margin:0 0 18px}
    .operator-experiences-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px}
    @media(min-width:701px){
      .operator-experiences-grid > .card:only-child{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);align-items:stretch}
      .operator-experiences-grid > .card:only-child > :is(.culture-card-media,.card-media){height:auto;min-height:200px}
      .operator-experiences-grid > .card:only-child > .culture-card-media img{position:absolute;inset:0}
    }
    .operator-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start;overflow-wrap:anywhere}
    @media(max-width:700px){.operator-detail-shell{width:calc(100% - 32px)}.operator-detail-grid{grid-template-columns:1fr}}
  `}</style>
  <section className="operator-detail-hero" style={{position:"relative",overflow:"hidden",minHeight:heroImage?"clamp(220px,28vh,310px)":"0",display:"flex",alignItems:"flex-end",background:"var(--bimaris-abyssal-teal)",color:"#fff"}}>
   {heroImage&&<img src={heroImage} alt={heroAlt} decoding="async" style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",opacity:.72}}/>}
   <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(3,33,38,.12) 5%,rgba(3,33,38,.36) 48%,var(--bimaris-abyssal-teal) 100%)"}}/>
   <div className="operator-detail-shell" style={{position:"relative",zIndex:1,paddingBlock:"32px 24px"}}>
    <div className="kicker" style={{color:"var(--bimaris-gold)"}}>{operator.category??t.selected} · BIMARIS</div>
    <h1 style={{fontFamily:"Georgia,serif",fontSize:"clamp(38px,5vw,58px)",lineHeight:.98,margin:"8px 0 10px",maxWidth:850,color:"#fff"}}>{operator.name}</h1>
    <p style={{maxWidth:720,fontSize:"clamp(17px,2.2vw,21px)",lineHeight:1.65,color:"rgba(255,255,255,.9)",margin:0}}>{operator.description}</p>{t.originalLanguage&&<p style={{margin:"8px 0 0",fontSize:13,color:"rgba(255,255,255,.75)"}}>{t.originalLanguage}</p>}
   </div>
  </section>

  {canEdit&&<section style={{background:"var(--bimaris-abyssal-teal)",borderTop:"1px solid rgba(202,168,106,.3)",borderBottom:"1px solid rgba(202,168,106,.3)"}}><div className="operator-detail-shell" style={{paddingBlock:10,display:"flex",gap:18,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}><div><strong style={{color:"#fff",display:"block",fontSize:15}}>{t.ownTitle}</strong><span style={{color:"var(--bimaris-ivory)",fontSize:13}}>{t.ownText}</span></div><Link className="button" href={`/area-operatore?editProfile=${encodeURIComponent(operator.id)}#profilo-operatore-${encodeURIComponent(operator.id)}`}>{t.edit}</Link></div></section>}

  <section style={{paddingBlock:20}}><div className="operator-detail-shell operator-detail-grid">
   <article className="operator-detail-intro"><div className="kicker">{t.whyKicker}</div><h2 style={{fontFamily:"Georgia,serif",fontSize:"clamp(25px,2.6vw,34px)",lineHeight:1.08,margin:"10px 0 20px"}}>{t.whyTitle}</h2><p style={{fontSize:17,lineHeight:1.75,color:"#4d5962",margin:0}}>{operator.whySelected??t.whyFallback}</p>{operator.territoryName&&<div style={{marginTop:16,paddingTop:12,borderTop:"1px solid var(--line)"}}><span style={{display:"block",fontSize:12,fontWeight:800,letterSpacing:".12em",textTransform:"uppercase",color:"var(--gold-dark)"}}>{t.area}</span><strong style={{display:"block",marginTop:6,fontSize:17}}>{operator.territoryName}</strong></div>}</article>

   <aside className="operator-detail-contact"><div className="kicker">{t.infoKicker}</div><h2 style={{fontFamily:"Georgia,serif",fontSize:"clamp(25px,2.6vw,34px)",margin:"8px 0 12px"}}>{t.contactTitle}</h2><div style={{display:"grid",gap:0}}>{operator.address&&<div style={{padding:"8px 0",borderBottom:"1px solid var(--line)"}}><span style={{display:"block",fontSize:12,fontWeight:800,textTransform:"uppercase",letterSpacing:".1em",color:"var(--muted)"}}>{t.address}</span><span style={{display:"block",marginTop:5,fontSize:16}}>{operator.address}</span></div>}{operator.phone&&<div style={{padding:"8px 0",borderBottom:"1px solid var(--line)"}}><span style={{display:"block",fontSize:12,fontWeight:800,textTransform:"uppercase",letterSpacing:".1em",color:"var(--muted)"}}>{t.phone}</span><BehaviorTrackedLink className="text-link" href={`tel:${operator.phone}`} external analyticsEvent="phone_click" analyticsData={{...analyticsBase,action_type:"phone"}} behaviorEvent="contact_intent" contentType="operator" contentId={operator.slug} interestKey="esperienze" weight={3} actionType="phone" {...attribution}>{operator.phone}</BehaviorTrackedLink></div>}{operator.email&&<div style={{padding:"8px 0",borderBottom:"1px solid var(--line)"}}><span style={{display:"block",fontSize:12,fontWeight:800,textTransform:"uppercase",letterSpacing:".1em",color:"var(--muted)"}}>{t.email}</span><BehaviorTrackedLink className="text-link" href={`mailto:${operator.email}`} external analyticsEvent="phone_click" analyticsData={{...analyticsBase,action_type:"email"}} behaviorEvent="contact_intent" contentType="operator" contentId={operator.slug} interestKey="esperienze" weight={3} actionType="email" {...attribution}>{operator.email}</BehaviorTrackedLink></div>}</div>
    <div className="actions" style={{marginTop:14,display:"flex",gap:10,flexWrap:"wrap"}}><BehaviorTrackedLink className="button" href={directions} target="_blank" rel="noreferrer" external analyticsEvent="directions_click" analyticsData={{...analyticsBase,action_type:"directions"}} behaviorEvent="directions_open" contentType="operator" contentId={operator.slug} interestKey="esperienze" weight={2} actionType="directions" {...attribution}>{t.directions}</BehaviorTrackedLink>{whatsapp&&<BehaviorTrackedLink className="button ghost" href={whatsapp} target="_blank" rel="noreferrer" external analyticsEvent="whatsapp_click" analyticsData={{...analyticsBase,action_type:"whatsapp"}} behaviorEvent="contact_intent" contentType="operator" contentId={operator.slug} interestKey="esperienze" weight={3} actionType="whatsapp" {...attribution}>WhatsApp</BehaviorTrackedLink>}{website&&<BehaviorTrackedLink className="button ghost" href={website} target="_blank" rel="noreferrer" external analyticsEvent="website_click" analyticsData={{...analyticsBase,action_type:"website"}} behaviorEvent="operator_site_open" contentType="operator" contentId={operator.slug} interestKey="esperienze" weight={2} actionType="website" {...attribution}>{t.website}</BehaviorTrackedLink>}{instagram&&<BehaviorTrackedLink className="button ghost" href={instagram} target="_blank" rel="noreferrer" external analyticsEvent="instagram_click" analyticsData={{...analyticsBase,action_type:"instagram"}} behaviorEvent="operator_social_open" contentType="operator" contentId={operator.slug} interestKey="esperienze" weight={1.5} actionType="instagram" {...attribution}>Instagram</BehaviorTrackedLink>}</div>
   </aside>
  </div></section>

  {events.length>0&&<section className="operator-detail-shell"><div className="section-head"><div><div className="kicker">{t.eventsKicker}</div><h2>{t.calendar(operator.name)}</h2></div><p>{t.eventsLead}</p></div><div className="cards">{events.map(event=><article key={event.id} className="card" style={{padding:24}}><div className="eyebrow">{formatEventSpan(event.starts_at,event.ends_at,event.metadata,lang)}</div><h3 style={{margin:"8px 0 10px"}}>{event.title}</h3>{event.location&&<p style={{margin:"0 0 8px",fontWeight:700}}>{event.location}</p>}{event.description&&<p style={{margin:"0 0 14px",color:"var(--muted)"}}>{event.description}</p>}{safeHttpUrl(event.source_url)&&<a className="text-link" href={safeHttpUrl(event.source_url)!} target="_blank" rel="noopener noreferrer">{t.officialSource}{event.source_label?` · ${event.source_label}`:""} →</a>}</article>)}</div></section>}

  {experiences.length>0&&<section className="operator-detail-shell operator-experiences" aria-labelledby="operator-experiences-title"><h2 id="operator-experiences-title">{t.experiences(operator.name)}</h2><div className="operator-experiences-grid">{experiences.map(experience=><ExperienceCard key={experience.id} experience={experience} href={`/esperienze/${experience.slug}?operatore=${encodeURIComponent(operator.slug)}${fromProfile?"&da=profilo":origin==="area-operatore"?"&da=area-operatore":""}`}/>)}</div></section>}
  <section className="operator-detail-shell" style={{paddingTop:30,paddingBottom:50}}>{fromProfile ? <Link className="text-link" href="/profilo">{t.backProfile}</Link> : origin!=="area-operatore" && <Link className="text-link" href="/operatori">{t.allOperators}</Link>}</section>
 </div>;
}
