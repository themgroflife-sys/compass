"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { supabaseBrowser } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null); setInfo(null);
    const db = supabaseBrowser();
    try {
      if (mode === "signup") {
        const { data, error } = await db.auth.signUp({ email, password, options: { data: { name: name || email.split("@")[0] } } });
        if (error) throw error;
        if (data.session) window.location.assign(next);
        else { setInfo("登録しました。メール確認が有効な場合は確認後にログインしてください。"); setMode("signin"); }
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign(next);
      }
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); } finally { setLoading(false); }
  }

  return (
    <div className="ts-page-center">
      <div style={{ width: "100%", maxWidth: 360 }} className="ts-animate-up">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginBottom: 22 }}>
          <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: 16, background: "var(--accent-primary)", color: "var(--accent-on)" }}><Icon name="compass" size={28} /></span>
          <h1 style={{ margin: "12px 0 0", fontSize: "var(--font-2xl)", color: "var(--text-high)" }}>Compass</h1>
          <p style={{ margin: "4px 0 0", fontSize: "var(--font-sm)", color: "var(--text-muted)" }}>議事録ドリブン タスク管理</p>
        </div>

        <div className="ts-panel" style={{ boxShadow: "var(--shadow-lg)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, background: "var(--bg-deep)", borderRadius: "var(--radius-md)", padding: 4, marginBottom: 18 }}>
            {(["signin", "signup"] as const).map((m) => (
              <button key={m} onClick={() => { setMode(m); setError(null); setInfo(null); }}
                style={{ border: "none", cursor: "pointer", padding: "7px 0", borderRadius: "var(--radius-sm)", fontSize: "var(--font-base)", fontWeight: 600,
                  background: mode === m ? "var(--bg-card)" : "transparent", color: mode === m ? "var(--text-high)" : "var(--text-muted)", boxShadow: mode === m ? "var(--shadow-sm)" : "none" }}>
                {m === "signin" ? "ログイン" : "新規登録"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {mode === "signup" && <input type="text" placeholder="お名前" value={name} onChange={(e) => setName(e.target.value)} className="ts-input" />}
            <input type="email" required placeholder="メールアドレス" value={email} onChange={(e) => setEmail(e.target.value)} className="ts-input" />
            <input type="password" required minLength={6} placeholder="パスワード（6文字以上）" value={password} onChange={(e) => setPassword(e.target.value)} className="ts-input" />
            {error && <p style={{ fontSize: "var(--font-xs)", color: "var(--status-danger)" }}>{error}</p>}
            {info && <p style={{ fontSize: "var(--font-xs)", color: "var(--status-success)" }}>{info}</p>}
            <button type="submit" disabled={loading} className="ts-btn ts-btn-lg ts-btn-primary" style={{ width: "100%", marginTop: 2 }}>
              {loading ? "処理中…" : mode === "signin" ? "ログイン" : "登録する"}
            </button>
          </form>
        </div>
        <p style={{ marginTop: 16, textAlign: "center", fontSize: "var(--font-xs)", color: "var(--text-muted)" }}>最終意思決定は人間が、それ以外はAIが下書きします</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
