# ShiftBrief

A small MERN incident board for on-call shift changes. When an issue spans two shifts, the next engineer needs to know who owns it and what to check first. ShiftBrief keeps those details with each incident and generates a copyable handoff from unresolved work.

![ShiftBrief incident board with sample incidents](docs/board.png)

[Analytics](docs/analytics.png) · [Mobile board](docs/mobile.png) · [Handoff preview](docs/handoff.png)

## Try it locally

Use Node.js 24 with npm, or Node.js 22.13+ on the 22.x line. From the repository root, run

```sh
npm ci
npm run demo
```

Open [http://127.0.0.1:4000](http://127.0.0.1:4000). The first run downloads a MongoDB server binary for your platform, so it requires internet access and disk space. No Atlas account or .env file is needed for this mode.

The demo builds React with Vite and starts Express and a real MongoDB process on loopback. The local database uses a project-specific `.demo-data/` folder. Six fictional incidents are inserted only when the collection is empty. Stop with Ctrl+C. Run the same command again to reopen the saved board. Run one demo process at a time.

For live UI edits, keep the demo running. In a second terminal run `npm run dev` and open the Vite URL it prints. The development proxy targets port 4000. Restart the demo after server edits and to refresh the production build.

### Use an existing MongoDB server

For a local MongoDB installation or an Atlas database, copy `.env.example` to `.env` and set `MONGODB_URI` to a connection string that includes a database name. Use a dedicated development database and keep credentials out of Git. Then run

```sh
npm run build
npm start
```

This path uses the configured database and skips sample data. Stop the demo first if you are reusing its port. If a local binary download is blocked, this path also lets you use an existing server.

## Workflow

1. Choose **New incident**. Record the title, service, severity, owner and next step.
2. Search by service, title or owner. Use the status counts and severity filter together. Counts refer to the whole board.
3. Open a row, choose **Start investigating**, and reopen the incident to enter a resolution. A blank or very short note is rejected.
4. Refresh before a shift change. **Shift handoff** lists all unresolved incidents in the loaded board, even those hidden by filters. Critical incidents appear first. Copy the text into the next shift's notes.

## Board and analytics

- Press `/` to focus search, combine status and severity, or choose **Clear filters**. The board shows eight records per page. Sorting by severity places unresolved work first. Date sorting uses the reported time.
- **Analytics** covers all loaded incidents. The donut includes resolved work. The severity bars show only open and investigating incidents. The service table lists the services with the most active work first.
- Average resolution time uses the interval from creation to the last update of each resolved incident. This works because resolution is the last allowed change. If resolved incidents become editable, the app will need a separate resolution timestamp.
- Press Escape to close an incident or handoff panel. The help button explains the workflow and keyboard shortcuts.

## How it works

React holds the current list, filters and dialog state. Express owns validation and lifecycle rules. The Node.js MongoDB driver writes one document per incident. Both the built UI and API use the same origin.

| File | Responsibility |
| --- | --- |
| `client/main.jsx` | Shared incident state, refresh, navigation and save feedback |
| `client/Board.jsx` | Status counters, search, filters, sorting and pagination |
| `client/Analytics.jsx` | Resolution time, incident counts and service breakdown |
| `client/Elements.jsx` | Shared status, severity, owner and chart components |
| `client/Dialogs.jsx` | New incident, status updates and clipboard handoff |
| `client/board.js`, `client/api.js` | Ordering, handoff formatting and HTTP requests |
| `server/start.js` | Connect to MongoDB, start Express and handle shutdown |
| `server/rules.js` | Select allowed fields, trim text and define transitions |
| `server/app.js` | REST routes, persistence and JSON error handling |
| `server/localMongo.js`, `server/sample.js` | Local database helper and fictional demo records |
| `test/` | Node test runner suites for pure functions and the API |

The `incidents` collection stores `_id`, `title`, `service`, `owner`, `action`, `severity`, `status`, `createdAt` and `updatedAt`. Resolution adds a `resolution` field. The server assigns the initial status and timestamps.

| HTTP route | Behavior | Success |
| --- | --- | --- |
| `GET /api/incidents` | List incidents ordered by creation date, newest first | 200 |
| `POST /api/incidents` | Create an open incident | 201 |
| `PATCH /api/incidents/:id/status` | Move one step forward and return the updated document | 200 |

Example creation body

```json
{
  "title": "Checkout latency above three seconds",
  "service": "Payments API",
  "owner": "Priya",
  "action": "Compare gateway latency across regions",
  "severity": "Critical"
}
```

The first PATCH accepts `{"status":"Investigating"}`. The second accepts `{"status":"Resolved","resolution":"Rolled back the slow release"}`. Both the next step and resolution require 5–240 characters after trimming.

A status change uses the incident ID **and its expected current status** in one MongoDB update. This prevents two browser tabs from overwriting each other's resolution. The API returns 400 for invalid input, 404 for a missing incident, 409 for a conflicting transition, 413 for an oversized body and 500 for unexpected server errors. Error responses contain an `error` message.

## Tests

```sh
npm test
npm run test:api
npm run build
```

The first suite checks input validation, lifecycle rules, severity ordering and handoff contents. The second starts an isolated temporary MongoDB process, calls the Express API over HTTP and checks the stored documents. It ignores the application's database URI. The binary download may also be needed on the first test run.

To check manually, create an incident, refresh and verify persistence. Try a resolution containing only spaces, then submit a meaningful note. Verify the resolved item remains on the board and disappears from the handoff. Open one incident in two tabs and try the same transition twice. The second attempt should prompt a refresh.

## Known limitations

- This local demo has a shared board without authentication or user permissions. Use fictional data and keep it local.
- Refresh is manual. Handoffs use the last loaded records. Large teams would need server-side filters, pagination and fresher reads.
- Owner and next step are set at creation. Resolved incidents are kept for reference. Reassignment, reopening and deletion are outside this version.

## AI development experience

ChatGPT/Codex assisted with the initial implementation, white theme, analytics, tests and documentation.

### Code0 in VS Code

TODO — Replace this line and the example fields below with 3–5 activities actually completed in Code0 before submission.

| Activity and file | What Code0 helped with | What I independently checked | Final result |
| --- | --- | --- | --- |
| [Task 1] | [Suggestion] | [Action and observation] | [Decision or change] |
| [Task 2] | [Suggestion] | [Action and observation] | [Decision or change] |
| [Task 3] | [Suggestion] | [Action and observation] | [Decision or change] |
