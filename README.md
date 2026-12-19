# Tutor Portal (frontend)

Next.js 14 (App Router) + TypeScript + Tailwind, dark mode, served behind nginx.

## Run it (needs Node 20+)
```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```
It runs on **mock data in your browser (localStorage)**, so no backend is needed to click through everything.
Demo logins are on the login page. Passwords: admin/admin123, brightadmin/bright123, tutor1/tutor123, aarav/student123.
To reset the demo data, clear the site's localStorage.

Production: `docker compose up --build` (nginx on :80 → Next.js, `/api/` → your backend).

## Run locally with the real backend
Two terminals, two ports. The browser only talks to the frontend (`:3000`); Next.js forwards `/api/*` to the backend (`:8000`).

```bash
# 1) backend (FastAPI)  ->  http://127.0.0.1:8000   (docs: /docs)
cd chatbot_proj
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# 2) frontend (Next.js) ->  http://localhost:3000
cd frontend
npm install
npm run dev
```
`frontend/.env.local` sets `NEXT_PUBLIC_API_URL=/api` and `BACKEND_URL=http://127.0.0.1:8000`. Restart `npm run dev` after editing it.
Empty `NEXT_PUBLIC_API_URL` = mock mode again.

Create test users once (e.g. in http://127.0.0.1:8000/docs → `POST /auth/register`):
`{"username":"tutor","password":"tutor123","role":"admin"}` (Tutor portal: upload) and `{"username":"student","password":"student123","role":"user"}` (Student portal: chat).

| Frontend action | Backend call |
|---|---|
| Sign in | `POST /auth/token` (form) → `GET /users/me` |
| Tutor → Documents upload / ticket "upload a document" | `POST /upload` (multipart, role `admin`) |
| Student chat | `POST /query` `{question, pdf_file, top_k}` (role `user`) |

Institutions, tickets and tutor insights still use the in-browser mock data (the backend has no endpoints for them yet); backend users are placed in the `inst_bright` institution.

**Lightsail later:** `docker compose up --build`; nginx serves the frontend and proxies `/api/` → `backend:8000`, so the same `/api` URL works with no code change.

## Roles
| Role | Lands on | Can do |
|---|---|---|
| Platform admin | `/admin` | Create/suspend/delete institutions, open any institution to manage users and branding |
| Institution admin | `/manage` | Create tutors & students (no self sign-up), activate/deactivate/remove, upload logo, pick colour, set subjects |
| Tutor | `/tutor` | Insights per student/topic, upload documents per subject, answer tickets or upload the missing document |
| Student | `/student` | Pick a subject, chat; unanswered questions become tickets to the tutor and the reply arrives in the same chat |

## Multi-tenant branding
Logo, name, tagline and colour are stored per institution; the colour is applied as a `--brand` CSS variable, so all buttons/accents re-theme per tenant.
The login page picks the tenant from `?inst=bright-minds` today, or from the subdomain (`tuition-a.portal.example.com`) behind the wildcard nginx server block.

## Connecting your backend
Everything the UI reads/writes goes through `src/lib/mock-db.ts`. Each export is one backend call:

| mock-db function | Suggested endpoint |
|---|---|
| `login / logout` | `POST /auth/login`, `POST /auth/logout` |
| `listInstitutions / create / update / delete` | `/institutions` CRUD |
| `listUsers / createUser / updateUser / deleteUser` | `/institutions/{id}/users` CRUD (`active` = activate/deactivate) |
| `listDocs / addDoc / deleteDoc` | `POST /documents` (multipart: file, subject) — your existing upload |
| `ask` | `POST /chat` `{subject, question}` → `{answer, sources[], escalated, ticket_id?}` |
| `listTickets / answerTicket` | `/tickets`, `POST /tickets/{id}/answer` (or attach a document) |
| `listQueries` | `GET /analytics/queries` (tutor insights are computed client-side from this) |

Notes for the swap:
- Make these async and load them with React Query/SWR; the pages currently use sync `useMemo` reads.
- **Auth:** mock mode keeps a user id in localStorage. For real use, issue a JWT (or session) from the backend in an **httpOnly cookie**; don't keep tokens in localStorage. Put the `role` and `inst_id` in the token and enforce them **on the backend**. The client-side role guard in `AppShell.tsx` is only for UX.
- Passwords exist in mock data only. The backend must hash them (argon2/bcrypt) and never return them.
- The escalation rule (answer not found in documents → ticket) lives server-side in the real system; mock mode fakes it with keyword overlap.
- Logos: upload to object storage and store the URL, rather than a data URL.

## Do you need Figma?
No. The design system is in `tailwind.config.ts` + `globals.css` + `components/ui.tsx`. Use Figma only if a designer wants to iterate visually.
