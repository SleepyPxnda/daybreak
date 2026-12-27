<h1 align="center">☀️ daybreak</h1>

<p align="center">
  <strong>Personal work dashboard: plan and book time, hours balance, vacation, todos, notes and your meetings in one place.</strong><br>
  Single user · self-hosted · one SQLite file
</p>

<p align="center">
  <a href="https://github.com/SleepyPxnda/daybreak/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SleepyPxnda/daybreak/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/SleepyPxnda/daybreak/releases"><img alt="Release" src="https://img.shields.io/github/v/release/SleepyPxnda/daybreak"></a>
  <a href="https://github.com/SleepyPxnda/daybreak/pkgs/container/daybreak"><img alt="Docker" src="https://img.shields.io/badge/ghcr.io-daybreak-blue?logo=docker"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow"></a>
</p>

![Today: timeline, quick input and todos](docs/screenshots/today.jpg)

Daybreak replaces slips of paper, Excel timesheets and the three note apps you would otherwise keep open side by side. Plan the day in the morning, open the "Daily" page for the stand-up, book by keyboard during the day, close the day in the evening. At the end of the month, the hours per account are ready to be transferred into the company tool.

> [!NOTE]
> The UI is in German. Holidays come from [feiertagejs](https://github.com/sfakir/feiertagejs) (federal state selectable).

## Features

- **Daily** (`/daily`): a stand-up dashboard with what was done on the last working day (done todos and entries), today's entries and plan with open todos grouped by task (tick them or add one with the "Todo" button) and other due todos and waiting-for items, a "Kommende Tage" strip with the next 7 working days (holidays, absences, number of meetings, due items; click a day for its meetings) and the next vacation.
- **Today** (`/`): day timeline on a 15-minute grid: drag, plan, book and split blocks; "Wie gestern" (copy yesterday) and day closing. A "Todos" card shows the open todos of the current task, of the other tasks planned today and the loose ones; add, assign, tick and drag them onto the timeline there.
- **Entries** (`/`): short lines about the day in the \"Einträge\" card, with an optional category (Problem, Gelernt, Info, Meeting) and task; the fifth choice \"Todo\" saves a todo instead. `Ctrl+K` finds them. Quick input: `ng Index fehlte` (learned), `np GB-114 Cache läuft voll` (problem), also `ni` and `nm`.
- **Quick input** (`Ctrl+K` / `⌘K`): book, plan, create todos, search and navigate with short commands, e.g. `2h GB-114 Review`, `9:00-10:30 mtg`, `plan 3h KP-57 morgen`, `t GB-114 Review nachreichen`, `tl Steuer machen`; the preview sits in a fixed line, so nothing below jumps while typing.
- **Accounts & tasks** (`/accounts`): account → task → blocks; blocks can also go directly onto an account (e.g. company meeting). Tasks have a key, an estimate and booked time, their own todos with an optional comment per done todo, shown as progress (`<done>/<total>`) in the task list, and a "Verlauf" card with the full history (entries, done todos, linked notes, created/closed), newest first and grouped by day. Quick input: `l <text>` for an entry on the current task, `s <text>` for a todo on the current task.
- **Templates**: recurring appointments (daily, jour fixe …) with weekdays, interval and exceptions.
- **Hours balance**: target/actual/balance per day, month and in total, including holidays (federal state selectable) and a history chart.
- **Overview** (`/overview`): booked time by account → task → day for a week, a month or a custom range; month closing for transferring into the company tool, optionally in decimal hours.
- **Calendar & vacation** (`/calendar`): year calendar for vacation, half days, sick days, flex days and blockers; vacation account with entitlement, carryover and a notice before the next vacation.
- **Week** (`/week`): timelines of all weekdays one below the other, planning by drag and drop, day and week totals with balance.
- **Todos & waiting for** (`/todos`): loose todos split into near-term (`t …`) and long-term (`tl …`), and a list "An Aufgaben" with the todos of all tasks. A long-term todo moves up to near-term 7 days before its due date. Waiting-for items keep a follow-up date; everything can be linked to tasks or accounts.
- **Notes** (`/notes`): plain-text notes in three kinds (meeting, problem, info) with kind filter, tags, search and pinned notes on the "Heute" (today) page; each task page groups its linked notes by kind. Quick input: `n <title>`.
- **Calendar sync** (`/settings`): paste the ICS link of a published calendar (e.g. Outlook → "Kalender veröffentlichen"). Meetings of the next 14 days show up as planned blocks on the 15-minute grid and follow the event when it moves or is cancelled; booked blocks and past days are never touched. Unmatched meetings go to a default account; reassigning one applies to its whole series. Meetings that would overlap an existing block are listed instead of dropped. Read-only: nothing is written back.
- **Statistics** (`/statistics`): work location share (Homeoffice/Büro) and hours per day by location, typical start and end of the day, hours per weekday and account shares month by month.
- **Work location**: one-click Homeoffice/Büro toggle per day on "Heute" and `/week`, with month totals in the month closing.
- **App version**: the sidebar footer shows the running release, linking to its GitHub release notes; a local build without a tag shows `dev · <commit>`.

Just one dark, warm theme.

![Daily: last working day, today and the coming days](docs/screenshots/daily.jpg)

| Week | Overview |
|---|---|
| ![Week](docs/screenshots/week.jpg) | ![Overview](docs/screenshots/overview.jpg) |

## Quick start with Docker

Images for `linux/amd64` and `linux/arm64` are published to `ghcr.io/sleepypxnda/daybreak` with every GitHub release.

```yaml
# docker-compose.yml
services:
  daybreak:
    image: ghcr.io/sleepypxnda/daybreak:latest
    ports: ["3000:3000"]
    volumes: ["./data:/data"]
    environment:
      - TZ=Europe/Berlin
      - DAYBREAK_PASSWORD=a-long-password   # optional, see below
    restart: unless-stopped
```

```bash
docker compose up -d   # http://localhost:3000
```

> [!WARNING]
> Without `DAYBREAK_PASSWORD`, anyone with network access has full access to the data. Do not expose it to the internet unprotected.

Database migrations run automatically at startup. Make a backup before updating to a release whose notes mention a migration. For a backup, a copy of `data/daybreak.db` is enough.

| Variable | Default | Meaning |
|---|---|---|
| `DAYBREAK_PASSWORD` | none | Enables Basic Auth (any username). Without a password the app is open, so run it only locally or behind a protected reverse proxy. |
| `DATABASE_URL` | `file:/data/daybreak.db` | Path to the SQLite file |
| `TZ` | `Europe/Berlin` | Time zone for day boundaries |
| `PORT` | `3000` | HTTP port |

Tags: `latest`, `X.Y.Z` and `X.Y` (e.g. `ghcr.io/sleepypxnda/daybreak:1.11.0`).

## Development

Requirements: Node 22+, pnpm.

```bash
pnpm install
pnpm db:seed   # optional: fill the DB with test data (empties it first!)
pnpm dev       # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm test` | Vitest (business logic in `shared/utils/`) |
| `pnpm lint` / `pnpm typecheck` | ESLint / vue-tsc |
| `pnpm build` | Production build |
| `pnpm db:generate` | Generate a migration from `server/db/schema.ts` |
| `pnpm db:seed` | Create ~2 months of sample data around today |
| `docker compose up --build` | Build and start the production image locally |

The local database lives at `data/daybreak.db` (gitignored).

**Stack:** Nuxt 4 · shadcn-vue (Reka UI) · Tailwind CSS v4 · Drizzle ORM + SQLite (libsql) · date-fns · feiertagejs · zod · Vitest

### Project structure

```
app/          Nuxt frontend (pages, components, composables)
server/       API routes, DB schema and client, server utils
shared/utils/ Pure business logic (parser, target/balance, vacation …) with tests
drizzle/      SQL migrations
docs/         Documentation per phase
scripts/      Dev scripts (seed)
```

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture and decisions
- [`docs/SPEC.md`](docs/SPEC.md): scope per area
- [`CHANGELOG.md`](CHANGELOG.md): changes per release

## Release

A GitHub release with the tag `vX.Y.Z` builds and publishes the Docker image (`.github/workflows/docker.yml`). The version shown in the app comes from that tag. CI (lint, typecheck, tests, build) runs on every push.

## License

[MIT](LICENSE) © 2026 SleepyPxnda
