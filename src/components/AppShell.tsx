"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { supabaseBrowser } from "@/lib/supabase/client";

type ActiveKey = "capture" | "projects" | "timeline";

const NAV: { key: ActiveKey; href: string; label: string; icon: string }[] = [
  { key: "capture", href: "/", label: "取込", icon: "inbox" },
  { key: "projects", href: "/projects", label: "案件一覧", icon: "folder" },
  { key: "timeline", href: "/timeline", label: "タイムライン", icon: "calendar" },
];

export default function AppShell({
  active,
  children,
}: {
  active: ActiveKey;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false); // mobile drawer
  const [email, setEmail] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const t = (document.documentElement.getAttribute("data-theme") as "light" | "dark") || "light";
    setTheme(t);
    supabaseBrowser().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("compass.theme", next); } catch {}
    setTheme(next);
  }

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    window.location.assign("/login");
  }

  const nav = (onNavigate?: () => void) => (
    <nav style={{ display: "flex", flexDirection: "column", gap: 2, padding: "0 8px" }}>
      {NAV.map((n) => {
        const isActive = n.key === active;
        return (
          <Link
            key={n.key}
            href={n.href}
            onClick={onNavigate}
            className={`ts-nav-item${isActive ? " active" : ""}`}
            style={{ textDecoration: "none" }}
          >
            {isActive && (
              <span style={{ position: "absolute", left: 0, top: 7, bottom: 7, width: 3, borderRadius: 2, background: "var(--accent-primary)" }} />
            )}
            <span style={{ color: isActive ? "var(--accent-primary)" : "var(--text-muted)", display: "inline-flex" }}>
              <Icon name={n.icon} size={18} />
            </span>
            <span>{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const brand = (
    <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 16px 12px", textDecoration: "none" }}>
      <span style={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 10, background: "var(--accent-primary)", color: "var(--accent-on)" }}>
        <Icon name="compass" size={20} />
      </span>
      <span>
        <span style={{ display: "block", fontSize: "var(--font-lg)", fontWeight: 700, color: "var(--text-high)", lineHeight: 1.1 }}>Compass</span>
        <span style={{ display: "block", fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>議事録ドリブン</span>
      </span>
    </Link>
  );

  const footer = (
    <div style={{ borderTop: "1px solid var(--border-subtle)", padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
      {email && (
        <div style={{ fontSize: "var(--font-xs)", color: "var(--text-muted)", padding: "2px 8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {email}
        </div>
      )}
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={toggleTheme} className="ts-btn ts-btn-sm ts-btn-subtle" style={{ flex: 1 }} title="テーマ切替">
          <Icon name={theme === "light" ? "moon" : "sun"} size={16} />
          {theme === "light" ? "ダーク" : "ライト"}
        </button>
        <button onClick={signOut} className="ts-btn ts-btn-sm ts-btn-subtle" style={{ flex: 1 }} title="ログアウト">
          <Icon name="logout" size={16} />
          ログアウト
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", minHeight: "100dvh" }}>
      {/* Desktop sidebar */}
      <aside
        className="ts-sidebar-desktop"
        style={{
          width: 220, flexShrink: 0, background: "var(--bg-sidebar)",
          borderRight: "1px solid var(--border-subtle)", position: "sticky", top: 0,
          height: "100dvh", display: "flex", flexDirection: "column",
        }}
      >
        {brand}
        <div style={{ flex: 1, overflowY: "auto", paddingTop: 4 }}>{nav()}</div>
        {footer}
      </aside>

      {/* Mobile top bar */}
      <header
        className="ts-topbar-mobile"
        style={{
          display: "none", position: "sticky", top: 0, zIndex: 30,
          alignItems: "center", justifyContent: "space-between", gap: 8,
          height: 54, padding: "0 12px",
          background: "var(--bg-topbar)", backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <button onClick={() => setOpen(true)} className="ts-btn ts-btn-sm ts-btn-subtle" aria-label="メニュー" style={{ padding: 8 }}>
          <span style={{ display: "block", width: 16 }}>
            <span style={{ display: "block", height: 2, background: "currentColor", borderRadius: 2, marginBottom: 3 }} />
            <span style={{ display: "block", height: 2, background: "currentColor", borderRadius: 2, marginBottom: 3 }} />
            <span style={{ display: "block", height: 2, background: "currentColor", borderRadius: 2 }} />
          </span>
        </button>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--text-high)" }}>
          <span style={{ display: "grid", placeItems: "center", width: 26, height: 26, borderRadius: 8, background: "var(--accent-primary)", color: "var(--accent-on)" }}>
            <Icon name="compass" size={16} />
          </span>
          Compass
        </span>
        <span style={{ width: 32 }} />
      </header>

      {/* Mobile drawer */}
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "var(--bg-overlay)", zIndex: 40 }} />
          <aside
            style={{
              position: "fixed", top: 0, left: 0, bottom: 0, width: 264, zIndex: 50,
              background: "var(--bg-sidebar)", borderRight: "1px solid var(--border-subtle)",
              display: "flex", flexDirection: "column",
            }}
            className="ts-animate-up"
          >
            {brand}
            <div style={{ flex: 1, overflowY: "auto", paddingTop: 4 }}>{nav(() => setOpen(false))}</div>
            {footer}
          </aside>
        </>
      )}

      {/* Main */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <main style={{ flex: 1, minWidth: 0 }}>{children}</main>
      </div>
    </div>
  );
}
