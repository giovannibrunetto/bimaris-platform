import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("validated PR36 operator workspace switcher is shared by home calendar and B2B", () => {
  const home = read("../app/area-operatore/page.tsx");
  const calendar = read("../app/area-operatore/calendario/page.tsx");
  const b2b = read("../app/area-operatore/network-b2b/page.tsx");
  const switcher = read("../app/area-operatore/OperatorWorkspaceSwitcher.tsx");
  for (const page of [home, calendar, b2b]) {
    assert.match(page, /<OperatorWorkspaceSwitcher/);
    assert.match(page, /operator_memberships/);
  }
  assert.match(switcher, /"Attività che gestisci"/);
  assert.match(switcher, /"Area operatore"/);
  assert.match(switcher, /"Importa calendario"/);
  assert.match(switcher, /"Network B2B"/);
  assert.match(switcher, /router\.push\(\`\/area-operatore\?operatore=/);
  assert.doesNotMatch(switcher, /query\.set\("operatore", slug\)/);
});

test("operator guide retains experience workflows and contextual collaboration invitation", () => {
  const page = read("../app/area-operatore/page.tsx");
  const panel = read("../app/area-operatore/OperatorWorkspacePanels.tsx");
  const manager = read("../app/area-operatore/ExperienceManager.tsx");
  assert.match(page, /<ExperienceManager operatorId=/);
  assert.match(page, /<OperatorProfileEditor operator=/);
  assert.match(page, /b2bEnabledOperatorIds\.has\(operator_id\)/);
  assert.match(page, /collaborationStatusKnown/);
  assert.match(panel, /const sequence=options\.map/);
  assert.match(panel, /setActive\(next\)/);
  assert.match(panel, /setActive\("home"\)/);
  assert.doesNotMatch(manager, /Vuoi collaborare con un altro operatore/);
  assert.match(page, /Vuoi collaborare con un altro operatore/);
});

test("layout does not double-render navigation that now lives in workspace switcher", () => {
  const layout = read("../app/area-operatore/layout.tsx");
  assert.doesNotMatch(layout, /operator-section-nav__inner/);
  assert.doesNotMatch(layout, /<nav/);
  const switcher = read("../app/area-operatore/OperatorWorkspaceSwitcher.tsx");
  assert.match(switcher, /aria-label="Attività e sezioni operatore"/);
});

test("calendar cannot silently fall back to a different operator for unrecognized selection", () => {
  const calendar = read("../app/area-operatore/calendario/page.tsx");
  assert.match(calendar, /const active=requested\?rows\.find\(r=>r\.operator_id===requested\|\|r\.operator\.slug===requested\)\?\?null:rows\[0\]\?\?null/);
  assert.match(calendar, /active&&<OperatorWorkspaceSwitcher/);
  assert.match(calendar, /active&&<div className="operator-subpage__calendar-grid">/);
});

test("admin consolidation retains individual MFA and corrected dashboard", () => {
  const layout = read("../app/admin/template.tsx");
  const dashboard = read("../app/admin/page.tsx");
  const login = read("../app/admin/login/AdminIndividualLogin.tsx");
  assert.match(layout, /Super Admin · MFA verificata/);
  assert.doesNotMatch(dashboard, /admin-dashboard__intro/);
  assert.match(login, /aria-label=\{showPassword \? "Nascondi password" : "Mostra password"\}/);
  assert.match(login, /<svg aria-hidden="true"/);
});

test("PR36 operator UX and lifecycle behavior survive the consolidation", () => {
  const manager = read("../app/area-operatore/ExperienceManager.tsx");
  const managerCss = read("../app/area-operatore/experience-manager.css");
  const b2b = read("../app/area-operatore/network-b2b/B2BNetwork.tsx");
  const operatorCss = read("../app/area-operatore/operator-navigation.css");
  const profile = read("../app/area-operatore/OperatorProfileEditor.tsx");
  const importer = read("../app/area-operatore/CalendarImporter.tsx");
  const logout = read("../app/area-operatore/OperatorLogoutButton.tsx");
  assert.match(manager, /showAllExperiences/);
  assert.match(manager, /experience-manager__show-all/);
  assert.match(managerCss, /experience-manager__list--expanded/);
  assert.match(b2b, /b2b-options__grid/);
  assert.match(operatorCss, /operator-section-nav__link/);
  assert.match(profile, /scrollIntoView/);
  assert.match(importer, /scrollIntoView/);
  assert.match(logout, /session_not_found/);
  assert.match(logout, /scope: "local"/);
});

test("validated login eye, account header and no-op operator profile revision protection remain", () => {
  const login = read("../app/accedi/PasswordAccess.tsx");
  const header = read("../components/Header.tsx");
  const revision = read("../app/api/operator/profile-revisions/route.ts");
  assert.match(login, /showPassword/);
  assert.match(login, /setShowPassword/);
  assert.match(header, /onAuthStateChange/);
  assert.match(header, /operator_memberships/);
  assert.match(header, /label: t\.operatorArea/);
  assert.match(read("../lib/i18n.ts"), /operatorArea: "Area Operatore"/);
  assert.match(revision, /\["owner","manager"\]/);
  assert.match(revision, /const unchanged=/);
  assert.match(revision, /profile=unchanged/);
  assert.match(revision, /pendingError/);
});


test("PR58 compact mobile operator header and navigation retain operator selector and bell",()=>{
 const panelsCss=read("../app/area-operatore/operator-workspace-panels.css");
 const switchCss=read("../app/area-operatore/workspace-switcher.css");
 const switcher=read("../app/area-operatore/OperatorWorkspaceSwitcher.tsx");
 assert.match(panelsCss,/PR58 mobile UX-01 \/ iPhone SE 375x667/);
 assert.match(panelsCss,/\.operator-premium-header\{\s*padding:16px 18px;gap:10px/);
 assert.match(panelsCss,/\.operator-premium-shell>\.operator-workspace-switcher\{\s*margin-top:10px;padding:10px!important/);
 assert.match(switchCss,/grid-template-columns:minmax\(0,1fr\) 44px/);
 assert.match(switchCss,/\.operator-workspace-switcher>\.operator-notice\{grid-column:2;grid-row:1/);
 assert.match(switchCss,/\.operator-workspace-switcher__sections\{\s*grid-column:1\/-1;grid-row:2/);
 assert.match(switcher,/<OperatorNotificationBell operatorId=\{active.id\}\/>/);
 assert.match(switcher,/aria-label="Attività che gestisci"/);
});


test("PR58 B2B email choice appears only in final recap before save",()=>{
 const b2b=read("../app/area-operatore/network-b2b/B2BNetwork.tsx");
 const preference="{canManage&&step===3&&<B2BNewMatchAlerts operatorId={operatorId} showPreferences />}";
 const recap=b2b.indexOf('className="b2b-network__group b2b-flow__summary"');
 const choice=b2b.indexOf(preference);
 const save=b2b.indexOf('"Salva e trova compatibilità"');
 assert.ok(recap>=0&&choice>recap&&save>choice,"Preference must appear after recap and before save");
 assert.equal(b2b.split("<B2BNewMatchAlerts").length-1,1,"One preference control only");
 const alerts=read("../app/area-operatore/B2BNewMatchAlerts.tsx");
 assert.match(alerts,/checked={data\?\.emailEnabled\?\?false}/);
 assert.match(alerts,/action:"preference"/);
});


test("PR58 personal area exposes compact actions and retains personalized recommendations",()=>{
 const page=read("../app/profilo/page.tsx");
 const css=read("../app/profilo/profile-ottanio.css");
 for(const href of ['/profilo/raccolta','/profilo/onboarding','/profilo/preferenze','#scelti-per-te']){
  assert.ok(page.includes('href="'+href+'"'),"Missing personal action: "+href);
 }
 for(const title of ['I miei salvati','Le mie preferenze','Scopri per me','Newsletter']){
  assert.ok(page.includes('>'+title+'</h2>'),"Missing personal action title: "+title);
 }
 assert.ok(page.includes('id="scelti-per-te"'));
 assert.ok(page.includes('getPublishedCultureEntries()'));
 assert.ok(page.includes('getPublishedExperiences()'));
 for(const table of ['user_interests','user_saved_items','newsletter_preferences']){
  assert.ok(page.includes('supabase.from("'+table+'")'),"Data source removed: "+table);
 }
 assert.ok(!page.includes('<ProfilePreferenceSummary'));
 assert.ok(css.includes('.profile-page .personal-action-grid'));
 assert.ok(css.includes('.profile-page .recommendation-grid-primary'));
 assert.ok(css.includes('@media(max-width:650px)')||css.includes('@media (max-width:650px)'));
});

test("PR58 tablet at 768px keeps activity and bell in first row",()=>{
 const css=read("../app/area-operatore/workspace-switcher.css");
 const tablet=css.slice(css.indexOf("/* PR58 tablet QA (601–950px)"));
 assert.match(tablet,/@media\(min-width:601px\) and \(max-width:950px\)/);
 assert.match(tablet,/grid-template-columns:minmax\(0,1fr\) 48px/);
 assert.match(tablet,/\.operator-workspace-switcher__activity\{[\s\S]*?grid-column:1;\s*grid-row:1/);
 assert.match(tablet,/\.operator-workspace-switcher>\.operator-notice\{\s*grid-column:2;\s*grid-row:1/);
 assert.match(tablet,/\.operator-workspace-switcher__sections\{\s*grid-column:1\/-1;\s*grid-row:2/);
 assert.match(css,/@media\(max-width:600px\)/);
});


test("PR58 P1 mobile map filters keep canvas unobstructed and preserve categories and historical periods",()=>{
 const map=read("../components/BimarisGoogleMapV2.tsx");
 const css=read("../app/map-mobile.css");
 assert.match(map,/className="bimaris-map-mobile-filter-trigger"/);
 assert.match(map,/createPortal\(/);
 // IT | EN (11 dicembre 2026): the dialog label comes from the bilingual text, Italian by default.
 assert.match(map,/role="dialog" aria-modal="true" aria-label=\{t\.mobileTitle\}/);
 assert.match(map,/mobileTitle: "Filtri della mappa"/);
 assert.match(map,/mobileTitle: "Map filters"/);
 assert.match(map,/FILTERS\.map\(item=><button/);
 assert.match(map,/PERIODS\.map\(\(item,index\)=><button/);
 assert.match(map,/onClick=\{\(\)=>chooseFilter\(item.key\)\}/);
 assert.match(map,/onClick=\{\(\)=>choosePeriod\(index\)\}/);
 assert.match(map,/chooseFilter\("all"\);setSelectedPeriods\(\[\]\)/);
 assert.match(map,/setMobileFiltersOpen\(false\)/);
 assert.match(css,/@media\(max-width:760px\)\{/);
 assert.match(css,/\.bimaris-map-filter-overlay,\s*\.bimaris-map-period-overlay\{\s*display:none!important/);
 assert.match(css,/\.bimaris-map-mobile-dialog-scroll\{[\s\S]*?overflow-y:auto/);
 assert.match(css,/\.bimaris-map-mobile-apply/);
});


test("PR58: village cards use a stretched primary link while retaining external photo credit",()=>{
 const page=read("../app/borghi/page.tsx");
 const css=read("../app/ux-brand-05-hero.css");
 assert.match(page,/className="text-link village-card-primary-link"/);
 // IT | EN (11 dicembre 2026): labels come from the bilingual text, Italian by default.
 assert.match(page,/aria-label=\{t\.discoverAria\(village\.name\)\}/);
 assert.match(page,/discoverAria: \(name: string\) => \x60Scopri il borgo di \$\{name\}\x60/);
 assert.match(page,/imageSource: "Fonte immagine:"/);
 assert.match(page,/\{t\.imageSource\} <a href="https:\/\/www\.comune\.sanmarcodalunzio\.me\.it\/"/);
 assert.match(css,/\.village-cards > \.village-card \.village-card-primary-link::after\{[\s\S]*?inset:0;[\s\S]*?z-index:1;/);
 assert.match(css,/\.village-cards > \.village-card \.village-card-media a\{[\s\S]*?z-index:2;/);
});

test("PR58 operator location cards preserve two exclusive choices and confirmed coordinates",()=>{
 const picker=read("../app/area-operatore/ExperienceLocationPicker.tsx");
 const manager=read("../app/area-operatore/ExperienceManager.tsx");
 assert.match(picker,/role="radiogroup" aria-label="Tipo di punto geografico"/);
 assert.equal((picker.match(/name="experience-location-kind"/g)||[]).length,2);
 assert.match(picker,/checked=\{value\.locationKind==="venue"\}/);
 assert.match(picker,/checked=\{value\.locationKind==="departure"\}/);
 assert.match(picker,/location-choice__option/);
 assert.match(picker,/location-choice__copy/);
 assert.match(picker,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(picker,/@media\(max-width:600px\)\{[\s\S]*?\.location-choice\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(picker,/\.location-choice__option:has\(:checked\)/);
 assert.match(picker,/\.location-choice__option:has\(:focus-visible\)/);
 assert.match(picker,/onChange\(\{\.\.\.value,locationKind:"venue"\}\)/);
 assert.match(picker,/onChange\(\{\.\.\.value,locationKind:"departure"\}\)/);
 assert.match(picker,/next\.trim\(\)===value\.meetingPoint\.trim\(\)/);
 assert.match(picker,/googleMapsPlaceId:"",latitude:"",longitude:""/);
 assert.match(picker,/latitude:String\(item\.latitude\),longitude:String\(item\.longitude\)/);
 assert.match(manager,/<ExperienceLocationPicker/);
});

test("PR58 location lookup guides typing with debounced Google suggestions and a manual fallback",()=>{
 const picker=read("../app/area-operatore/ExperienceLocationPicker.tsx");
 assert.match(picker,/const requestId=useRef\(0\)/);
 assert.match(picker,/term\.length<4/);
 assert.match(picker,/},650\)/);
 assert.match(picker,/requestId\.current!==active/);
 assert.match(picker,/new maps\.Geocoder\(\)\.geocode\(\{address:term,region:"IT"\}\)/);
 assert.match(picker,/setSearchState\(found\.length\?"results":"no-results"\)/);
 assert.match(picker,/aria-label="Suggerimenti Google Maps"/);
 assert.match(picker,/Luogo non trovato su Google Maps/);
 assert.match(picker,/Ricerca Google Maps non disponibile/);
 assert.match(picker,/Scegli un punto sulla mappa/);
 assert.match(picker,/onChange\(\{\.\.\.value,meetingPoint:item\.address,googleMapsPlaceId:item\.placeId,latitude:String\(item\.latitude\),longitude:String\(item\.longitude\)\}\)/);
 assert.match(picker,/if\(!pending\)/);
 assert.match(picker,/if\(!name\)/);
 assert.doesNotMatch(picker,/Verifica su Google Maps/);
});

test("DS-MAI-VISIBILITY-01: external MAI events do not enter the operator network",()=>{
 const network=read("../app/rete-bimaris/page.tsx");
 const operators=read("../data/operators.ts");
 const experiences=read("../data/live.ts");
 const publicEvents=read("../data/public-appointments.ts");
 const contract=read("../../../docs/qa/DS-MAI-VISIBILITY-01-2026-11-23.md");
 assert.ok(network.includes('getPublishedOperators()'));
 assert.ok(network.includes('getPublishedExperiences()'));
 assert.ok(!network.includes('getPublishedAppointments'));
 assert.ok(!network.includes('from("events")'));
 assert.ok(!network.includes('public-appointments'));
 assert.ok(operators.includes('.eq("selection_status", "selected")'));
 assert.ok(operators.includes('.eq("published", true)'));
 assert.ok(experiences.includes('operatorPublic'));
 assert.ok(publicEvents.includes('.eq("verification_status", "verified")'));
 assert.ok(publicEvents.includes('.eq("published", true)'));
 assert.ok(contract.includes('Ricerca centrale'));
 assert.ok(contract.includes('**No**'));
});
