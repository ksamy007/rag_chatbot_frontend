/**
 * Mock backend, persisted in localStorage so the whole portal is clickable without a server.
 * Every export here maps to one REST call in the real backend (see README "Connecting your backend").
 * Replace the bodies with fetch() calls and keep the signatures.
 */
import type { ChatMessage, Doc, Institution, QueryLog, Role, Ticket, User } from "./types";

interface State {
  institutions: Institution[];
  users: User[];
  docs: Doc[];
  queries: QueryLog[];
  tickets: Ticket[];
  messages: ChatMessage[];
}

const KEY = "tutorportal.db.v1";
const SESSION = "tutorportal.session.v1";
const DAY = 86_400_000;
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);

/* ---------------------------------- seed ---------------------------------- */
function seed(): State {
  const now = Date.now();
  const i1 = "inst_bright", i2 = "inst_apex";
  const institutions: Institution[] = [
    { id: i1, slug: "bright-minds", name: "Bright Minds Tuition", tagline: "Learn it. Own it.", color: "139 92 246", subjects: ["Mathematics", "Physics", "Chemistry"], active: true, createdAt: now - 90 * DAY },
    { id: i2, slug: "apex-academy", name: "Apex Academy", tagline: "Reach the summit.", color: "20 184 166", subjects: ["Biology", "English", "Mathematics"], active: true, createdAt: now - 40 * DAY },
  ];
  const u = (id: string, instId: string | null, role: Role, name: string, username: string, password: string, subjects: string[] = [], active = true): User =>
    ({ id, instId, role, name, username, password, active, subjects, createdAt: now - 30 * DAY });
  const users: User[] = [
    u("u_super", null, "superadmin", "Platform Admin", "admin", "admin123"),
    u("u_ba", i1, "inst_admin", "Bright Minds Admin", "brightadmin", "bright123"),
    u("u_aa", i2, "inst_admin", "Apex Admin", "apexadmin", "apex123"),
    u("u_t1", i1, "tutor", "Ms. Rao", "tutor1", "tutor123", ["Mathematics", "Physics"]),
    u("u_t2", i1, "tutor", "Mr. Daniel", "tutor2", "tutor123", ["Chemistry"]),
    u("u_t3", i2, "tutor", "Dr. Meera", "tutor3", "tutor123", ["Biology", "English"]),
    u("u_s1", i1, "student", "Aarav Shah", "aarav", "student123", ["Mathematics", "Physics"]),
    u("u_s2", i1, "student", "Diya Menon", "diya", "student123", ["Mathematics", "Chemistry"]),
    u("u_s3", i1, "student", "Kabir Singh", "kabir", "student123", ["Physics"], false),
    u("u_s4", i2, "student", "Isha Patel", "isha", "student123", ["Biology", "English"]),
  ];
  const d = (id: string, instId: string, tutorId: string, subject: string, name: string, content: string): Doc =>
    ({ id, instId, tutorId, subject, name, content, size: content.length * 40, uploadedAt: now - 12 * DAY });
  const docs: Doc[] = [
    d("d1", i1, "u_t1", "Mathematics", "Quadratic Equations.pdf",
      "A quadratic equation has the form ax^2 + bx + c = 0 where a is not zero. The quadratic formula gives the roots: x = (-b ± sqrt(b^2 - 4ac)) / 2a. The discriminant b^2 - 4ac tells you the nature of the roots. If the discriminant is positive there are two distinct real roots. If the discriminant is zero there is one repeated root. If the discriminant is negative the roots are complex."),
    d("d2", i1, "u_t1", "Mathematics", "Trigonometry Basics.pdf",
      "Sine is opposite over hypotenuse. Cosine is adjacent over hypotenuse. Tangent is opposite over adjacent. The identity sin^2 x + cos^2 x = 1 holds for every angle x. Radians convert from degrees by multiplying by pi over 180."),
    d("d3", i1, "u_t1", "Physics", "Newton's Laws.pdf",
      "Newton's first law says an object stays at rest or in uniform motion unless acted on by a net force. Newton's second law states force equals mass times acceleration. Newton's third law says every action has an equal and opposite reaction. Momentum is mass times velocity and is conserved in a closed system."),
    d("d4", i1, "u_t2", "Chemistry", "Periodic Table Trends.pdf",
      "Atomic radius decreases across a period and increases down a group. Electronegativity increases across a period and decreases down a group. Ionisation energy increases across a period because nuclear charge grows."),
    d("d5", i2, "u_t3", "Biology", "Cell Structure.pdf",
      "The mitochondria is the powerhouse of the cell and produces ATP through respiration. The nucleus contains DNA and controls cell activity. Ribosomes make proteins. Chloroplasts in plant cells carry out photosynthesis."),
  ];
  const queries: QueryLog[] = [];
  const qs: [string, string, string, string, boolean][] = [
    ["u_s1", "Mathematics", "Quadratic Equations.pdf", "How do I use the quadratic formula?", true],
    ["u_s1", "Mathematics", "Quadratic Equations.pdf", "What does the discriminant tell me?", true],
    ["u_s1", "Mathematics", "Outside syllabus", "What is integration by parts?", false],
    ["u_s1", "Physics", "Newton's Laws.pdf", "State Newton's second law", true],
    ["u_s2", "Mathematics", "Trigonometry Basics.pdf", "What is sin squared plus cos squared?", true],
    ["u_s2", "Mathematics", "Outside syllabus", "Explain limits and continuity", false],
    ["u_s2", "Mathematics", "Outside syllabus", "How do derivatives work?", false],
    ["u_s2", "Chemistry", "Periodic Table Trends.pdf", "How does electronegativity change across a period?", true],
    ["u_s1", "Physics", "Newton's Laws.pdf", "What is conservation of momentum?", true],
    ["u_s2", "Mathematics", "Quadratic Equations.pdf", "When are roots complex?", true],
  ];
  qs.forEach(([studentId, subject, topic, question, answered], i) =>
    queries.push({ id: "q" + i, instId: i1, studentId, subject, topic, question, answered, at: now - (i % 7) * DAY - i * 3_600_000 }));
  const tickets: Ticket[] = [
    { id: "t1", instId: i1, studentId: "u_s1", tutorId: "u_t1", subject: "Mathematics", question: "What is integration by parts?", status: "open", createdAt: now - 2 * 3_600_000 },
    { id: "t2", instId: i1, studentId: "u_s2", tutorId: "u_t1", subject: "Mathematics", question: "How do derivatives work?", status: "open", createdAt: now - 26 * 3_600_000 },
  ];
  return { institutions, users, docs, queries, tickets, messages: [] };
}

