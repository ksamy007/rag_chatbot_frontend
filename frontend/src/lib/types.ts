export type Role = "superadmin" | "inst_admin" | "tutor" | "student";

export interface Institution {
  id: string;
  slug: string;          // used for subdomain / ?inst= on the login page
  name: string;
  tagline: string;
  logo?: string;         // data URL in mock mode, URL in real mode
  color: string;         // "r g b" triplet, e.g. "139 92 246"
  subjects: string[];
  active: boolean;
  createdAt: number;
}

export interface User {
  id: string;
  instId: string | null; // null for superadmin
  role: Role;
  name: string;
  username: string;
  password: string;      // mock only. Real backend: never sent to the client.
  active: boolean;
  subjects: string[];
  createdAt: number;
}

export interface Doc {
  id: string;
  instId: string;
  tutorId: string;
  subject: string;
  name: string;
  size: number;
  content: string;       // mock retrieval text. Real backend: chunks live in the vector store.
  remoteName?: string;   // filename the real backend stored it under (POST /upload)
  uploadedAt: number;
}

export interface QueryLog {
  id: string;
  instId: string;
  studentId: string;
  subject: string;
  question: string;
  topic: string;
  answered: boolean;
  at: number;
}

export interface Ticket {
  id: string;
  instId: string;
  studentId: string;
  tutorId?: string;
  subject: string;
  question: string;
  status: "open" | "resolved";
  answer?: string;
  resolvedBy?: "answer" | "document";
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  studentId: string;
  subject: string;
  from: "student" | "bot" | "tutor";
  text: string;
  source?: string;
  ticketId?: string;
  at: number;
}
