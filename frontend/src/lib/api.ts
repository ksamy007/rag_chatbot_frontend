/**
 * Real backend client (FastAPI RAG backend, chatbot_proj/main.py).
 *
 * The browser always calls `${API_URL}/...`  (default "/api").
 *  - Local dev:  next.config.mjs rewrites /api/* -> BACKEND_URL (http://localhost:8000)
 *  - Lightsail:  nginx proxies /api/* -> backend:8000 (see nginx/nginx.conf)
 * So the frontend code is identical in both places and there are no CORS issues.
 *
 * Backend endpoints used:
 *   POST /auth/token   form(username, password)            -> { access_token, token_type }
 *   GET  /users/me     Bearer                               -> { id, username, role }
 *   POST /auth/register { username, password, role }        -> { message, username, role }
 *   POST /upload       Bearer, multipart(file)  role=admin  -> { message, filename }
 *   POST /query        Bearer, { question, pdf_file, top_k } role=user -> { question, pdf_file, answer }
 *
 * Leave NEXT_PUBLIC_API_URL empty to run purely on the in-browser mock data instead.
 */
import { apiToken, getInstitution, recordExchange, signInApiUser, signOut } from "./mock-db";
import type { Role, User } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const BACKEND = API_URL !== "";

/** Every backend user is placed in this institution (the backend has no institutions yet). */
export const DEFAULT_INST = process.env.NEXT_PUBLIC_DEFAULT_INST_ID || "inst_bright";

/** Backend roles -> portal roles. Backend: "admin" may upload, "user" may query. */
export function mapRole(r: string): Role {
  const role = (r || "").toLowerCase();
  if (role === "admin") return "tutor";
  if (role === "user") return "student";
  if (["superadmin", "inst_admin", "tutor", "student"].includes(role)) return role as Role;
  return "student";
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function detail(data: unknown, fallback: string): string {
  const d = (data as { detail?: unknown })?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x?.msg ?? JSON.stringify(x)).join("; "); // FastAPI 422
  return fallback;
}

async function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (auth) {
    const t = apiToken();
    if (!t) { signOut(); throw new ApiError(401, "Your session has expired. Please sign in again."); }
    headers.set("Authorization", `Bearer ${t}`);
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Can't reach the backend. Is it running on port 8000?");
  }
  const text = await res.text();
  let data: unknown = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* plain-text error page */ }

  if (!res.ok) {
    if (res.status === 401 && auth) { signOut(); throw new ApiError(401, "Your session has expired. Please sign in again."); }
    if (res.status === 403) throw new ApiError(403, detail(data, "Your account isn't allowed to do this."));
    if (res.status >= 500 && typeof data === "string") throw new ApiError(res.status, "The backend hit an error. Check the backend terminal for details.");
    throw new ApiError(res.status, detail(data, `Request failed (${res.status})`));
  }
  return data as T;
}

/* ---------------------------------- auth ----------------------------------- */
export async function apiLogin(username: string, password: string): Promise<User> {
  const body = new URLSearchParams({ username: username.trim(), password }); // OAuth2PasswordRequestForm
  const tok = await request<{ access_token: string }>("/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  }, false).catch((e: ApiError) => {
    throw e.status === 401 ? new ApiError(401, "Incorrect username or password.") : e;
  });

  const me = await request<{ id: number; username: string; role: string }>("/users/me", {
    headers: { Authorization: `Bearer ${tok.access_token}` },
  }, false);

  const inst = getInstitution(DEFAULT_INST);
  const user: User = {
    id: `api_${me.id}`,
    instId: DEFAULT_INST,
    role: mapRole(me.role),
    name: me.username,
    username: me.username,
    password: "",
    active: true,
    subjects: inst?.subjects ?? [],
    createdAt: Date.now(),
  };
  signInApiUser(tok.access_token, user);
  return user;
}

/** Create a backend account. Backend role "admin" = tutor (upload), "user" = student (chat). */
export async function apiRegister(username: string, password: string, role: "admin" | "user") {
  return request<{ username: string; role: string }>("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: username.trim(), password, role }),
  }, false);
}

/* -------------------------------- documents -------------------------------- */
export async function apiUpload(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const r = await request<{ filename: string }>("/upload", { method: "POST", body: fd });
  return r.filename; // name the backend stored it under
}

/* ----------------------------------- chat ---------------------------------- */
const NOT_FOUND = /not available in the uploaded pdf|does not contain (enough information|search string)/i;

/** pdf_file: the stored backend filename of the subject's latest document ("" if none). sourceName: shown under the answer. */
export async function apiAsk(student: User, subject: string, question: string, pdfFile: string, sourceName?: string) {
  const r = await request<{ answer: string }>("/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, pdf_file: pdfFile, top_k: 9 }),
  });
  const answer = (r.answer ?? "").trim();
  const answered = !!answer && !NOT_FOUND.test(answer);
  recordExchange(student, subject, question, { answered, text: answer, source: answered ? sourceName : undefined });
}