/* ------------------------------ store plumbing ----------------------------- */
let cache: State | null = null;
let version = 0;
const listeners = new Set<() => void>();

function load(): State {
  if (cache) return cache;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { cache = JSON.parse(raw) as State; return cache; }
    } catch { /* fall through to seed */ }
  }
  cache = seed();
  persist();
  return cache;
}
function persist() {
  try { if (typeof window !== "undefined" && cache) localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* quota */ }
}
function commit() { persist(); version++; listeners.forEach((l) => l()); }

export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getVersion = () => version;
export function resetDemoData() { cache = seed(); commit(); }

/* ---------------------------------- auth ----------------------------------- */
export function login(username: string, password: string): { user?: User; error?: string } {
  const s = load();
  const user = s.users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
  if (!user || user.password !== password) return { error: "Incorrect username or password." };
  if (!user.active) return { error: "This account has been deactivated. Contact your institution admin." };
  const inst = user.instId ? s.institutions.find((i) => i.id === user.instId) : null;
  if (inst && !inst.active) return { error: "Your institution is currently suspended." };
  localStorage.setItem(SESSION, user.id);
  commit();
  return { user };
}
export function logout() { localStorage.removeItem(SESSION); localStorage.removeItem(TOKEN); commit(); }
export const signOut = logout;
export function currentUser(): User | null {
  if (typeof window === "undefined") return null;
  const id = localStorage.getItem(SESSION);
  if (id?.startsWith("api_") && !apiToken()) return null; // backend JWT missing or expired
  const u = id ? load().users.find((x) => x.id === id) : undefined;
  return u && u.active ? u : null;
}

/* ------------------------- backend (real API) session ---------------------- */
const TOKEN = "tutorportal.token.v1";

