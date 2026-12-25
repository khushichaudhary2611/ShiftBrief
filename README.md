# ShiftBrief

ShiftBrief is a MERN-stack incident management and shift handover platform built for cloud operations and on-call engineering teams.

## Overview & Problem Statement

When an operational incident spans multiple on-call shifts, context is easily lost across chat threads and ad-hoc notes. Incoming engineers need immediate visibility into incident priority, affected service, current owner, investigation status, and the next concrete troubleshooting step.

ShiftBrief solves this with a shared incident board that enforces a clean operational lifecycle (`Open` → `Investigating` → `Resolved`), computes incident priority (`P1`–`P4`) exclusively on the backend from severity and business impact, surfaces service and workload analytics, and generates a copyable shift handoff ordered by priority.

![ShiftBrief incident board with sample incidents](docs/board.png)

## Features

- **Server-Side Priority Calculation (`P1`–`P4`)**: Calculates priority exclusively on the backend from `severity` (`Critical`, `High`, `Low`) and `businessImpact` (`High`, `Medium`, `Low`). Client-supplied priority values are ignored, and legacy MongoDB records missing `businessImpact` default to `Medium`.
- **Enforced Incident Lifecycle**: Incidents start as `Open`, transition to `Investigating`, and close as `Resolved` with a required `5–240` character resolution note. Atomic MongoDB status preconditions (`findOneAndUpdate` matching `{ _id, status: from }`) return `409 Conflict` on stale tab updates.
- **Priority-Ordered Incident Board**: Displays status counters with SVG distribution rings, `/` keyboard shortcut search across title, service, owner, and priority, severity filtering, sorting (`Priority first`, `Newest first`, `Oldest first`), and 8-record pagination.
- **Shift Handoff Generator**: Collects all unresolved (`Open` and `Investigating`) incidents across every service regardless of active board filters, sorted highest priority first, with one-click clipboard copy and a selectable text fallback.
- **Analytics Dashboard**: Shows active incident count, active critical count, resolved count, average resolution time, status mix donut chart, active incidents by severity bars, and a per-service breakdown table sorted by active workload.
- **Zero-Config Local Demo Mode**: Runs against an isolated local MongoDB binary (`mongodb-memory-server-core`) persisted in `.demo-data/` and seeds six sample incidents when empty, or connects to any external MongoDB instance via `MONGODB_URI`.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, Lucide React, `@fontsource-variable/inter`, Vanilla CSS |
| Backend | Node.js (`>=22.13`), Express 5 |
| Database | MongoDB Node.js Driver 7 (`mongodb`), `mongodb-memory-server-core` (`7.0.50` for demo/tests) |
| Testing | Node.js built-in test runner (`node:test`, `node:assert/strict`) |

## Architecture & Folder Structure

The Express backend owns input validation, priority calculation, legacy normalization, lifecycle transitions, and static hosting of the Vite-built React frontend from `dist/` on a single origin.

```text
.
├── .env.example              # Environment configuration template (MONGODB_URI, PORT)
├── .gitignore                # Excludes node_modules, dist, .env*, .demo-data, logs
├── index.html                # Vite HTML entry point
├── package.json              # Scripts and dependencies
├── vite.config.js            # Vite config with /api proxy to 127.0.0.1:4000
├── client/
│   ├── main.jsx              # Root app state, API refresh, view switching, notifications
│   ├── Board.jsx             # Status counters, search, severity filter, sort, pagination
│   ├── Analytics.jsx         # Active/resolved metrics, donut/bar charts, service table
│   ├── Dialogs.jsx           # New incident, incident details, shift handoff, help drawers
│   ├── Elements.jsx          # Shared Priority, Severity, Status, Owner, Ring, Dropdown UI
│   ├── board.js              # Client-side priority fallback, ordering, handoff formatting
│   ├── api.js                # Fetch wrapper for /api/incidents
│   └── styles.css            # White-theme design tokens, badges, responsive grid rules
├── server/
│   ├── start.js              # MongoDB connection (--demo or .env), seed, Express startup
│   ├── app.js                # REST routes, static serving, centralized error handling
│   ├── rules.js              # Validation, PRIORITY_MATRIX, normalization, sorting, transitions
│   ├── localMongo.js         # Local MongoDB server wrapper for demo and integration tests
│   └── sample.js             # Six sample incidents for empty demo databases
├── test/
│   ├── logic.test.js         # Unit tests for rules, priority matrix, sorting, handoff
│   └── api.integration.js    # HTTP + MongoDB integration tests for API and persistence
└── docs/
    ├── board.png             # Desktop incident board screenshot
    ├── analytics.png         # Analytics dashboard screenshot
    ├── handoff.png           # Shift handoff drawer screenshot
    └── mobile.png            # Responsive mobile board screenshot
```

