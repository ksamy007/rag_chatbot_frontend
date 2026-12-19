"use client";
import { CheckCircle2, FileUp, Inbox, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar, Badge, Button, Card, Empty, PageHeader } from "@/components/ui";
import { useDbVersion, useSession } from "@/lib/hooks";
import { apiUpload, BACKEND } from "@/lib/api";
import { addDoc, answerTicket, getUser, listTickets } from "@/lib/mock-db";
import type { Ticket } from "@/lib/types";
import { cn, readDocText, timeAgo } from "@/lib/util";

export default function TicketsPage() {
  const { user } = useSession();
  const v = useDbVersion();
  const [filter, setFilter] = useState<"open" | "resolved">("open");
  const tickets = useMemo(() => (user?.instId ? listTickets(user.instId, user.id) : []), [user, v]);
  if (!user) return null;
  const rows = tickets.filter((t) => t.status === filter);

  return (
    <>
      <PageHeader title="Tickets" sub="Questions your documents couldn't answer. Reply directly or upload the missing material." />
      <div className="mb-5 flex w-fit gap-1 rounded-xl bg-white/[0.04] p-1">
        {(["open", "resolved"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={cn("rounded-lg px-5 py-2 text-sm font-medium capitalize transition", filter === f ? "bg-white/10 text-white" : "text-white/50 hover:text-white")}>{f} ({tickets.filter((t) => t.status === f).length})</button>
        ))}
      </div>
      {rows.length === 0 ? <Card><Empty icon={<Inbox />} title={filter === "open" ? "Inbox zero" : "Nothing resolved yet"} sub={filter === "open" ? "No student is waiting on you." : undefined} /></Card> : (
        <div className="space-y-4">{rows.map((t) => <TicketCard key={t.id} t={t} tutorId={user.id} />)}</div>
      )}
    </>
  );
}

function TicketCard({ t, tutorId }: { t: Ticket; tutorId: string }) {
  const student = getUser(t.studentId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = t.status === "resolved";

  async function attach(file?: File) {
    if (!file || busy) return;
    setBusy(true); setError("");
    try {
      const remoteName = BACKEND ? await apiUpload(file) : undefined;
      addDoc({ instId: t.instId, tutorId, subject: t.subject, name: file.name, size: file.size, content: BACKEND ? "" : await readDocText(file), remoteName }, t.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <Avatar name={student?.name ?? "?"} size={38} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><span className="font-medium text-white">{student?.name ?? "Deleted student"}</span><Badge tone="brand">{t.subject}</Badge><span className="text-xs text-white/35">{timeAgo(t.createdAt)}</span></div>
          <p className="mt-2 rounded-xl bg-white/[0.04] px-4 py-3 text-white/90">“{t.question}”</p>
          {done ? (
            <p className="mt-3 flex items-start gap-2 text-sm text-emerald-300"><CheckCircle2 size={16} className="mt-0.5 shrink-0" /><span><span className="text-white/40">{t.resolvedBy === "document" ? "Resolved with a document: " : "You replied: "}</span>{t.answer}</span></p>
          ) : (
            <div className="mt-3 space-y-3">
              <textarea className="input min-h-[84px] resize-y" placeholder="Write your answer to the student…" value={text} onChange={(e) => setText(e.target.value)} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/[0.06] px-4 py-2 text-sm text-white hover:bg-white/10"><FileUp size={15} /> {busy ? "Uploading…" : "Upload a document instead"}
                  <input type="file" accept=".pdf,.doc,.docx,.txt,.md" className="hidden" onChange={(e) => attach(e.target.files?.[0])} /></label>
                <Button disabled={!text.trim()} onClick={() => answerTicket(t.id, text.trim())}><Send size={15} /> Send answer</Button>
              </div>
              {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">{error}</p>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