/** JWT for the real backend, or null when missing/expired. */
export function apiToken(): string | null {
  if (typeof window === "undefined") return null;
  const t = localStorage.getItem(TOKEN);
  if (!t) return null;
  try {
    const b64 = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(b64)) as { exp?: number };
    if (exp && exp * 1000 < Date.now()) return null;
  } catch { return null; }
  return t;
}

/** Store the backend token and keep a local copy of the user so the rest of the portal works unchanged. */
export function signInApiUser(token: string, user: User) {
  const s = load();
  const existing = s.users.find((u) => u.id === user.id);
  if (existing) Object.assign(existing, { role: user.role, name: user.name, username: user.username, instId: user.instId, subjects: user.subjects, active: true });
  else s.users.push(user);
  localStorage.setItem(TOKEN, token);
  localStorage.setItem(SESSION, user.id);
  commit();
}

/* ------------------------------- institutions ------------------------------ */
export const listInstitutions = () => load().institutions;
export const getInstitution = (id: string | null | undefined) => load().institutions.find((i) => i.id === id);
export const getInstitutionBySlug = (slug: string) => load().institutions.find((i) => i.slug === slug);

export function createInstitution(p: { name: string; slug: string; color: string; subjects: string[]; adminName: string; adminUsername: string; adminPassword: string }): string | null {
  const s = load();
  if (s.institutions.some((i) => i.slug === p.slug)) return "That slug is already taken.";
  if (s.users.some((x) => x.username.toLowerCase() === p.adminUsername.toLowerCase())) return "That admin username is already taken.";
  const id = "inst_" + uid();
  s.institutions.push({ id, slug: p.slug, name: p.name, tagline: "", color: p.color, subjects: p.subjects, active: true, createdAt: Date.now() });
  s.users.push({ id: uid(), instId: id, role: "inst_admin", name: p.adminName, username: p.adminUsername, password: p.adminPassword, active: true, subjects: [], createdAt: Date.now() });
  commit();
  return null;
}
export function updateInstitution(id: string, patch: Partial<Institution>) {
  const i = load().institutions.find((x) => x.id === id);
  if (i) { Object.assign(i, patch); commit(); }
}
export function deleteInstitution(id: string) {
  const s = load();
  s.institutions = s.institutions.filter((i) => i.id !== id);
  s.users = s.users.filter((r) => r.instId !== id);
  s.docs = s.docs.filter((r) => r.instId !== id);
  s.queries = s.queries.filter((r) => r.instId !== id);
  s.tickets = s.tickets.filter((r) => r.instId !== id);
  s.messages = s.messages.filter((m) => s.users.some((u) => u.id === m.studentId));
  commit();
}

/* ----------------------------------- users --------------------------------- */
export const listUsers = (instId?: string | null) => load().users.filter((u) => u.role !== "superadmin" && (!instId || u.instId === instId));
export const getUser = (id: string) => load().users.find((u) => u.id === id);

export function createUser(p: { instId: string; role: "tutor" | "student"; name: string; username: string; password: string; subjects: string[] }): string | null {
  const s = load();
  if (s.users.some((x) => x.username.toLowerCase() === p.username.toLowerCase())) return "That username is already taken.";
  s.users.push({ id: uid(), active: true, createdAt: Date.now(), ...p });
  commit();
  return null;
}
export function updateUser(id: string, patch: Partial<User>) {
  const u = load().users.find((x) => x.id === id);
  if (u) { Object.assign(u, patch); commit(); }
}
export function deleteUser(id: string) {
  const s = load();
  s.users = s.users.filter((u) => u.id !== id);
  s.messages = s.messages.filter((m) => m.studentId !== id);
  commit();
}

/* ---------------------------------- documents ------------------------------ */
export const listDocs = (instId: string, tutorId?: string) => load().docs.filter((d) => d.instId === instId && (!tutorId || d.tutorId === tutorId));
export function addDoc(p: Omit<Doc, "id" | "uploadedAt">, resolveTicketId?: string) {
  const s = load();
  const doc: Doc = { ...p, id: uid(), uploadedAt: Date.now() };
  s.docs.push(doc);
  if (resolveTicketId) resolveTicket(resolveTicketId, `I've added "${doc.name}" to the course materials. Ask your question again and I'll be able to help.`, "document");
  commit();
}
export function deleteDoc(id: string) { const s = load(); s.docs = s.docs.filter((d) => d.id !== id); commit(); }

