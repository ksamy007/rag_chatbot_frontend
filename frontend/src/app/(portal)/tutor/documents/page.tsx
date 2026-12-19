"use client";
import { FileText, Trash2, UploadCloud } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/ui";
import { useDbVersion, useSession } from "@/lib/hooks";
import { apiUpload, BACKEND } from "@/lib/api";
import { addDoc, deleteDoc, listDocs } from "@/lib/mock-db";
import { cn, fmtSize, readDocText, subjectStyle, timeAgo } from "@/lib/util";

export default function DocumentsPage() {
  const { user } = useSession();
  const v = useDbVersion();
  const [subject, setSubject] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const docs = useMemo(() => (user?.instId ? listDocs(user.instId, user.id) : []), [user, v]);
  if (!user?.instId) return null;
  const active = subject || user.subjects[0];

  async function upload(files: FileList | null) {
    if (!files || !user?.instId || busy) return;
    setBusy(true); setError("");
    try {
      for (const f of Array.from(files)) {
        // Real backend: POST /upload (multipart). The backend stores and indexes the file.
        const remoteName = BACKEND ? await apiUpload(f) : undefined;
        addDoc({ instId: user.instId, tutorId: user.id, subject: active, name: f.name, size: f.size, content: BACKEND ? "" : await readDocText(f), remoteName });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Documents" sub="Anything you upload here becomes the knowledge your students' chatbot answers from." />
      <Card className="mb-6 p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2"><span className="mr-1 text-sm text-white/50">Upload to:</span>
          {user.subjects.map((s) => <button key={s} onClick={() => setSubject(s)} className={cn("rounded-full border px-4 py-1.5 text-sm transition", s === active ? "border-brand bg-brand/20 text-white" : "border-white/10 text-white/50 hover:text-white")}>{subjectStyle(s).emoji} {s}</button>)}
        </div>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
          onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
          className={cn("flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition", drag ? "border-brand bg-brand/10" : "border-white/10 hover:border-white/25 hover:bg-white/[0.02]")}>
          <UploadCloud size={32} className="mb-3 text-brand" />
          <p className="font-medium text-white">{busy ? "Uploading…" : "Drop files here or click to browse"}</p>
          <p className="mt-1 text-xs text-white/40">PDF, DOCX, TXT · goes to {active}</p>
          <input ref={input} type="file" multiple accept=".pdf,.doc,.docx,.txt,.md" className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">{error}</p>}
        {BACKEND && <p className="mt-3 text-xs text-white/35">Removing a document here only hides it from this list; the backend has no delete endpoint yet.</p>}
      </Card>

      <Card>
        {docs.length === 0 ? <Empty icon={<FileText />} title="No documents yet" sub="Upload your first notes so students can start asking questions." /> : (
          <div className="divide-y divide-white/[0.05]">
            {docs.map((d) => (
              <div key={d.id} className="flex items-center gap-4 px-5 py-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand"><FileText size={18} /></div>
                <div className="min-w-0 flex-1"><p className="truncate font-medium text-white">{d.name}</p><p className="text-xs text-white/40">{fmtSize(d.size)} · {timeAgo(d.uploadedAt)}</p></div>
                <Badge tone="brand">{d.subject}</Badge>
                <Button variant="danger" size="sm" onClick={() => deleteDoc(d.id)} aria-label={`Delete ${d.name}`}><Trash2 size={14} /></Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
