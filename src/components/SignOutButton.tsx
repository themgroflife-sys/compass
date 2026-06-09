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
      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
    >
      {loading ? "…" : "ログアウト"}
    </button>
  );
}
