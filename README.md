# Adaptive Multi-Agent & Explainable AI System for Real-Time API Threat Detection

MCA final-year capstone project (2026).

**Supervisor:** Dr. Surjit Singh, Department of Computer Science & Engineering, Thapar Institute of Engineering & Technology, Patiala.

## Team

| Member | Role |
|---|---|
| NOxiee | AI / ML (payload agent, data pipeline), documentation lead |
| Sehaj | AI / ML (behaviour and anomaly agents, evaluation) |
| Navjot | Gateway, demo API, dashboard, authentication, deployment |
| Shreshtha | Documentation, testing, cross-functional support |

## What the system does

The system sits in front of an HTTP API and inspects every request:

1. The gateway identifies the caller and applies a per-identity rate limit.
2. A rule-based fast filter clears ordinary traffic.
3. Suspicious requests go to the enabled detection agents.
4. The decision engine combines the scores into **ALLOW**, **FLAG**, or **BLOCK**.
5. The dashboard shows every decision with its explanation, scores, rules, and timings.

---

# My contribution

My work was the **platform around the detection models**:

- Flask backend
- gateway and demo API
- authentication, sessions, CSRF, lockout, roles, and admin users
- gateway rate limiting
- React frontend, dashboard, Lab, request builder, review queue, and decision log
- connection between the dashboard and the existing ML pipeline
- cleanup of old prototype/proposal files and documentation

I did not train or modify the model weights or prepare the datasets. Those were handled by the AI/ML teammates. I integrated the existing agents into the backend and built the system used to run, inspect, and review them.

---

## 1. Flask backend and API

The backend is a Flask application in `api-threat-detection/`.

Important files:

```text
api-threat-detection/
  run.py                 starts Flask, demo API, and loads the existing agents
  config.json            thresholds, ports, rate limits, auth settings
  app/
    server.py            gateway, auth routes, dashboard API, simulator, rate limiter
    auth.py              passwords, sessions, CSRF, roles, lockout, admin users
    pipeline.py          request processing and audit logging
    fastfilter.py        rule-based filter
    decision.py          score aggregation and explanations
    datasets.py          dashboard dataset adapters
  demo_api/
    app.py               protected shop API behind the gateway
  tests/
    test_auth.py
    test_gateway.py
    test_decision.py
    test_anomaly.py
```

The backend exposes:

- gateway routes under `/gateway/...`
- authentication routes under `/login`, `/logout`, `/api/me`
- admin user routes under `/api/users`
- dashboard routes under `/api/stats`, `/api/decisions`, `/api/analyze`
- dataset lab routes under `/api/datasets`
- simulator routes under `/api/simulate`
- rate limiter test route at `/api/ratelimit/stress`

---

## 2. Gateway and demo API

The gateway is the public entry point for protected API traffic.

Flow:

```text
client
  → /gateway/<path>
  → resolve identity
  → gateway rate limiter
  → pipeline
  → forward to demo API or return 403
```

The protected demo shop API runs on `127.0.0.1:8001` and is started by `run.py`.

Gateway behaviour:

- **ALLOW** and **FLAG** requests are forwarded to the demo API.
- **BLOCK** requests return `403` with only an error and request ID.
- Every response includes `X-Request-ID`.
- Client-supplied `X-User-Id` and `X-Forwarded-For` are ignored unless trusted-proxy mode is enabled.
- Hop-by-hop headers are not forwarded.
- Gateway rate limits return `429` with `Retry-After` and still create a decision record.

---

## 3. Authentication and administrator features

Authentication is implemented in `app/auth.py` and connected through `app/server.py`.

### Passwords

Passwords are stored with **Argon2id**. Older scrypt hashes can still be verified and are upgraded to Argon2id on a successful login.

### Sessions

- Server-side sessions
- random session token
- `HttpOnly` and `SameSite=Strict` cookie
- 30 minute idle timeout
- 12 hour absolute timeout
- password change and role change end active sessions

### CSRF

Each session has a CSRF token. The frontend receives it from `/api/me` and sends it in `X-CSRF-Token` on write requests.

### Login lockout

Repeated failed logins for the same username and IP are locked for a short period and return `429`.

### Roles

Two roles:

- `analyst`
- `admin`

Administrator-only routes cover:

- user management
- password resets
- viewing login events
- resetting demo data

### Admin user management

The admin page supports:

- create user
- change role
- disable or enable user
- reset password

The protected routes are:

```text
GET    /api/users
POST   /api/users
PATCH  /api/users/<username>
POST   /api/users/<username>/reset-password
```

---

## 4. Rate limiting

The gateway limits each identity using a sliding window:

```text
60 requests per 10 seconds per identity
```

After the limit, requests receive:

```text
429 Too Many Requests
```

The gateway still records the rejection as an audit decision with route `rate_limit`.

