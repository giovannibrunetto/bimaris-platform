"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { LanguageSwitcher, useLang } from "@/components/LanguageSwitcher";
import { chromeText, type Lang } from "@/lib/i18n";
import "./header-explore.css";

// Menu in alto ridotto (10 dicembre 2026): poche voci per chi visita.
// 11 dicembre 2026: «Esplora» non porta più a una sezione della home, apre un piccolo elenco delle sezioni.
// «Per gli operatori» (vicino ad Accedi) porta al modulo per entrare nella rete, per chi ha un'attività.
type ChromeText = (typeof chromeText)[Lang];

const primaryLinks = (t: ChromeText) => [
  { href: "/eventi", label: t.events },
  { href: "/esperienze?tipo=esperienze", label: t.experiences },
];

// Menu del telefono: è già chiuso dietro «Menu», quindi tiene tutte le sezioni.
const mobileSectionLinks = (t: ChromeText) => [
  { href: "/eventi", label: t.events },
  { href: "/esperienze?tipo=esperienze", label: t.experiences },
  { href: "/cultura", label: t.culture },
  { href: "/storie-miti-leggende", label: t.myths },
  { href: "/borghi", label: t.villages },
  { href: "/ti-racconto-la-storia-di-messina", label: t.story },
  { href: "/mappa", label: t.map },
];

const exploreLinks = (t: ChromeText) => [
  { href: "/cultura", label: t.culture },
  { href: "/storie-miti-leggende", label: t.myths },
  { href: "/borghi", label: t.villages },
  { href: "/ti-racconto-la-storia-di-messina", label: t.story },
];

const utilityLinks = (t: ChromeText) => [
  { href: "/operatori/candidatura", label: t.apply },
];

