# POPCORN

A campus-friendly programming practice platform where students write and run
code in a sandbox, submit solutions against hidden tests, and receive
beginner-friendly feedback that explains **why** something failed and **how** to
fix it. Repeated mistakes feed a personalized learning plan instead of a single
score. Instructors get class-wide analytics and lightweight content admin tools.

Built with **Next.js 15 (App Router)**, **React 19**, **FastAPI**, **Pydantic v2**,
**SQLAlchemy 2.0**, **PostgreSQL 16**, **Redis 7**, **Docker**, **Tailwind CSS**,
and **Monaco**.

---

## Features

### For students

- **Dashboard** — solved/attempted counts, acceptance rate, streaks, 14-day
  activity chart, topic performance, weak topics, and next actions.
- **Practice problems** — searchable/filterable catalogue with difficulty,
  topic, tags, solved state, and sample tests.
- **Code workspace** — split-pane Monaco editor + output console, six languages,
  per-language draft caching, custom stdin, `Ctrl/Cmd+Enter` to run and
  `Ctrl+Shift+Enter` to submit.
- **Judging** — every test is compared against expected output (whitespace is
  normalized). Verdicts include Accepted, Wrong Answer, Partial Success, TLE,
  Runtime Error, Compilation Error.
- **Guided feedback** — summary, per-issue explanations, severity, concrete
  fixes, suggested patterns, time/space complexity estimates, and an
  **"Explain this feedback"** action.
- **Learning plan** — recommendations (topics, resources, practice problems)
  generated from *repeated* weaknesses, each with a plain-language reason;
  mark complete or dismiss; refresh on demand.
- **Submission history** — filter by verdict/language and revisit source code,
  test-by-test results, and analysis.

### For instructors / admins

- **Class overview** — active students (7 days), submissions, class accuracy,
  activity trend, acceptance by difficulty, most-attempted problems, and
  aggregated weak topics.
- **User management** — search students, promote/demote admins (self-demotion is
  blocked).
- **Problem authoring** — full statement, constraints, hints, tags, limits,
  Python starter, and JSON test cases with sample/hidden flags.
- **Resource library** — add/remove videos, articles, notes, and practice links.
- **Reports** — review student-submitted content reports and change status.

### Platform

- Email/password authentication with JWT session cookies and role-based access.
- Server-side validation via Pydantic and rate limiting.
- Hidden tests are **never** returned to the browser.
- Code is **never** executed on the application host; it runs in an isolated
  Docker worker.

---

## Tech stack

| Layer        | Choice                                                        |
| ------------ | ------------------------------------------------------------- |
| Frontend     | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v3, Monaco |
| Backend      | FastAPI, Pydantic v2, SQLAlchemy 2.0, psycopg 3, Alembic       |
| Database     | PostgreSQL 16                                                 |
| Queue        | Redis 7                                                       |
| Auth        | `jose` (HS256 JWT in an httpOnly cookie) + `bcryptjs` (cost 12) |
| AI feedback  | Local Qwen2.5-Coder via Ollama/vLLM + deterministic fallback |
| Tests        | Vitest (frontend), compileall checks (backend)                |

---

## Architecture at a glance

```text
Browser (RSC pages + client components)
        │
        ▼
Next.js App Router
  ├─ Server Components ─────────────► FastAPI (/api/*) ──► PostgreSQL
  ├─ Route handlers /api/* ──────────► FastAPI ──► auth / execution / AI / data
  └─ Middleware ───────────────────► verify JWT session (shared AUTH_SECRET)

FastAPI execution flow:
  API ──enqueue──► Redis ──worker──► Docker image (isolated) ──► result key
```

- Server-side UI reads go directly from Next.js server components to FastAPI via
  `lib/server-api.ts`.
- Browser-facing `/api/*` requests use a Next.js catch-all proxy
  (`app/api/[...path]/route.ts`) that forwards cookies and proxies to FastAPI.
- The execution API never executes code itself; it enqueues a Redis job. The
  worker executes language-specific Docker images and writes the result key.

---

## Getting started

### Prerequisites

- Node.js 20+ and npm
- Python 3.12+
- PostgreSQL 16
- Redis 7
- Docker with the Docker socket available (for the execution worker)

### 1. Install dependencies

```bash
npm install
python -m pip install -r backend/requirements.txt
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
cp .env.example .env
```

Generate a strong session secret and place it in both files:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 3. Start the full stack

```bash
docker compose up -d db redis api worker
docker compose exec api python -m app.seed
```

Open <http://localhost:3000>. The API is available at
<http://localhost:8000/docs>.

The base stack uses deterministic feedback and does **not** download a model. To
start the optional private Ollama service and explicitly pull the approved 1.5B
model, run:

```powershell
powershell -ExecutionPolicy Bypass -File backend/scripts/setup-local-ai.ps1
```


### 4. Run locally without Docker for the app stack

```bash
docker compose up -d db redis
cd backend
python -m alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
python -m app.worker.main
```

Then run the frontend from the repository root:

