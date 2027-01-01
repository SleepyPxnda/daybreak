# Changelog

## Unreleased

- Deleting a block (menu or dialog) or a todo (archive or dialog) and ticking a todo on a task now show a toast with "Rückgängig". A restored block keeps its time, status, assignment, note and its link to the recurring block or calendar event; if its slot is taken by then, an error shows and nothing is overwritten. A restored todo keeps its done date, comment and position.
- Fixed: the day dialog on "Heute" now shows a stored "Soll abweichend" and keeps it when only the day type or note changes. Before, "Übernehmen" removed it without a message and changed the hours balance; now only clearing the field removes it.
- Timeline blocks are easier to read: `/week` shows only the task key (or the title when there is no key) and no time, "Heute" shows the time only when it fits completely, and text in planned blocks is no longer dimmed and their dashed border has the account colour.

## v1.13.0 · 2026-12-28

- "Heute" is slimmer: the quick input line, "Wie gestern" and the day closing (including "Plan übernehmen" and the `/?dayClosing=1` link) are gone. Quick input stays in `Ctrl+K`, and a planned block is still booked with a right click. The end-of-day notification is now titled "Feierabend" and opens "Heute".
- Select fields look and open the same everywhere: the list opens below the field with even padding, and choosing a task or an account uses the same select with account colour and task key on every page.

## v1.12.0 · 2026-12-28

- New day entries: a short line with a time, an optional category (Problem, Gelernt, Info, Meeting) and an optional task, written in the "Einträge" card on "Heute" or with `nm`/`np`/`ni`/`ng` (these no longer create notes), shown on "Daily" and in the task history, and found by `Ctrl+K`. They replace the task log and the "Daily-Notiz" field; daily notes written so far stay under "Notizen". A database migration turns every log entry into an entry, so make a backup before updating.
- Task steps and "Merker" are now one kind of entry, "Todos": "Heute" has a single "Todos" card grouped by task with an add field and task select, `t`/`tl` accept a task key, the task page, `/todos` and "Daily" work on the same todos, and each task's add field sits at the top. A database migration turns every existing step into a todo, so make a backup before updating.

## v1.11.0 · 2026-12-21

- The "Daily" page now has a "Kommende Tage" strip showing the next 7 workdays: a tile per day with holidays, absences, the number of calendar meetings and due reminders or waiting-for items, and a popover with the day's meetings, due items and a link to open that day.
- New "Daily" page (`/daily`) for the daily stand-up: a "Gestern" card with the last workday's activity (tasks and accounts with their done steps, log entries and closed badge), a "Heute" card with the plan, tickable open steps and due reminders/waiting-for items, a vacation chip in the header and an autosaving "Daily-Notiz" linked to a meeting note for that day.
- A task page now has a "Verlauf" card below "Schritte" with its full history, newest first and grouped by day: the person's own log entries, done steps with comments, linked notes and when the task was created or closed, plus the booked time per day; log entries can be edited inline and deleted with undo. Quick input gets `l <text>` for a log entry and `s <text>` for a step, both targeting a task key or the current task the same way `nm`/`np`/`ni` do.
- A task can now keep a checklist of its steps: a "Schritte" card on the task page to add, tick (with an optional comment), edit, reorder and delete steps; `/accounts` shows a task's progress as `<done>/<total>`; "Heute" gets a "Schritte" card for the open steps of the current task; closing a task with open steps asks for confirmation first.

## v1.10.1 · 2026-12-15

- Fixed: the Homeoffice/Büro toggle showed odd corners and a doubled edge on the selected segment; segments are now square inside the rounded group, the selection is shown by its tint and icon colour only, and keyboard focus uses the 2px accent ring.

## v1.10.0 · 2026-12-15

- The sidebar footer now shows the running app version (`v<x.y.z>`), linking to its GitHub release notes; a local build without a release tag shows `dev · <commit>` instead.

## v1.9.0 · 2026-12-15

