"use client";
import { ArrowRight, Eye, EyeOff, Lock, Sparkles, User } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { homeFor } from "@/components/AppShell";
import { Button, InstLogo } from "@/components/ui";
import { useDbVersion, useMounted } from "@/lib/hooks";
import { currentUser, getInstitutionBySlug } from "@/lib/mock-db";

const DEMO = [
  { label: "Student", u: "aarav", p: "student123" },
  { label: "Tutor", u: "tutor1", p: "tutor123" },
  { label: "Institution", u: "brightadmin", p: "bright123" },
  { label: "Platform admin", u: "admin", p: "admin123" },
];

// "/api" is proxied to the backend by the rewrite in next.config.js
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

// Reads the payload (username, id, role, exp) from the JWT returned by the backend
function parseJwt(token: string) {
  const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(b64));
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const mounted = useMounted();
  const v = useDbVersion();
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Tenant branding: ?inst=bright-minds today, tenant.yourdomain.com in production (see nginx config).
  const slug = params.get("inst") ?? (mounted && !location.hostname.match(/^(localhost|\d)/) ? location.hostname.split(".")[0] : "");
  const inst = useMemo(() => (mounted && slug ? getInstitutionBySlug(slug) : undefined), [mounted, slug, v]);

  useEffect(() => { if (mounted) { const u = currentUser(); if (u) router.replace(homeFor(u.role)); } }, [mounted, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      // OAuth2PasswordRequestForm expects form-encoded data, not JSON
      const body = new URLSearchParams();
      body.append("username", username);
      body.append("password", password);

      const res = await fetch(`${API_URL}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Login failed");

      localStorage.setItem("token", data.access_token);
      const payload = parseJwt(data.access_token);
      localStorage.setItem("user", JSON.stringify(payload));
      router.replace(homeFor(payload.role));
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={inst ? ({ "--brand": inst.color } as React.CSSProperties) : undefined} className="relative grid min-h-screen lg:grid-cols-2">
      {/* brand panel */}
      <div className="relative hidden overflow-hidden border-r border-white/[0.06] lg:block">
        <div className="absolute -left-20 top-10 h-[420px] w-[420px] rounded-full bg-brand/30 blur-[120px]" />
        <div className="absolute -bottom-20 right-0 h-[380px] w-[380px] rounded-full bg-brand/20 blur-[120px]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <InstLogo inst={inst} size={44} />
            <span className="text-lg font-semibold text-white">{inst?.name ?? "Tutor Portal"}</span>
          </div>
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70"><Sparkles size={13} className="text-brand" /> Ask anything. Learn at your pace.</div>
            <h1 className="text-5xl font-semibold leading-[1.1] tracking-tight text-white">{inst?.tagline || "Your classroom,"}<br /><span className="bg-gradient-to-r from-brand to-white/80 bg-clip-text text-transparent">{inst?.tagline ? "" : "always open."}</span></h1>
            <p className="mt-5 max-w-md text-white/50">Pick a subject, ask your questions and get answers straight from your tutor&apos;s own materials.</p>
          </div>
          <p className="text-xs text-white/30">Accounts are created by your institution. Contact your admin if you can&apos;t sign in.</p>
        </div>
      </div>

      {/* form */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-rise">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><InstLogo inst={inst} size={40} /><span className="font-semibold text-white">{inst?.name ?? "Tutor Portal"}</span></div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Welcome back</h2>
          <p className="mt-1 text-sm text-white/45">Sign in with the username your institution gave you.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="label" htmlFor="u">Username</label>
              <div className="relative"><User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                <input id="u" className="input pl-10" value={username} onChange={(e) => { setU(e.target.value); setError(""); }} autoComplete="username" autoFocus placeholder="your.username" /></div>
            </div>
            <div>
              <label className="label" htmlFor="p">Password</label>
              <div className="relative"><Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                <input id="p" type={show ? "text" : "password"} className="input px-10" value={password} onChange={(e) => { setP(e.target.value); setError(""); }} autoComplete="current-password" placeholder="••••••••" />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white" aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            </div>
            {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">{error}</p>}
            <Button type="submit" className="w-full" disabled={!username || !password || loading}>
              {loading ? "Signing in..." : <>Sign in <ArrowRight size={16} /></>}
            </Button>
          </form>

          {/* Demo buttons only prefill the form. Replace with real backend users or delete this block. */}
          <div className="mt-10 rounded-2xl border border-dashed border-white/10 p-4">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-white/30">Demo accounts</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO.map((d) => (
                <button key={d.u} type="button" onClick={() => { setU(d.u); setP(d.p); setError(""); }} className="rounded-lg bg-white/[0.04] px-3 py-2 text-left text-xs text-white/60 transition hover:bg-white/10 hover:text-white">{d.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
