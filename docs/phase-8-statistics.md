# Phase 8 – Statistics

A dashboard-like statistics page on top of what is already booked, separate from the overview and the month closing.

## Usage

### Statistics (`/statistics`)
- Sidebar group "Zeit", after "Übersicht".
- Switch the **range** at the top right: **Monat** (month, default), **Jahr** (year) or **Frei** (custom).
  - Browse month/year with `‹ ›` (`?mode=month|year|custom`, `?date=<date>`).
  - Custom: two date fields (`?mode=custom&from=…&to=…`), at most one year.
  - An invalid custom range shows the same German error text style as the overview.
- Card grid, one column on narrow screens, two from `lg`, so later statistics can be added as cards without restructuring.
- **Card "Arbeitsort":** donut chart (Homeoffice, Büro) and a legend row each with label, booked hours (`h:mm`), share in percent, number of days and the average per day ("Ø/Tag"). Below, a muted row "ohne Angabe" with the booked hours and days of workdays that have bookings but no location; it is outside the chart and the percentages, and its average column shows "–".
  - Below the legend, a sentence compares the two averages: "Im Homeoffice arbeitest du im Schnitt <Dauer> mehr/weniger pro Tag." when both locations have at least 3 counting days, "Im Homeoffice und im Büro arbeitest du im Schnitt etwa gleich lang." when the rounded difference is under 15 minutes, or "Noch zu wenige Tage für einen Vergleich." when either location has fewer than 3 counting days.
  - No booked hours in the range: empty state "Windstill – in diesem Zeitraum ist nichts gebucht."
  - Booked hours but no location at all: the chart is replaced by "Noch keine Arbeitsorte erfasst."; the "ohne Angabe" row stays.
- **Card "Arbeitszeiten":** two values "Beginn" and "Ende" as clock times (median over the counting days, snapped to the 15-minute grid), each with a line "meist zwischen <Uhrzeit> und <Uhrzeit>" (25th/75th percentile, also snapped) and a shared footer "aus <n> Tagen".
  - Fewer than `MIN_SPAN_DAYS` counting days (but something booked in the range): "Noch zu wenige Tage." instead of the values.
  - No booked hours in the range: the same empty state as "Arbeitsort".
- **Card "Wochentage":** one row per weekday (Mo–So) in order. The configured workdays always get a row; Saturday, Sunday or any other non-workday weekday only gets a row if something is booked on that weekday in the range. Each row shows the weekday label, a bar (length = average relative to the largest average and the daily target), "Ø h:mm" (or "–" without counting days), the total booked minutes and the number of counting days ("n T."). A row without counting days shows no bar. A thin marker across every bar shows the daily target (`targetPerDayMin`), labelled "Soll <Dauer>" for screen readers.
  - No booked hours in the range: the same empty state as "Arbeitsort".
- **Card "Konten":** share of booked work minutes per account, month by month. In year and custom mode it covers every calendar month overlapping the chosen range (the first and last month clipped to the range); in month mode it covers the 6 months ending with the chosen month. One row per month (oldest first): month label ("Jan 26"), a full-width 100 % stacked bar with one segment per account and the month's total hours on the right; a month without bookings shows an empty track and "0:00". Below the rows, a legend lists each segment (colour dot, name, hours, share over the card's whole range). A switch "Archivierte einbeziehen" in the card header (on by default) leaves out blocks of archived accounts entirely when switched off, including from the top-5 pick and the month totals; it is not persisted.
  - Hovering or focusing a segment shows a tooltip "<Konto> · <h:mm> h · <n> %" for that month; tapping a segment on a touch device shows the same content.
  - No booked hours in the card's months: the same empty state as "Arbeitsort".
- Refreshes on return like the other pages (focus refresh).

## Business rules & decisions

Pure function `summarizeWorkLocations` in `shared/utils/workLocation.ts` (tests: `tests/workLocation.test.ts`).