- Meetings from a published calendar (ICS link, e.g. Outlook) now show up on the timeline: a new "Kalender" section in settings takes the URL and an account for unmatched meetings, and upcoming events become planned blocks (recognisable by a small calendar icon) that follow the event when it moves and are removed when it is cancelled; events that would overlap an existing block are listed in a conflicts dialog instead of being dropped. Reassigning a calendar block's account or task applies to its whole event series by default, with a per-occurrence override; a single unreadable event in the calendar is skipped (and counted) instead of rejecting the whole file, and an HTML "publish calendar" link gets its own error message.
- Removed daily topics: the `d …` reminder kind is gone. A data migration turns every existing daily topic into a reminder (open ones appended after existing open reminders, done ones keep their done date); the "Merker" page now shows two lists (reminders, waiting for) instead of three.
- Reminders now split into near-term ("Zeitnah") and long-term ("Langfristig"): `tl …` creates a long-term reminder (`t …` stays near-term), a long-term reminder counts as near-term from 7 days before its due date, `/todos` shows both as separate lists next to "Warten auf" with a move button per row, and "Heute" counts only near-term reminders in the "Merker" card. A migration sets every existing reminder to near-term. The "Merker" card on "Heute" also shows a muted "+ n langfristig" link to the long-term list, and a reminder shown in "Zeitnah" only because its due date is near carries a small "langfristig" label.

## v1.8.0 · 2026-12-14

- Quick input no longer shifts the timeline: the preview, an error or the search hint always sit in one reserved line below the input, and several matches now open a popover with the candidates (account colour, task key, title) instead of a row of buttons; arrow keys move the highlight, Enter books the highlighted candidate, Esc closes the popover first and clears the input on a second press.

## v1.7.0 · 2026-12-07

- New "Statistiken" page (`/statistics`) with dashboard-like cards, computed on request: a first card "Arbeitsort" shows the share of booked hours in Homeoffice vs. Büro for a browsable month, year or custom range, with a separate "ohne Angabe" row for workdays booked without a location.
- The "Arbeitsort" card also shows the average booked hours per day ("Ø/Tag") for Homeoffice and Büro, and a sentence comparing the two averages (or "Noch zu wenige Tage für einen Vergleich." with too little data).
- A new card "Arbeitszeiten" on `/statistics` shows the typical start and end of the working day for the chosen range (median, snapped to the 15-minute grid) with the usual spread ("meist zwischen …") and the number of counting days, or "Noch zu wenige Tage." / "Windstill …" with too little data.
- A new card "Wochentage" on `/statistics` shows the booked hours per weekday for the chosen range, one row per weekday (Mo–So) with a bar, the average, the total and the number of counting days; a marker across the bars shows the daily target.
- A new card "Konten" on `/statistics` shows the share of booked hours per account, month by month: one row per month with a stacked bar (top 5 accounts, "Sonstige" and "ohne Konto") and the month's total, a legend with totals and shares over the whole range, and a switch "Archivierte einbeziehen" to leave out archived accounts.
- The work location is set with a one-click toggle next to the day button on "Heute" and a compact one per day row on `/week` instead of the "Arbeitsort" select.

## v1.6.0 · 2026-12-03

- Fixed: typing digits into a "Von"/"Bis" time field (block dialog, template dialog, settings) snapped to the 15-minute grid on every keystroke, so typing "1045" briefly showed "10:05". The field now keeps the typed value while focused and snaps on blur or Enter; arrow keys and the clock picker are unchanged.
- Month closing: the location and holiday badges no longer overlap the Ist/Soll column at normal desktop width; the label moves to its own line below the narrowest widths instead.
- Fixed: "Von"/"Bis" in the block dialog, the template dialog and "Einstellungen" showed plain minute numbers instead of a time field, because `TimeInput` resolved to the shadcn `Input` through Nuxt's auto-import. The three consumers now import `TimeInput` explicitly.
- Days can be marked as Homeoffice or Büro for payroll: buttons in the calendar action bar, an "Arbeitsort" select on "Heute", a marker in the calendar and a badge with month totals in the month closing. Adds a migration (`day.location`).

## v1.5.0 · 2026-11-24

