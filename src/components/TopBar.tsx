"use client";

import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";

export default function TopBar({ active }: { active: "capture" | "projects" | "timeline" }) {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-indigo-600 text-sm font-bold text-white shadow-sm">
            C
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-slate-900">Compass</div>
            <div className="text-[11px] text-slate-400">議事録ドリブン タスク管理</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1">
          <NavLink href="/" active={active === "capture"}>取込</NavLink>
          <NavLink href="/projects" active={active === "projects"}>案件一覧</NavLink>
          <NavLink href="/timeline" active={active === "timeline"}>タイムライン</NavLink>
          <div className="mx-1 h-5 w-px bg-slate-200" />
          <SignOutButton />
        </nav>
      </div>
    </header>
  );
}

function NavLink({ href, active, children }: { href: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
        active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      }`}
    >
      {children}
    </Link>
  );
}
