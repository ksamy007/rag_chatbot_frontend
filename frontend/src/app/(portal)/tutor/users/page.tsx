"use client";
import { useState } from "react";
import { Button, Card, Field, PageHeader } from "@/components/ui";
import { apiRegister, BACKEND } from "@/lib/api";
import { cn } from "@/lib/util";

const ROLES = [
  { value: "user", label: "Student" },
  { value: "admin", label: "Tutor" },
] as const;

export default function UsersPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");

  if (!BACKEND) return <p className="text-white/50">This page needs the backend.</p>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(""); setCreated("");
    if (!username.trim() || password.length < 6) return setError("Enter a username and a password of at least 6 characters.");
    setSaving(true);
    try {
      const r = await apiRegister(username, password, role);
      setCreated(`Created ${ROLES.find((x) => x.value === r.role)?.label.toLowerCase() ?? r.role} "${r.username}". They can sign in now.`);
      setUsername(""); setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Users" sub="Create sign-in accounts for students and tutors." />
      <Card className="max-w-lg p-6">
        <form onSubmit={submit} className="space-y-4">
          <div className="flex gap-2">
            {ROLES.map((r) => (
              <button type="button" key={r.value} onClick={() => setRole(r.value)} aria-pressed={role === r.value}
                className={cn("rounded-full border px-4 py-1.5 text-sm transition", role === r.value ? "border-brand bg-brand/20 text-white" : "border-white/10 text-white/50 hover:text-white")}>{r.label}</button>
            ))}
          </div>
          <Field label="Username"><input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" /></Field>
          <Field label="Password"><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={72} /></Field>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          {created && <p role="status" className="text-sm text-emerald-300">{created}</p>}
          <Button type="submit" disabled={saving}>{saving ? "Creating..." : "Create user"}</Button>
        </form>
      </Card>
    </>
  );
}