- Small fixes: Enter in the `[[` picker inserts the first listed result, a new note from a stale `?account=` link no longer fails, `/?dayClosing=1` opens the day closing on a fresh load, pinning no longer changes the note's "Gespeichert" time, the vacation card never shows "−0" and no longer drops identical handed-on rows, account drag and drop on `/accounts` drops in gaps and never leaves a hidden row, and the grip, tag filter and long tag and account names are more accessible.
- Internal clean-up without visible change: remaining German-era identifiers and keys renamed, duplicated normalizers, note kind lookups and the vacation hand-on rule merged into one definition each, and a vacation test that did not check the allocation order fixed.
- Notes page reworked: a calmer list grouped by pinned, today, this week and month with kind, account and tag filters (`?account=`), a lighter editor, and references between notes and tasks by typing `[[` (`[[#<id> …]]`, `[[<task key>]]`) with "Verweist auf" / "Erwähnt in" lists and mentions on the task page; long titles are cut off instead of overflowing.

## v1.4.0 · 2026-11-23

- Notes have a kind (Meeting, Problem, Info) with a filter on `/notes`, `nm`/`np`/`ni` quick input (optionally with a task key), and the task page shows its notes grouped by kind and readable in place; the note editor is now a plain text field (the Markdown preview is removed), pinning no longer changes a note's last-changed time, narrow screens show list or editor, and deleting a task keeps its notes on the account. Adds a migration (`note.kind`).

## v1.3.0 · 2026-11-20

- Data refreshes when the tab or window comes back to the foreground (blocks and balance from another tab or device, Today and week page move to the new day after midnight); nothing changes while the server is unreachable, and unsaved input in dialogs and the settings form is kept.
- Vacation entitlement entries (for example special leave) can have a validity window ("Gültig ab" / "Gültig bis", also across New Year): they are used first, unused days are forfeited after the window and shown as "verfallen", and what is left is handed on to the next year. Adds a migration (`vacation_entitlement.valid_from`, `valid_until`).
- Accounts can be sorted by drag and drop on `/accounts`; the saved order applies everywhere accounts are listed, including the overview and the month closing (archived accounts last). Adds a migration (`account.sort_order`).
- **Breaking: all code names are English now** (the UI stays German). Back up your database file (`data/daybreak.db`) before upgrading.
  - **Database:** two migrations rename tables, columns and stored values to English and rewrite the settings keys. They run automatically at startup and are one-way: a migrated database does not work with an older image.
  - **API paths** changed (for example `/api/konten` → `/api/accounts`, `/api/aufgaben` → `/api/tasks`, `/api/saldo` → `/api/balance`, `/api/uebersicht` → `/api/overview`, `/api/notizen` → `/api/notes`, `/api/vorlagen` → `/api/templates`, `/api/urlaub` → `/api/vacation`, `/api/tage` → `/api/days`, `/api/suche` → `/api/search`); query parameters and JSON fields are English too. See `docs/` for the current routes.
  - **Page URLs** changed. The old URLs are not redirected, so **bookmarks need to be set again**:

    | Old URL | New URL |
    |---|---|
    | `/woche` | `/week` |
    | `/uebersicht` | `/overview` |
    | `/kalender` | `/calendar` |
    | `/notizen` | `/notes` |
    | `/konten` | `/accounts` |
    | `/aufgaben/<id>` | `/tasks/<id>` |
    | `/einstellungen` (`#urlaub`) | `/settings` (`#vacation`) |

    `/` and `/todos` stay. Page query parameters changed as well: `?datum` → `?date`, `?abschluss=1` → `?dayClosing=1`, `?woche` → `?week`, `?modus=monat|woche|frei|abschluss` → `?mode=month|week|custom|month-closing`, `?von`/`?bis` → `?from`/`?to`, `?jahr` → `?year`, `?konto` → `?accountId`.
  - **Browser preferences reset once:** the state of the booking notifications (which reminders were already shown today) and the decimal-hours toggle of the month closing. Set the toggle again if you use it.
- Project docs: `docs/ARCHITECTURE.md`, `docs/SPEC.md`, conventions in `CLAUDE.md`; implementation plan removed from the repo. The README and all docs are in English now (the UI stays German).
