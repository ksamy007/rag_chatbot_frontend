"use client";
import { ArrowLeft, ArrowUp, BookMarked, GraduationCap, Sparkles, Ticket } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDbVersion, useSession } from "@/lib/hooks";
import { apiAsk, BACKEND } from "@/lib/api";
import { ask, listDocs, listMessages } from "@/lib/mock-db";
import { cn, subjectStyle, timeAgo } from "@/lib/util";

const SUGGEST: Record<string, string[]> = {
  Mathematics: ["How do I use the quadratic formula?", "What does the discriminant tell me?", "What is sin² + cos²?"],
  Physics: ["State Newton's second law", "What is conservation of momentum?"],
  Chemistry: ["How does electronegativity change across a period?"],
  Biology: ["What does the mitochondria do?", "Which organelle makes proteins?"],
};

export default function ChatPage() {
  const params = useParams<{ subject: string }>();
  const subject = decodeURIComponent(params.subject);
  const { user } = useSession();
  const v = useDbVersion();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const msgs = useMemo(() => (user ? listMessages(user.id, subject) : []), [user, subject, v]);
  const st = subjectStyle(subject);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, pending]);
  if (!user) return null;
  if (!user.subjects.includes(subject)) return <p className="text-white/50">You&apos;re not enrolled in {subject}.</p>;

  function send(q: string) {
    const question = q.trim();
    if (!question || pending || !user) return;
    setText(""); setPending(question); setError("");
    if (!BACKEND) {
      // Mock mode: short delay so the "thinking" state is visible.
      setTimeout(() => { ask(user, subject, question); setPending(null); }, 900);
      return;
    }
    // Real backend: POST /query. pdf_file = latest document uploaded to the backend for this subject.
    const latest = user.instId ? listDocs(user.instId).filter((d) => d.subject === subject && d.remoteName).sort((a, b) => b.uploadedAt - a.uploadedAt)[0] : undefined;
    apiAsk(user, subject, question, latest?.remoteName ?? "", latest?.name)
      .catch((e: Error) => { setError(e.message); setText(question); })
      .finally(() => setPending(null));
  }

  return (
    <div className="flex h-[calc(100dvh-9rem)] flex-col overflow-hidden rounded-3xl border border-white/[0.07] bg-ink-900/50 lg:h-[calc(100vh-4rem)]">
      <header className="flex items-center gap-3 border-b border-white/[0.06] bg-ink-950/60 px-5 py-4 backdrop-blur">
        <Link href="/student" className="rounded-xl p-2 text-white/50 hover:bg-white/5 hover:text-white" aria-label="Back to subjects"><ArrowLeft size={18} /></Link>
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand/15 text-xl">{st.emoji}</div>
        <div><h1 className="font-semibold text-white">{subject}</h1><p className="flex items-center gap-1.5 text-xs text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Answers from your tutor&apos;s notes</p></div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-5">
          {msgs.length === 0 && !pending && (
            <div className="animate-rise py-10 text-center">
              <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-brand/40 to-brand/10 text-4xl shadow-2xl shadow-brand/20">{st.emoji}</div>
              <h2 className="text-2xl font-semibold text-white">Ask me anything about {subject}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-white/45">I answer from your tutor&apos;s materials. If I don&apos;t know, I&apos;ll ask your tutor for you — no question is too small.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-2.5">
                {(SUGGEST[subject] ?? []).map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white/70 transition hover:border-brand/50 hover:bg-brand/10 hover:text-white">{s}</button>)}
              </div>
            </div>
          )}

          {msgs.map((m) => <Bubble key={m.id} m={m} />)}
          {pending && (<>
            <Bubble m={{ id: "p", from: "student", text: pending, at: Date.now() }} />
            <div className="flex items-center gap-3"><Avatar kind="bot" /><div className="flex gap-1 rounded-2xl rounded-tl-md bg-white/[0.06] px-4 py-3.5">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-blink rounded-full bg-white/60" style={{ animationDelay: `${i * 0.2}s` }} />)}</div></div>
          </>)}
          <div ref={end} />
        </div>
      </div>

      {error && <p role="alert" className="mx-4 mb-2 rounded-xl bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300 sm:mx-8">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="border-t border-white/[0.06] bg-ink-950/60 px-4 py-4 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-white/10 bg-ink-800 p-2 pl-5 transition focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/10">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Ask a question about ${subject}…`} aria-label="Your question" className="flex-1 bg-transparent py-2 text-white outline-none placeholder:text-white/30" />
          <button disabled={!text.trim() || !!pending} aria-label="Send" className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-white shadow-lg shadow-brand/30 transition hover:brightness-110 disabled:opacity-30"><ArrowUp size={18} /></button>
        </div>
      </form>
    </div>
  );
}

function Avatar({ kind }: { kind: "bot" | "tutor" }) {
  return <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-white", kind === "tutor" ? "bg-emerald-500" : "bg-gradient-to-br from-brand to-brand/50")}>{kind === "tutor" ? <GraduationCap size={18} /> : <Sparkles size={17} />}</div>;
}

function Bubble({ m }: { m: { from: "student" | "bot" | "tutor"; text: string; source?: string; ticketId?: string; at: number; id: string } }) {
  if (m.from === "student")
    return <div className="flex animate-rise justify-end"><p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-3 text-white shadow-lg shadow-brand/20 sm:max-w-[75%]">{m.text}</p></div>;
  const tutor = m.from === "tutor";
  return (
    <div className="flex animate-rise items-start gap-3">
      <Avatar kind={m.from} />
      <div className="max-w-[85%] sm:max-w-[75%]">
        {tutor && <p className="mb-1 text-xs font-medium text-emerald-300">Reply from your tutor · {timeAgo(m.at)}</p>}
        <div className={cn("rounded-2xl rounded-tl-md px-4 py-3 leading-relaxed", tutor ? "border border-emerald-500/30 bg-emerald-500/10 text-white" : "bg-white/[0.06] text-white/90")}>{m.text}</div>
        {m.source && <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2.5 py-1 text-xs text-white/50"><BookMarked size={12} /> {m.source.replace(/\.\w+$/, "")}</p>}
        {m.ticketId && !tutor && <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300"><Ticket size={12} /> Sent to your tutor</p>}
      </div>
    </div>
  );
}