- **Only booked work blocks** count, like the overview; planned blocks do not appear.
- **Shares** are of Homeoffice + Büro minutes only, `null` when that sum is 0; the office share is `100 − home share` so the two always add up to 100 %.
- **"ohne Angabe"** counts only workdays that have bookings but no location; a day with a location but no bookings counts with 0 minutes. `bookedMinutes` covers every booked block in the range, independent of location, and decides the empty state.
- A half-vacation day with a location counts with its booked hours, like any other day.
- **Average per day ("Ø/Tag")**: a day counts for a location's average only if it has that location, at least one booked block and is not a half-vacation day; days with a location but no bookings and half-vacation days do not lower the average, and planned blocks never count. A location with no counting day shows "–". The comparison sentence needs `MIN_COMPARISON_DAYS = 3` counting days on both sides; its duration is the absolute difference of the two averages rounded to the 15-minute grid (`describeLocationDifference`), with "etwa gleich lang" below that grid step.
- **Chart:** shadcn-vue `chart` (Unovis donut), same approach as the balance history chart in the overview; the background ring is disabled to avoid a light flash on the dark theme.
- **Typical start/end of the working day**: pure function `summarizeDaySpans` in `shared/utils/statistics.ts` (tests: `tests/statistics.test.ts`), with `percentile` (sorted copy, linear interpolation between the two nearest ranks) as a building block.
  - A day's start/end is the start of its first booked work block / the end of its last; breaks and planned blocks never count, and a gap between blocks does not split the day.
  - A day only counts (towards `days`) if it is a weekday among the configured workdays, not a holiday, day type `work`, and has at least one booked work block; weekends, holidays, vacation, half-vacation, sick and flex days are left out even with bookings. `bookedDays` counts every day with a booked block regardless of type and drives the empty state.
  - `start`/`end` are `null` below `MIN_SPAN_DAYS = 3` counting days; otherwise each is `{ median, lower, upper }` in minutes since midnight (25th/75th percentile), snapped to the 15-minute grid.
- **Hours per weekday**: pure function `summarizeWeekdays` in `shared/utils/statistics.ts`, sharing the counting-day predicate `isCountingDay` with `summarizeDaySpans`.
  - One entry per ISO weekday that is a configured workday or has booked minutes, sorted Mo–So: `{ weekday, totalMinutes, countingDays, averageMinutes }`.
  - `totalMinutes` is every booked work block on that weekday in the range regardless of day type (half-vacation days included); planned blocks and breaks never count.
  - `averageMinutes` is `totalMinutes` of the counting days divided by `countingDays`, `null` without a counting day.
- **Account shares over months**: pure functions `accountMonthsRange` and `summarizeAccountMonths` in `shared/utils/statistics.ts`.
  - `accountMonthsRange(mode, from, to)` returns the month list: 6 months ending with the month containing `from` in month mode; every month overlapping `[from, to]` in year/custom mode, the first and last clipped to the range.
  - `summarizeAccountMonths(months, blocks, accounts, options)` shares are of all booked work minutes of a month; booked blocks without an account form the "ohne Konto" segment. The `topCount` (`TOP_ACCOUNT_COUNT = 5`) accounts by minutes over the whole range get their own segment; the rest are merged into "Sonstige". Segment order is the same in every month: the top accounts by minutes descending, then "Sonstige", then "ohne Konto". `options.includeArchived: false` drops blocks of archived accounts before computing totals, shares and the top-N pick.

## Data model & API

No schema change; computed on request, nothing is stored.

| Route | Purpose |
|---|---|
| `GET /api/statistics/work-location?from&to` | `WorkLocationSummary` (`home`/`office`/`unknown`: `{ minutes, days, averageDays, averageMinutes }`, `bookedMinutes`, `homeShare`, `officeShare`, `homeDifferenceMinutes`) |
| `GET /api/statistics/day-span?from&to` | `DaySpanSummary` (`days`, `bookedDays`, `start`/`end`: `SpanStats | null` with `{ median, lower, upper }`) |
| `GET /api/statistics/weekdays?from&to` | `{ bookedMinutes, targetPerDayMin, weekdays: WeekdaySummary[] }` |
| `GET /api/statistics/account-months?from&to&mode&includeArchived` | `AccountMonthsSummary` (`totalMinutes`, `segments: AccountSegment[]`, `months: { month, totalMinutes, parts: AccountMonthPart[] }[]`) |

## Open / known limits

- No split per task; further statistics are separate items.
