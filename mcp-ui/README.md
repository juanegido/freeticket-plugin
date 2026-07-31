# mcp-ui for FreeTicket — Hito 5, and the visual half of Hito 8

`ROADMAP-AI-FIRST.md` defines mcp-ui as milestone 5 (B2B) plus the `mcp-ui B2C`
block of milestone 8. **Every checkbox in both is empty.** This is an
implementation of them: eleven renders across the two brand surfaces, the `withUi`
helper the roadmap specifies, fixtures, snapshot tests, and a preview gallery you
can open without credentials or a running MCP server.

The premise, in the roadmap's own words: *"el agente razona con el JSON; el humano
ve la UI. Render puro del payload — cero lógica de negocio en la UI."*

## See it

```bash
npx tsx scripts/render-previews.ts
python3 -m http.server -d preview 8080
```

Then open <http://localhost:8080>. The gallery's iframes need `http://`; the
individual files open fine over `file://` too. `preview/` is committed, so
reviewing a change needs no toolchain at all.

## What's here

| Render | Tool | Surface |
|---|---|---|
| `reports-summary` | `reports_summary` | dashboard |
| `reports-timeseries` | `reports_timeseries` | dashboard |
| `reports-inventory` | `reports_inventory` | dashboard |
| `tickets-access` | `tickets_access` / `tickets_checkin` | dashboard |
| `confirm-destructive` | `*_delete`, `sales_refund`, `sales_cancel`, `subscriptions_cancel` | dashboard |
| `public-events-list` | `public_events_list` | stage |
| `public-order` | `public_orders_create` / `public_orders_get` | stage |
| `roast-verdict` | `freeticket-roast` (skill, not an API tool) | stage |
| `logia-scorecard` | `freeticket-roast` · modo batalla | stage |

`roast-verdict` is the odd one out: it renders a payload the **skill** composes,
not an API response. Same rules apply — it may only show a show it read from the
live catalogue, the evidence is quoted from that event's own `description`, and
it deliberately has **no buy button**. The CTA opens the event page; the order is
only ever created after an explicit confirmation through `freeticket-comprar`.

`logia-scorecard` scores five axes that are all the **same magnitude** (0–4 of
"how well made"), not five categories — so one hue at varying length, never a
colour per axis. A rainbow there would imply the axes compete. It also cannot
leak disqualified content: when an entry scores zero for attacking a trait, the
payload carries the *category* and not the text, so the render has nothing to
print.

Two surfaces because design.md says so: `stage` (black) is B2C, `dashboard`
(light) is B2B. Not a theme toggle — a fixed split by audience.

## Wiring it in

`withUi` wraps `run()` rather than replacing it, so the JSON block stays byte-identical:

```ts
import { renderReportsSummary, UI_URI, withUi } from "../ui";

server.tool(
  "reports_summary",
  "Resumen del período (GET /reports/summary).",
  { from: z.string().optional(), to: z.string().optional() },
  async (query) =>
    withUi(getReportsSummary({ query, client }), {
      uri: UI_URI.reportsSummary,
      render: renderReportsSummary,
    }),
);
```

Three guarantees, each with a test:

- **Text first, resource second.** A client with no UI support ignores the
  resource and sees exactly what it saw before.
- **Errors are never decorated.** `isError` passes straight through, JSON only.
- **A broken render degrades to JSON.** If `render()` throws it's logged and the
  tool still returns its payload. A presentation bug must not break a tool.

## Design decisions worth defending

**The palette was computed, not eyeballed.** The mandated chart tokens
(`#FFD102, #1EBBB2, #5615C1, #FF4D2E, #999999`) were run through a
colour-vision validator against both surfaces:

- **CVD separation passes** on both — worst adjacent pair ΔE 13.2 (deuteranopia),
  23.8 (tritanopia). The palette is colourblind-safe as specified. Good news, and
  worth knowing rather than assuming.
- **Contrast warns:** `--chart-1` is **1.42:1** on the light dashboard surface.
  Below 3:1 a fill cannot carry meaning alone, and the required relief is visible
  labels or a table view. Both ship: direct labels on the peak and last bars, and
  a data table under every chart. This is why `reports-timeseries` has its table
  open by default.

**No dual-axis charts, anywhere.** `ReportTimeseriesRow` carries `revenue`,
`ticketsSold` and `salesCount`. Money and unit counts are different scales;
overlaying them on two y-axes invites a comparison that isn't real. One series is
plotted, the other two live in the table.

**`reports_summary` gets no chart at all.** It returns four scalars for one
period. Four bars with no time axis add nothing to four numbers, so the hero
number *is* the visualisation.

**Self-contained means self-contained.** No `<img>`, no `<script>`, no `<link>`,
no `@import`, no remote fonts. Event cover art lives on Supabase, so loading it
from a sandboxed iframe would be an external request — the covers are *drawn*
instead, as a brand gradient derived deterministically from the slug. Archivo is
declared and degrades to the system stack. Tests assert all of this.

**The destructive preview has no confirm button.** It shows what will break and
says plainly that nothing has run. A button there would either be a lie or
genuinely dangerous. Confirmation stays where it belongs: the human's words in
the chat.

## Two contract observations from building this

Neither is patched in the client — same rule of gold as everywhere else.

1. **`ReportTimeseriesRow` has no `currency`,** while `ReportSummary` does. A
   timeseries render therefore cannot label its own axis with a currency. Rather
   than hardcode `"COP"` and lie to an organiser billing in USD or MXN, the
   tooltip and axis show bare numbers. Adding `currency` to the row (or to a
   `meta`) would fix it.
2. **`PublicEventSummary` has no `timezone`,** only `nextDate` in UTC. Since 47
   of 50 live events fall on a different calendar day in UTC than locally, a
   catalogue card structurally cannot render the right date from that payload
   alone. `renderPublicEventsList` takes an explicit `tz` (default
   `America/Bogota`, which is every event in the current catalogue) and says so in
   the footer. A `timezone` field — or a pre-localised label — would remove the
   guess.

## Tests

```bash
npx vitest run
```

Snapshots catch unintended visual change. The invariants are the part that
matters — they turn design.md into assertions: no `#000000`, no voseo in
buyer-facing copy, `prefers-reduced-motion` honoured, payload HTML escaped, COP
formatted as whole units, timestamps rendered in the event's zone and never as
raw UTC, and no construct that would trigger a network request.

`package.json` here exists only so this folder can be reviewed standalone. Merged
into `freeticket-mcp`, delete it — the parent already has `tsx` and `vitest`, and
`src/ui/` drops in as-is.