```bash
npm run dev
```

---

## Demo accounts (seeded)

| Role    | Email                    | Password      |
| ------- | ------------------------ | ------------- |
| Admin   | `admin@codementor.dev`   | `Admin@12345` |
| Student | `student@codementor.dev` | `Student@12345` |

> Change or remove these accounts before any real deployment.

The seed creates 14 topics, 18 resources, **11 problems** with sample + hidden
tests, eight demo submissions, three weakness patterns, and five recommendations.

---

## Environment variables

### Frontend / Docker Compose (`.env`)

- `BACKEND_URL` — FastAPI base URL used by server components, default
  `http://localhost:8000`.
- `BACKEND_API_PREFIX` — API prefix, default `/api`.
- `AUTH_SECRET` — shared with FastAPI, at least 32 random chars.
- `AUTH_SESSION_DAYS` — default `7`.
- `NEXT_PUBLIC_APP_URL` — public app URL.
- `CORS_ORIGINS` — browser origins allowed by FastAPI, default
  `http://localhost:3000`.
- `DOCKER_CPU`, `DOCKER_MEMORY_MB`, `DOCKER_PIDS` — worker resource limits.
- `RUNNER_MAX_TIMEOUT_MS` — timeout budget.
- `DOCKER_IMAGE_PREFIX` — optional image repository prefix.
- `AI_PROVIDER`, `AI_RUNTIME`, `AI_BASE_URL`, `AI_MODEL` — local inference only. Defaults are `local`, `ollama`, `http://ollama:11434`, and `qwen2.5-coder:1.5b`.
- `AI_RUNTIME_TOKEN` — optional private bearer token for an internally authenticated vLLM endpoint; never a hosted-provider key.
- `AI_REQUEST_TIMEOUT_SECONDS`, `AI_MAX_CONCURRENT_REQUESTS`, `AI_MAX_CODE_CHARACTERS`, `AI_MAX_RESPONSE_TOKENS`, `AI_CACHE_DAYS` — local inference limits.
- The API rejects non-private AI endpoint hosts. No hosted model provider or `AI_API_KEY` is supported.

### Backend (`backend/.env`)

- `DATABASE_URL` — SQLAlchemy URL, e.g.
  `postgresql+psycopg://codementor:codementor@localhost:5432/codementor`.
- `AUTH_SECRET`, `AUTH_SESSION_DAYS`, `AUTH_COOKIE_NAME`, `COOKIE_SECURE`,
  `COOKIE_SAMESITE`, `ADMIN_EMAILS`.
- `CORS_ORIGINS` — comma-separated allowed origins.
- `RUNNER_ENABLED`, `REDIS_URL`, job/result settings, Docker limits.
- The same `AI_*` local runtime/model/request settings as Docker Compose.
- Rate limits: `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_RUN`, `RATE_LIMIT_SUBMIT`,
  `RATE_LIMIT_AI`, `RATE_LIMIT_AUTH`.

---

## Code execution & sandboxing

The execution service uses an abstraction:

1. **Judge0 (recommended for production).** Set `JUDGE0_URL`. Set
   `RUNNER_ENABLED=true` and configure Judge0 credentials.
2. **Docker worker.** The worker uses language-specific images such as
   `gcc:13`, `eclipse-temurin:21-jdk-alpine`, `python:3.12-slim`, `node:20-slim`,
   and `mono:6.12`. Each run uses `--network none`, CPU/memory/PID limits,
   `--read-only`, `--cap-drop ALL`, no-new-privileges, a small `/tmp` tmpfs, and
   a wall-clock timeout. The worker talks to the host daemon through the mounted
   Docker socket.
3. **Unavailable.** If no backend is configured, the API returns a clear error
   and refuses execution.

Hidden tests are masked in API responses; only sample tests are exposed.

---

## Local AI feedback

POPCORN never sends student code or room data to a hosted model. FastAPI stores the immediate deterministic analysis, returns the judge result, and queues a bounded local-model suggestion separately. A dedicated AI worker calls only the private Ollama/vLLM endpoint; if it is offline, the fallback notes and compiler/judge output remain available. Suggestions do not decide verdicts.

### Default hardware and model

- Default: `qwen2.5-coder:1.5b` through Ollama, the 1.5B Qwen2.5-Coder-Instruct Q4_K_M build (about 986 MB in the Ollama library).
- License: Apache License 2.0. See the [official model card](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) and [license](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct/blob/main/LICENSE).
- This project machine reports a GTX 1650 with 4 GB VRAM, NVIDIA driver 555.99, CUDA 12.5 visibility, and a successful Docker `--gpus all` smoke test. Ollama inference placement still needs to be confirmed after the model is loaded.
- The 7B model is not enabled: its Q4 weights exceed this GPU’s VRAM and available host memory is currently too low for a sensible CPU offload.

### Explicit local setup

The base stack does not download any model. After Docker Desktop GPU passthrough is available, explicitly start and pull the approved small model:

```powershell
powershell -ExecutionPolicy Bypass -File backend/scripts/setup-local-ai.ps1
```