function isCurrentPath(pathname: string, href: string) {
  const path = href.split("?")[0];
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function Header({ hasExperiences = false }: { hasExperiences?: boolean }) {
  const pathname = usePathname();
  const t = chromeText[useLang()];
  const mobileMenuRef = useRef<HTMLDetailsElement | null>(null);
  const exploreMenuRef = useRef<HTMLDetailsElement | null>(null);
  const [access,setAccess] = useState<"guest"|"user"|"operator"|"both">("guest");
  const [adminAccess,setAdminAccess] = useState<{visible:boolean;verified:boolean}>({visible:false,verified:false});

  useEffect(() => {
    const menu = mobileMenuRef.current;
    if (!menu) return;
    menu.open = false;
  }, [pathname]);

  useEffect(() => {
    // Chiude il menu mobile e la tendina «Esplora» con un tocco fuori o con Esc.
    const menus = () => [mobileMenuRef.current, exploreMenuRef.current].filter((m): m is HTMLDetailsElement => Boolean(m));

    function closeOnOutsidePointer(event: PointerEvent) {
      const path = event.composedPath();
      for (const menu of menus()) if (menu.open && !path.includes(menu)) menu.open = false;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      for (const menu of menus()) {
        if (!menu.open) continue;
        const focusWasInside = menu.contains(document.activeElement);
        menu.open = false;
        if (focusWasInside) menu.querySelector("summary")?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  useEffect(() => {
    const supabase=createBrowserSupabaseClient();
    if(!supabase)return;
    let active=true;
    let request=0;
    async function refresh(){
      const current=++request;
      const {data:{user},error}=await supabase!.auth.getUser();
      if(!active||current!==request)return;
      if(error||!user){setAccess("guest");return;}
      const {data:memberships,error:membershipError}=await supabase!.from("operator_memberships").select("role").eq("user_id",user.id);
      if(!active||current!==request)return;
      if(membershipError){setAccess("user");return;}
      const hasOperator=(memberships??[]).some(item=>["owner","manager","viewer"].includes(item.role));
      setAccess(hasOperator?"both":"user");
    }
    void refresh();
    const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{
      queueMicrotask(()=>{if(active)void refresh();});
    });
    return()=>{active=false;request++;subscription.unsubscribe();};
  },[]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setAdminAccess({visible:false,verified:false});
    async function checkAdminNavigation() {
      try {
        const response = await fetch("/api/admin/nav-access", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const result: { visible?: boolean; verified?: boolean } = await response.json();
        if (active) setAdminAccess({visible:result.visible === true,verified:result.verified === true});
      } catch {
        // Keep the link hidden when the session check is unavailable.
      }
    }
    void checkAdminNavigation();
    const supabase = createBrowserSupabaseClient();
    const subscription = supabase?.auth.onAuthStateChange(() => {
      // Refresh after login/logout/MFA changes, never derive the admin role
      // from client-provided identity or operator membership.
      queueMicrotask(() => {
        if (active) { setAdminAccess({visible:false,verified:false}); void checkAdminNavigation(); }
      });
    });
    return () => {
      active = false;
      controller.abort();
      subscription?.data.subscription.unsubscribe();
    };
  }, [pathname]);

  const accessLinks = access === "guest"
    ? [{ href: "/accedi", label: t.signIn }]
    : [
        { href: "/profilo", label: t.personalArea },
        access === "user"
          ? { href: "/accedi/operatore", label: t.operatorSignIn }
          : { href: "/area-operatore", label: t.operatorArea },
      ];

  const adminLink = adminAccess.visible
    ? { href: adminAccess.verified ? "/admin" : "/admin/mfa", label: t.adminArea }
    : null;

  // Chi è già operatore ha «Area operatore»: la voce serve a chi non lo è ancora.
  const showForOperators = access === "guest" || access === "user";

  const closeMobileMenu = () => {
    if (mobileMenuRef.current) {
      mobileMenuRef.current.open = false;
    }
  };

  return (
    <header className="site-header">
      <Link className="brand brand-image" href="/" aria-label="BIMARIS — Messina da Vivere" onClick={closeMobileMenu} />

      <nav className="nav" aria-label={t.mainNav}>
        {primaryLinks(t).filter(link => hasExperiences || !link.href.startsWith("/esperienze")).map(link => (
          <Link
            href={link.href}
            key={link.href}
            aria-current={isCurrentPath(pathname, link.href) ? "page" : undefined}
          >
            {link.label}
          </Link>
        ))}
        <details className="nav-explore" key={pathname} ref={exploreMenuRef}>
          <summary>{t.explore}</summary>
          <div className="nav-explore-list">
            {exploreLinks(t).map(link => <Link key={link.href} href={link.href} aria-current={isCurrentPath(pathname, link.href) ? "page" : undefined}>{link.label}</Link>)}
          </div>
        </details>
        <Link href="/mappa" aria-current={isCurrentPath(pathname, "/mappa") ? "page" : undefined}>{t.map}</Link>
        {showForOperators && <Link href="/operatori/candidatura" aria-current={isCurrentPath(pathname, "/operatori/candidatura") ? "page" : undefined}>{t.forOperators}</Link>}
        {accessLinks.map(link=><Link key={link.href} href={link.href} aria-current={isCurrentPath(pathname,link.href)?"page":undefined}>{link.label}</Link>)}
        {adminLink && <Link href={adminLink.href} aria-current={isCurrentPath(pathname,adminLink.href)?"page":undefined}>{adminLink.label}</Link>}
      </nav>

      <LanguageSwitcher onChoose={closeMobileMenu} />

      <details className="mobile-menu" ref={mobileMenuRef}>
        <summary aria-label={t.openMenu}>{t.menu}</summary>
        <nav className="mobile-nav" aria-label={t.mobileNav}>
          {mobileSectionLinks(t).filter(link => hasExperiences || !link.href.startsWith("/esperienze")).map(link => (
            <Link
              href={link.href}
              key={link.href}
              onClick={closeMobileMenu}
              aria-current={isCurrentPath(pathname, link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          {showForOperators && <Link href="/operatori/candidatura" onClick={closeMobileMenu} aria-current={isCurrentPath(pathname, "/operatori/candidatura") ? "page" : undefined}>{t.forOperators}</Link>}
          {accessLinks.map(link=><Link key={link.href} href={link.href} onClick={closeMobileMenu} aria-current={isCurrentPath(pathname,link.href)?"page":undefined}>{link.label}</Link>)}
          {adminLink && <Link href={adminLink.href} onClick={closeMobileMenu} aria-current={isCurrentPath(pathname,adminLink.href)?"page":undefined}>{adminLink.label}</Link>}
          {utilityLinks(t).filter(link=>access!=="both"&&access!=="operator"||link.href!=="/operatori/candidatura").map(link => (
            <Link
              href={link.href}
              key={link.href}
              onClick={closeMobileMenu}
              aria-current={isCurrentPath(pathname, link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </details>
    </header>
  );
}
