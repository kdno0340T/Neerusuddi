# Neerusuddi — Mangaluru Tanker Water Tracking & Complaint Platform

A civic web application where area administrators log water tanker trips and residents track live tanker arrival and file area complaints.

## Setup (Local Development)

Run from a clean clone in under 5 commands:

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma migrate dev --name init && npx prisma db seed
npm run dev
```

## Environment Variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (`postgresql://neerusuddi:neerusuddi_dev@localhost:5432/neerusuddi?schema=public`) |
| `AUTH_SECRET` | Random 32-byte secret used by Auth.js to sign session cookies |
| `AUTH_URL` | Base URL of the app (`http://localhost:3000` in local dev) |
| `NEXT_PUBLIC_APP_NAME` | Application title shown in header/metadata (`Neerusuddi`) |

## How Real-Time Updates (SSE) Work

1. Public area pages (`/area/[slug]`) open an `EventSource` connection to `GET /api/public/areas/[slug]/stream`.
2. When an Area Admin creates or updates a trip, posts a live GPS coordinate (`POST /api/admin/trips/[id]/location`), or updates a complaint, the server publishes an event on the in-process event bus (`src/lib/events.ts`).
3. The SSE stream pushes `trip.updated`, `trip.location`, or `complaint.created` / `complaint.updated` events immediately to connected residents, updating the status badge and smoothly gliding the tanker marker without a page reload.
4. A 25-second `: keepalive` comment prevents idle connection timeouts. If the stream disconnects, the UI displays a **Reconnecting** badge and falls back to polling every 15 seconds until reconnected.
5. **Scale-up note:** The in-process event bus targets a single Node/Docker host. Serverless platforms (such as Vercel) do not share memory across function instances and are **not suitable** for cross-instance SSE without replacing `src/lib/events.ts` with Redis pub/sub or Postgres `LISTEN/NOTIFY`.

## Area Severity Score Formula

Used on the Mangaluru Hotspot Map and Area Severity Ranking (`src/lib/hotspots.ts`):

```text
severityScore = unresolvedComplaints14d + delayedOrCancelledTrips14d
```

- `unresolvedComplaints14d`: count of complaints in the area with status `OPEN`, `ACKNOWLEDGED`, or `IN_PROGRESS` created in the last 14 days.
- `delayedOrCancelledTrips14d`: count of trips in the area with status `DELAYED` or `CANCELLED` scheduled in the last 14 days.
- Unresolved complaints older than 14 days remain visible in the Area Admin inbox and are flagged **Overdue**.

## Demo only

Seeded credentials for local pilot verification (accounts created or reset by the Super Admin force a password change on first login; enforce password rotation for any real deployment):

| Role | Admin ID | Password | Area |
| --- | --- | --- | --- |
| Super Admin | `MNG-SUP-01` | `Neeru@2026` | All areas |
| Area Admin | `MNG-KDR-01` | `Neeru@2026` | Kadri |
| Area Admin | `MNG-KNK-01` | `Neeru@2026` | Kankanady |
| Area Admin | `MNG-BEJ-01` | `Neeru@2026` | Bejai |
| Area Admin | `MNG-KLS-01` | `Neeru@2026` | Kulshekar |
| Area Admin | `MNG-SRT-01` | `Neeru@2026` | Surathkal |
| Area Admin | `MNG-ADY-01` | `Neeru@2026` | Adyar |