## Installation & Execution

### Prerequisites

- Node.js `>=22.13` (Node.js 24 recommended) and npm.

### 1. Local Demo Mode (No External MongoDB Required)

```sh
npm ci
npm run demo
```

Open [http://127.0.0.1:4000](http://127.0.0.1:4000). The first run downloads the platform MongoDB binary (`7.0.50`) and stores data in `.demo-data/`.

### 2. Existing MongoDB / Atlas Mode

Copy `.env.example` to `.env` and set `MONGODB_URI` (and optionally `PORT`, default `4000`):

```sh
cp .env.example .env
npm run build
npm start
```

Keep `.env` out of version control (`.env` and `.env.*` are ignored in `.gitignore`).

### 3. Frontend Development Mode

Keep the backend running (`npm run demo` or `npm start` on port `4000`), then start the Vite dev server in a second terminal:

```sh
npm run dev
```

## API Endpoints

All routes are served under `/api/incidents` with an `8kb` JSON body limit. Errors return `{ "error": "..." }` with status `400` (validation/ID error), `404` (missing route/incident), `409` (stale status conflict), `413` (payload too large), or `500` (unexpected server failure).

| Method & Route | Description | Success |
| --- | --- | --- |
| `GET /api/incidents` | List all incidents, normalized and sorted unresolved-priority-first | `200` |
| `POST /api/incidents` | Create a new `Open` incident with server-computed `priority` | `201` |
| `PATCH /api/incidents/:id/status` | Advance status atomically (`Open` → `Investigating` → `Resolved`) | `200` |

### `POST /api/incidents` Example

Request:

```json
{
  "title": "Payment requests timing out",
  "service": "Checkout API",
  "owner": "Priya Rao",
  "action": "Check the payment gateway logs for upstream timeouts.",
  "severity": "Critical",
  "businessImpact": "High"
}
```

Response (`201 Created`):

```json
{
  "_id": "676b8f2a9c12e4001a2b3c4d",
  "title": "Payment requests timing out",
  "service": "Checkout API",
  "owner": "Priya Rao",
  "action": "Check the payment gateway logs for upstream timeouts.",
  "severity": "Critical",
  "businessImpact": "High",
  "priority": "P1",
  "status": "Open",
  "createdAt": "2026-12-25T12:00:00.000Z",
  "updatedAt": "2026-12-25T12:00:00.000Z"
}
```

### `PATCH /api/incidents/:id/status` Examples

Start investigating (`Open` → `Investigating`):

```json
{
  "status": "Investigating"
}
```

Resolve incident (`Investigating` → `Resolved`, requires `resolution` of `5–240` characters):

```json
{
  "status": "Resolved",
  "resolution": "Rolled back the payment gateway timeout config."
}
```

## Priority Calculation Matrix

Priority is computed exclusively by `priorityFor` in `server/rules.js`. If `businessImpact` is omitted on creation or missing on legacy MongoDB documents, it defaults to `Medium`.

| Severity \ Business Impact | High | Medium (Default) | Low |
| --- | --- | --- | --- |
| **Critical** | `P1` (Red) | `P2` (Orange) | `P2` (Orange) |
| **High** | `P2` (Orange) | `P3` (Blue) | `P3` (Blue) |
| **Low** | `P3` (Blue) | `P4` (Grey) | `P4` (Grey) |

## Screenshots

| Analytics | Shift Handoff | Mobile Board |
| --- | --- | --- |
| ![Analytics dashboard](docs/analytics.png) | ![Shift handoff drawer](docs/handoff.png) | ![Mobile incident board](docs/mobile.png) |

## Testing & Verification

Run each command from the project root (the directory containing `package.json`):

```sh
npm test
npm run test:api
npm run build
```

- **`npm test`** (`node --test test/logic.test.js`): **6/6 tests passing**. Covers input trimming and server-controlled fields, all 9 severity × business impact priority combinations, invalid input/impact rejection, legacy record normalization (`Medium` default), status transition rules, and priority-first sorting/handoff formatting.
- **`npm run test:api`** (`node --test test/api.integration.js`): **5/5 tests passing**. Spins up an isolated `mongodb-memory-server-core` instance and Express server to verify invalid `POST` rejection, invalid/missing ObjectId handling (`400`/`404`), atomic `Open` → `Investigating` → `Resolved` lifecycle guards (`409` on conflict), server-side `businessImpact`/`priority` persistence while ignoring client `priority`, and `GET` legacy record normalization with priority-first sorting.
- **`npm run build`** (`vite build`): Builds production assets into `dist/` cleanly (`2256` modules transformed).

## Known Limitations

- **No Authentication or RBAC**: Designed as a single-workspace operations board without user login or role permissions.
- **Manual Refresh**: Updates from other engineers require clicking the refresh control; handoff generation uses the currently loaded board state.
- **Immutable Metadata & Final Resolution**: Owner, service, severity, business impact, and next step cannot be edited after creation, and resolved incidents cannot be reopened or deleted.
- **Client-Side Filtering & Pagination**: `GET /api/incidents` returns all stored incidents; filtering, search, and pagination run in the browser.
- **Pending Future Phases**: SLA deadline monitoring and per-incident activity timelines are not included in this build. Average resolution time in Analytics currently uses `updatedAt - createdAt` because resolution is the final allowed mutation.

## Future Improvements

- **SLA Monitoring**: Automatic resolution deadlines (`P1`: 30m, `P2`: 2h, `P3`: 8h, `P4`: 24h), live client countdowns, dedicated `resolvedAt` timestamps, and SLA breach metrics in Analytics.
- **Incident Activity Timeline**: Atomic audit log entries (`Incident created`, `Investigation started`, `Incident resolved`, and resolution notes) stored in MongoDB and rendered as a vertical timeline in the details drawer.
- **Real-Time Sync & Server Pagination**: WebSocket or SSE updates and server-side query/pagination support for larger incident volumes.
- **Authentication & Role Controls**: Engineer identity and workspace access control for production deployment.

## AI Development Attribution

Contributions across the project tools are separated as follows:

- **ChatGPT / Codex (Starter Application)**: Assisted with the initial MERN starter application, white theme baseline, analytics view, initial test scaffolding, and initial project documentation.
- **Code0 in VS Code (Planning Contributions)**: Assisted with technical planning for Phase 1 prior to implementation:
  - **Backend priority calculation design**: Planned `PRIORITY_MATRIX` and `priorityFor` as the single source of truth in `server/rules.js`, ensuring `priority` is computed server-side and client-supplied values are ignored.
  - **Legacy MongoDB record normalization planning**: Planned `normalizeIncident` to default missing `businessImpact` fields to `Medium` and recalculate `priority` consistently on reads.
  - **Responsive priority badge and layout planning**: Planned the `Priority` badge component (`P1`–`P4` color tokens) and grid column updates across desktop and mobile breakpoints.
  - **Test case recommendations**: Recommended test coverage for all nine priority combinations, invalid `businessImpact` handling, client priority override protection, legacy record normalization, and priority-first ordering.
- **Antigravity (Implementation & Verification)**: Inspected the full codebase, completed Phase 1 implementation across `server/rules.js`, `server/app.js`, `client/board.js`, `client/Elements.jsx`, `client/Board.jsx`, `client/Dialogs.jsx`, and `client/styles.css`, implemented the expanded unit and API integration tests in `test/logic.test.js` and `test/api.integration.js`, and executed `npm test`, `npm run test:api`, and `npm run build` to verify the submission.

## Independent Verification

After reviewing Code0's recommendations, I independently verified the following:

- **Priority calculation** — Checked all nine severity and business impact combinations against the expected priority matrix.
- **Database integration** — Verified that legacy incidents receive `Medium` business impact and the correct calculated priority.
- **Backend validation** — Confirmed that client-supplied priority values cannot override server-calculated priorities.
- **Testing** — Reviewed the unit and integration test results. All 11 automated tests passed successfully.
