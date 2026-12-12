"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Footer.module.css";
import { useLang } from "@/components/LanguageSwitcher";
import { chromeText } from "@/lib/i18n";

export function Footer() {
  const pathname = usePathname();
  const t = chromeText[useLang()];
  const isStoriesLanding = pathname === "/storie-miti-leggende";

  return (
    <footer className={`${styles.footer}${isStoriesLanding ? ` ${styles.storiesFooter}` : ""}`}>
      <Link className={styles.brand} href="/" aria-label="BIMARIS — Messina da Vivere">
        <span className={styles.brandImage} />
      </Link>
      <div className={styles.links}>
        <Link href="/operatori/candidatura">{t.apply}</Link>
        <Link href="/rete-bimaris">{t.network}</Link>
        <Link href="/contatti">{t.contacts}</Link>
        <Link href="/privacy">{t.privacy}</Link>
        <Link href="/cookie">{t.cookies}</Link>
        <Link href="/note-legali">{t.legal}</Link>
      </div>
      <p className={styles.copyright}>© 2026 BIMARIS — Messina da Vivere.</p>
    </footer>
  );
}
