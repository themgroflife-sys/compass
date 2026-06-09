"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function SignOutButton() {
  const [loading, setLoading] = useState(false);
  async function signOut() {
    setLoading(true);
    await supabaseBrowser().auth.signOut();
    window.location.assign("/login");
  }
  return (
    <button
      onClick={signOut}
      disabled={loading}
      className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
    >
      {loading ? "…" : "ログアウト"}
    </button>
  );
}