/* --------------------------------- tickets --------------------------------- */
export const listTickets = (instId: string, tutorId?: string) =>
  load().tickets.filter((t) => t.instId === instId && (!tutorId || !t.tutorId || t.tutorId === tutorId)).sort((a, b) => b.createdAt - a.createdAt);
export const listStudentTickets = (studentId: string) => load().tickets.filter((t) => t.studentId === studentId);

function resolveTicket(id: string, text: string, by: "answer" | "document") {
  const s = load();
  const t = s.tickets.find((x) => x.id === id);
  if (!t) return;
  t.status = "resolved"; t.answer = text; t.resolvedBy = by;
  s.messages.push({ id: uid(), studentId: t.studentId, subject: t.subject, from: "tutor", text, ticketId: t.id, at: Date.now() });
}
export function answerTicket(id: string, text: string) { resolveTicket(id, text, "answer"); commit(); }

/* ------------------------------ queries / analytics ------------------------ */
export const listQueries = (instId: string, tutorSubjects?: string[]) =>
  load().queries.filter((q) => q.instId === instId && (!tutorSubjects || tutorSubjects.includes(q.subject)));

/* ------------------------------------ chat --------------------------------- */
export const listMessages = (studentId: string, subject: string) =>
  load().messages.filter((m) => m.studentId === studentId && m.subject === subject).sort((a, b) => a.at - b.at);

const STOP = new Set("a an the is are was were be to of in on for and or what how why when who which do does did can i me my you your it its this that with as at by from about explain tell give state define please".split(" "));
const tokens = (t: string) => t.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));

/** Mock RAG: sentence overlap against the subject's documents. The real backend does vector search. */
export function ask(student: User, subject: string, question: string) {
  const s = load();
  const q = new Set(tokens(question));
  let best = { score: 0, doc: null as Doc | null, text: "" };
  for (const doc of s.docs.filter((d) => d.instId === student.instId && d.subject === subject)) {
    const sentences = doc.content.split(/(?<=[.!?])\s+/);
    sentences.forEach((sen, i) => {
      const score = tokens(sen).filter((w) => q.has(w)).length;
      if (score > best.score) best = { score, doc, text: [sen, sentences[i + 1]].filter(Boolean).join(" ") };
    });
  }
  const answered = best.doc !== null && (best.score >= 2 || (q.size === 1 && best.score === 1));
  recordExchange(student, subject, question, { answered, text: best.text, source: best.doc?.name });
}

/**
 * Save one question + answer to the chat history and analytics.
 * Unanswered questions become a ticket for the tutor. Used by mock mode and the real backend.
 */
export function recordExchange(student: User, subject: string, question: string, r: { answered: boolean; text: string; source?: string }) {
  const s = load();
  const now = Date.now();
  s.messages.push({ id: uid(), studentId: student.id, subject, from: "student", text: question, at: now });
  const topic = r.answered && r.source ? r.source : r.answered ? subject : "Outside syllabus";
  s.queries.push({ id: uid(), instId: student.instId!, studentId: student.id, subject, question, topic, answered: r.answered, at: now });

  if (r.answered) {
    s.messages.push({ id: uid(), studentId: student.id, subject, from: "bot", text: r.text, source: r.source, at: now + 1 });
  } else {
    // Backend users: leave the ticket unassigned so every tutor in the institution sees it.
    const tutor = student.id.startsWith("api_") ? undefined
      : s.users.find((u) => u.role === "tutor" && u.instId === student.instId && u.active && u.subjects.includes(subject));
    const ticket: Ticket = { id: uid(), instId: student.instId!, studentId: student.id, tutorId: tutor?.id, subject, question, status: "open", createdAt: now };
    s.tickets.push(ticket);
    s.messages.push({
      id: uid(), studentId: student.id, subject, from: "bot", ticketId: ticket.id, at: now + 1,
      text: `I couldn't find this in your ${subject} materials, so I've sent your question to ${tutor ? tutor.name : "your tutor"}. You'll get their reply right here.`,
    });
  }
  commit();
}