Or do it manually:

```powershell
docker compose --profile local-ai up -d ollama ai-worker
docker compose exec ollama ollama pull qwen2.5-coder:1.5b
docker compose exec ollama ollama ps
```

The Ollama service has no host-published port; it is reachable only on the Compose network. The admin overview reports whether the runtime is reachable, whether the configured model is present, and GPU placement after it is loaded. To select a different local model, change `AI_MODEL` in `.env`, verify its license and hardware fit, then restart the AI worker. The setup script deliberately allows only the approved 1.5B tag and never pulls 7B.

Development can also run Ollama natively on Windows with `AI_BASE_URL=http://host.docker.internal:11434` for the API container, but keep the listener/firewall private. Production GPU serving may use vLLM on Linux with an internal-only URL and an `AI_RUNTIME_TOKEN`; vLLM is not the recommended runtime for this 4 GB Windows laptop. A short warm review is expected to take roughly 15–45 seconds on this hardware; that is an estimate, not a measured benchmark.

The default review is short and structured, truncates code at 12,000 characters with a visible notice, and permits one inference at a time. Students can continue using code execution while enhanced feedback is queued. A separate “Explain in detail” request is also queued. AI results are retained with the submission until a student deletes the saved feedback; source code is not written to AI worker logs.


---

## Learning engine

- Failed submissions fold issues into `MistakePattern` records, at most four
  categories per submission. Failed verdicts without structural issues are
  attributed to the problem topic.
- Weaknesses require `count >= 2`.
- Recommendations refresh from repeated weaknesses and are ordered by priority.
- Students can complete/dismiss items and refresh the plan.

---

## Pages and API

| Page | Path |
| --- | --- |
| Landing | `/` |
| Login / Register | `/login`, `/register` |
| Dashboard | `/dashboard` |
| Problems | `/problems` |
| Problem detail / solve | `/problems/[slug]`, `/problems/[slug]/solve` |
| Workspace | `/workspace` |
| Study rooms | `/rooms`, `/rooms/[roomId]` |
| Submissions / detail | `/submissions`, `/submissions/[id]` |
| Learning plan | `/learning-plan` |
| Profile | `/profile` |
| Admin overview | `/admin` |

Representative API routes are mounted under `/api`, for example:

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/run`
- `POST /api/submit`
- `POST /api/analyze/explain`
- `GET /api/recommendations`
- `GET /api/stats/student`
- `GET /api/problems`, `GET /api/problems/{slug}`, `GET /api/topics`
- `GET /api/submissions`, `GET /api/submissions/{id}`
- Admin report/problem/resource/user routes under `/api/admin`.

---

## Data model

The backend data model lives in `backend/app/models.py`. The initial schema lives
in `backend/alembic/versions/0001_initial.py`.

- User, Topic, Problem, TestCase, Submission, TestResult, CodeAnalysis
- MistakePattern, Resource, Recommendation, AiCache, Report

---

## Scripts

### Backend

```bash
python -m compileall app
python -m alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
python -m app.worker.main
```

### Frontend

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm test
```

---

## Testing and quality gates

```bash
npm run typecheck
npm run lint
npm test
python -m compileall app
python -m alembic upgrade head --sql
```

The frontend tests cover password hashing/verification, JWT signing/verification,
output normalization, judge verdict behavior, heuristic analysis, rate limiting,
and validation. The backend compile and Alembic offline SQL checks are also part
of the current quality gates.

---

## Production checklist

- [ ] Set a long random `AUTH_SECRET`.
- [ ] Change or remove seeded demo accounts and demo data.
- [ ] Use Alembic migrations (`python -m alembic upgrade head`) against managed PostgreSQL.
- [ ] Serve over HTTPS (session cookie is `secure` in production).
- [ ] Configure Judge0 or a dedicated Docker worker host.
- [ ] Pre-pull compiler images and monitor container churn.
- [ ] Configure the private Ollama/vLLM service on internal networking; verify local model license and hardware fit.
- [ ] Keep inference ports off the public interface; configure a private token/reverse proxy for vLLM where used.
- [ ] Put the app behind a reverse proxy with request size/time limits.
- [ ] For multiple app instances, replace the in-memory rate limiter with Redis.
- [ ] Back up the database and test restore procedures.

---

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Backend unavailable from Next | Start FastAPI and set `BACKEND_URL`. Proxy returns `502`. |
| Execution backend unavailable | Start Docker or configure Judge0. |
| Migration mismatch | Use `python -m alembic upgrade head`; inspect `backend/alembic/versions`. |
| Auth secret missing in production | Provide a 32+ char secret; development uses an insecure fallback by design. |
| Rate-limit surprises during testing | Limits are per user/IP per window; adjust or restart the process. |
| AI feedback unavailable | Check `docker compose --profile local-ai ps`, verify the configured model with `ollama list`, and refresh the admin Local AI status card. Quick heuristic notes and judge results remain available. |
| Docker runs slow | Pre-pull language images on the worker host. |