The Lab includes a stress test with presets:

- Normal: 60
- Burst: 100
- Flood: 300

It shows allowed, blocked, and the first 429 position.

There are two other rate controls in the system:

- login lockout in `app/auth.py` — protects the login form from password guessing
- fast-filter rate rule in `app/fastfilter.py` — sends bursts to the agents for review

---

## 5. React frontend and dashboard

The React application is in `frontend/`.

```text
frontend/src/
  App.jsx
  main.jsx
  context/
    AppContext.jsx
    reducer.js
  lib/
    api.js
  pages/
    Landing.jsx
    Login.jsx
    Overview.jsx
    Lab.jsx
    Requests.jsx
    Runs.jsx
    Users.jsx
    Settings.jsx
  components/
    AppShell.jsx
    Brand.jsx
    PacketPreview.jsx
    RequestDrawer.jsx
    StageFlow.jsx
    ui.jsx
```

The frontend uses:

- React and Vite
- Tailwind CSS
- shadcn-style component primitives
- Framer Motion for page and pipeline animation
- Recharts for charts
- React Context and a reducer for shared UI state

### Pages

| Page | Purpose |
|---|---|
| Landing | Public overview and animated request pipeline |
| Login | Sign in and load session/CSRF token |
| Overview | KPIs, latency chart, verdict donut, attack types, health, weights, recent decisions |
| Lab | Choose dataset, preview rows, choose detection mode, run test, inspect live decisions and summary, test rate limiter |
| Requests | Build a custom request from method/path/query/body or presets and review flagged requests |
| Runs | Decision log with filters and CSV export |
| Users | Administrator user management |
| Settings | Theme and administrator demo reset |

### Per-request detail

Clicking a row opens `RequestDrawer.jsx` with tabs for:

- Journey
- Summary
- Agents
- Fast filter
- Numbers
- Timing
- Expected vs decided

The drawer also contains the analyst review form.

---

## 6. How the dashboard connects to the ML pipeline

The frontend never loads model files or runs inference itself.

```text
React page
  → fetch() to Vite proxy
  → Flask API on port 8010
  → Pipeline
  → existing Python agents
  → decision engine
  → audit log
  → JSON response
  → React updates the dashboard
```

In `run.py`, the backend loads the existing agent objects and the trained behaviour LSTM weights. The model files are not modified by the dashboard or backend changes.

The pipeline runs the enabled agents, combines their scores, and returns per-agent scores, confidence, weights, reasons, timings, fast-filter rules, and the final verdict.

The Lab can switch detection modes:

- all three models
- anomaly + payload
- anomaly only
- payload only
- behaviour only
- fast filter only

This lets the user compare how the pipeline behaves with and without each agent.

---

## 7. Ports and processes

| Process | Port | Started by |
|---|---:|---|
| React frontend | 5173 | `npm run dev` |
| Flask backend | 8010 | `python run.py` |
| Demo shop API | 8001 | started by `run.py` |

SQLite is a file database, not a separate server:

```text
api-threat-detection/audit.db
```

---

# Run the project

## Backend

```bash
cd api-threat-detection
pip install -r requirements.txt
python run.py
```

If no administrator exists, the first run asks you to create one.

Or set credentials before starting:

### Command Prompt

```bash
set ADMIN_USERNAME=admin
set ADMIN_PASSWORD=password123
python run.py
```

### PowerShell

```powershell
$env:ADMIN_USERNAME="admin"
$env:ADMIN_PASSWORD="password123"
python run.py
```

## Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://127.0.0.1:5173/
```

Login:

```text
admin
password123
```

The Flask root and login routes redirect to the React app.

## Tests

```bash
cd api-threat-detection
python -m unittest discover -s tests -t .
```

Expected: 71 tests passing.

Frontend build:

```bash
cd frontend
npm run build
```

---

# Project layout

```text
api-threat-detection/   Flask backend, gateway, demo API, auth, audit DB, ML pipeline connection
frontend/               React dashboard, Lab, request builder, review queue, decision log
data/                   dataset files and seed lists
docs/                   final SRS, scope deviation, progress report, demo run sheet
references/             project proposal, flow diagram, reference papers
```

---

# Implementation notes

- Gateway, authentication, admin users, rate limiting, and the dashboard are implemented in the Flask + React application.
- The React frontend replaced the old static HTML dashboard.
- Sessions, login lockout counters, gateway rate-limit counters, and session history are kept in memory for this local demo and reset when the backend restarts.
- The payload agent currently uses the n-gram baseline. CNN code is research-only and has no trained weights.
- The behaviour model is the existing trained LSTM. The dashboard only passes requests to it and shows its results.
- Dataset preparation and model training were handled by the AI/ML teammates; I integrated the existing outputs into the backend and built the interface and evaluation workflow around them.
