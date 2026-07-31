<div align="center">

# freeticket-plugin

**The four milestones FreeTicket's own public roadmap still lists as unbuilt — built. The buyer skill that blocks `@freeticket/mcp` 1.0.0, the Claude Code plugin meant to ship it, eleven mcp-ui renders, and La LogIA — a roast-battle agent built on a show they are selling right now.**

[![License: MIT](https://img.shields.io/badge/License-MIT-07C2BA.svg)](./LICENSE)

</div>

---

## What this is

FreeTicket publishes its AI roadmap in the open at
[`AppFreeticket/ai-native`](https://github.com/AppFreeticket/ai-native). Four of
its milestones are still empty boxes:

| Milestone | Status per their roadmap | Status in reality |
|---|---|---|
| **Hito 9** — skill `freeticket-comprar`, the GA 1.0.0 blocker | ⬜ pending | [`agent-skills`](https://github.com/AppFreeticket/agent-skills) ships 2 skills; this one is absent |
| **Hito 6** — `freeticket-plugin` + `claude-marketplace` | ⬜ pending | both repos return **404** |
| **Hito 5** + the `mcp-ui B2C` block of **Hito 8** — visual renders | ⬜ every box | nothing in `freeticket-mcp` 0.11.0 |

Hito 9's only dependency — the `public_*` MCP tools and the B2C contract — is
already ✅ done. So the buyer skill was unblocked and unwritten.

This repo builds all of them, plus one thing that isn't on the roadmap:

- **[`skills/freeticket-comprar/`](./skills/freeticket-comprar/SKILL.md)** — the
  buyer skill (Hito 9). No credentials, no install: plain HTTP to the public B2C API.
- **[`.claude-plugin/`](./.claude-plugin)** — plugin + marketplace manifests (Hito 6).
- **[`skills/freeticket-roast/`](./skills/freeticket-roast/SKILL.md)** — a comedy
  concierge that roasts you into a ticket. Their catalogue is stand-up; a polite
  filter form is the wrong voice for a company whose shows are called
  `¡QUÉ HPUTA TERAPIA!`.
- **[`mcp-ui/`](./mcp-ui)** — eleven `ui://` renders across both brand surfaces,
  the `withUi` helper, fixtures, 44 tests (Hito 5 + Hito 8). Run
  `npx tsx scripts/render-previews.ts` and open `preview/` — no MCP server or
  credentials needed to review it.

## The bug I found on the way in

`GET /api/public/events?city=…` **returns zero results for every value ever
passed to it** — including the byte-identical strings the API itself emits.

```
Baseline, no filter:        27 events with "city": "Bogotá"
?city=Bogotá            →   0 results
?city=Bogota            →   0 results        (not an accent problem)
?city=BOGOTÁ            →   0 results        (not a case problem)
?city=Mosquera          →   0 results        (venue fully linked, city on the date object)

Control — same endpoint:
?q=gordo                →  14 results   ✅
?from=2026-08-01T…      →  20 results   ✅
?sort=price_desc        →   3 results   ✅
?page=2&pageSize=3      →   3 results   ✅
```

Every other filter works, which isolates the fault to `city` alone. It is the
**primary discovery filter for a buyer's agent** — "¿qué hay en Bogotá este fin
de semana?" is the single most common buyer intent, and today it answers *"no
hay eventos"* to a catalogue of 27 shows in that exact city.

**It is already shipped to agents.** `@freeticket/mcp` 0.10.0 added
`POST /mcp/public`, an anonymous endpoint serving the B2C tools, and it is live in
production right now. Its `public_events_list` tool exposes `city` as a parameter
described *"Filtrar por ciudad"*. Called with no credentials at all:

```
public_events_list(city: "Bogotá")  →   0 events
public_events_list(pageSize: "50")  →  50 events   (27 of them in Bogotá)
```

So any claude.ai user who connects FreeTicket and asks for events in their city
gets an empty answer today. The MCP client is **not** at fault —
`src/tools/public.ts` passes `city` through as a plain `z.string().optional()`.
The fault is server-side in free-admin's `/api/public/events` handler.

Reproduce it yourself in about four seconds:

```bash
./findings/repro-city-filter.sh
```

Read-only, sends nothing, creates nothing.

Two smaller contract gaps came out of the same pass: `GET /events` returns **no
`meta`** despite accepting `page`/`pageSize`, so an agent can't know whether more
pages exist; and `pageSize=51` returns **200 instead of 422**, silently clamping.

All three are written up as drop-in rows for their own ledger, in their own
format and language: [`findings/CONTRACT-GAPS-rows.md`](./findings/CONTRACT-GAPS-rows.md).

**I did not patch any of this in the client.** FreeTicket's stated rule of gold,
repeated in three of their files, is *"el cliente nunca inventa el endpoint. Si
falta, se pide arriba — no se tapa abajo."* The skill documents `city` as unusable
and filters client-side; it does not quietly reimplement the filter.

## What's in the skill

[`skills/freeticket-comprar/SKILL.md`](./skills/freeticket-comprar/SKILL.md) —
discover → live stock → itemised human confirmation → order → **human pays in
Mercado Pago** → confirm tickets → resend QR.

The parts that took reading their contract rather than guessing at it:

- **The payment boundary is absolute.** The agent hands over a `checkoutUrl` and
  stops. It never accepts card data, even when offered.
- **`POST /orders` is not idempotent.** Their roadmap records `Idempotency-Key`
  as unshipped — no header support, no dedupe store. So a blind retry creates a
  *second real sale*. The skill forbids auto-retry and escalates to the human.
- **The timezone trap, with proof.** `startsAt` is UTC; each date carries its own
  IANA zone. Because Bogotá is UTC−5 and shows start in the evening, **47 of the
  50 events** in the live catalogue fall on a *different calendar day* in UTC than
  they do locally. The clearest case is an event whose own slug states the date:
  `no-me-dejan-mentir-31-de-julio` has `nextDate: 2026-08-01T01:00:00.000Z`. Render
  that raw and you tell the buyer **1 August** about a show the organizer named
  *31 de julio*. The skill converts with the date's own `timezone`, always.
- **COP amounts are whole units, not cents.** `50000` is `$50.000`. Divide by 100
  and you quote a 500-peso ticket.
- **Two binding quantity ceilings** — the schema's 50 and the ticket type's
  `maxPerOrder` (commonly 6). Use the lower.
- **Buyer-facing copy is neutral Spanish, never voseo**, per their `skill-smith`
  rule. Templates for every step: [`references/copy.md`](./skills/freeticket-comprar/references/copy.md).

`POST /orders` is documented but **was never called**. FreeTicket's own roadmap
flags it *"pendiente de QA antes de prod — el checkout anónimo crea ventas +
preferencias MP reales."* Every verification here ran against side-effect-free
GETs. Filling their production database with junk orders is not a demo.

## Layout

```
.claude-plugin/
  plugin.json          # Hito 6: the plugin manifest
  marketplace.json     # Hito 6: the marketplace entry
.mcp.json              # Hito 6 spec verbatim: npx -y @freeticket/mcp
skills/freeticket-comprar/
  SKILL.md             # the buyer skill
  references/
    api.md             # verified contract + the city bug + the traps
    copy.md            # neutral-Spanish buyer copy templates
skills/freeticket-roast/
  SKILL.md             # roast -> diagnosis -> real show -> checkout
  references/
    roast-rules.md     # register, rhythm, guardrails, the stop rule
    matching.md        # evidence-based taste -> show matching
    logia.md           # La LogIA battle mode: rubric, moderation, prize, retention
mcp-ui/                # Hito 5 + Hito 8 — see mcp-ui/README.md
  src/ui/
    tokens.ts          # design.md tokens, both surfaces, single source
    shell.ts           # self-contained document shell
    format.ts          # COP whole units + IANA-zone dates
    with-ui.ts         # withUi(): attaches ui:// without touching the payload
    renders/           # 9 render modules, 11 states
  fixtures/            # fixed payloads (provenance documented)
  preview/             # committed HTML + gallery — open, no toolchain
  test/                # 44 tests: snapshots + design.md invariants
findings/
  repro-city-filter.sh # standalone, read-only repro
  CONTRACT-GAPS-rows.md# drop-in rows for their ledger
```

## Install

```bash
/plugin marketplace add juanegido/freeticket-plugin
/plugin install freeticket
```

Or the skills on their own, the way their existing two install:

```bash
npx skills add juanegido/freeticket-plugin@freeticket-comprar
```

```bash
npx skills add juanegido/freeticket-plugin@freeticket-roast
```

## Why a roast agent

Because their catalogue is *entirely stand-up* — `GORDO Y FEO`,
`¡QUÉ HPUTA TERAPIA!`, `SEVERAS LOCAS`, `Los Rookies` — and design.md asks for a
jester register and "energía de backstage". A polite `ciudad / fecha / precio`
filter is the wrong voice for that company.

There's a real mechanic under the joke: **the roast is the qualifying interview.**
Two or three questions produce material, the roast mocks the answers, and the
flaw it lands on *is* the reason a specific show fits — quoted from that event's
own description. `PENSÉ QUE ERA MÁS FÁCIL` sells itself with its own line:
*"Solo estás aprendiendo a perder con más estilo."* A recommendation with
evidence attached, wearing a costume.

The half that took the actual work is the brakes, in
[`references/roast-rules.md`](./skills/freeticket-roast/references/roast-rules.md):
roast **choices, habits and excuses**, never body, race, gender, sexuality,
disability, income or age — not ironically, not because the user asked for it,
not because they said it about themselves first. Land warm, because *recocha* is
intimacy and not contempt. Drop the persona entirely the moment self-deprecation
stops reading as play. And never weaponise the roast for the sale — test it by
deleting every joke, and if what's left doesn't still recommend a real show on a
real date, you sold with shame rather than with a reason.

A comedy company knows exactly how fast this goes wrong. That's the part worth
getting right.

## La LogIA — the battle mode

`LA LOGIA` is a **live show on FreeTicket right now**: `la-logia-bogota`, Boom
Stand Up Bar, Saturday 29 August, $50.000, **146 of its seats still unsold**, max
4 per order. So this isn't a concept — it's a growth mechanic for a specific SKU
they need to fill.

The format's own description writes the spec:

> "Desde México, creado por Tío Robert… una variación de la stand-up cuya esencia
> es **el homenaje a través del bullying**. Las mejores plumas de la stand-up
> Colombiana hacen roast a sus colegas **luego de ver su material**."

Both halves are load-bearing. *"Luego de ver su material"* means the agent's
questions aren't a UX step — studying you first **is** the format. And *"homenaje
a través del bullying"* means the warmth requirement isn't imported ethics, it's
fidelity: a roast that reads as contempt is off-format.

The fan roasts back, and the entry is scored on five published axes —
especificidad, giro, economía, callback, cariño. **Identity attacks score the
whole entry at zero**, not fewer points, because in a roast battle punching at
something someone didn't choose is the *lazy* move. The rubric rewards craft, so
the moderation policy and the comedy standard are the same policy.

The funnel is FreeTicket's own origin story, retold as an agent — compare
[`/nosotros`](https://appfreeticket.com/nosotros): *"Primero, una app para
nuestros fans… Luego, membresías… Con el tiempo, una comunidad de verdad."*
Hook (free, shareable) → ticket → **you keep the agent**. That last step is the
one their thesis actually needs: *"llenar un evento no es vender tickets — es
construir una comunidad que quiera volver."*

Two honest limits, both marked in the spec rather than faked:

- **Prizes need a workspace key.** Granting a comp is `POST /sales`, a code is
  `POST /discounts` — both B2B. Without one the mode runs **exhibition**: real
  scoring, real recommendation, no prize, and it says so.
- **"Recuérdame mis entradas" is one credential model away.** `GET /customer/me`
  and `GET /customer/tickets` exist in the live 1.5.0 contract, but need an
  enterprise service key plus an SSO `X-Customer-Session`. A third party can't
  build the memory half today — which is itself worth knowing, and is filed as a
  ledger row.

## Notes for whoever reviews this

I read all four repos in the org, not just the roadmap. Three things I'd flag,
none of which change the work above:

**`ROADMAP-AI-FIRST.md` badly understates what's already shipped.** It documents
the MCP through 0.9.0 and lists Hito 4's OAuth as ⬜ *bloqueado*. In fact the repo
is at **0.11.0** with a fully live embedded OAuth 2.1 authorization server —
RFC 8414 + RFC 9728 discovery, `/authorize` · `/token` · `/register`, PKCE `S256`,
scopes `b2b`/`admin`, and a device-flow consent path against free-admin. The
`401` on `POST /mcp` is the intended `WWW-Authenticate` challenge, not a
misconfiguration. Whoever owns that doc is selling the work short by two
milestones.

**`@freeticket/mcp` 404s on npm.** `.mcp.json` here follows Hito 6's spec verbatim
(`npx -y @freeticket/mcp`), so it currently has nothing to resolve. `@freeticket/cli`
is live at 0.8.0. That gap is the reason this skill depends on nothing but HTTP —
and why `/mcp/public` is worth advertising, since it's the one zero-install MCP
path that does work.

**`ai-native`'s documented clone command fails.** Its README says:

```bash
git clone --recurse-submodules https://github.com/AppFreeticket/ai-native.git
```

That errors out. The `cli` submodule is pinned to `c0200d3`, which isn't reachable
in the public `freeticket-cli` repo:

```
fatal: remote error: upload-pack: not our ref c0200d34d4918ae127a545dcb194ce9d8785745b
```

`skills` is pinned to `58cf3db` while its public HEAD is `fda2d27` — stale but at
least valid; `mcp` matches. Likely a force-push or a commit that only exists
privately. For an OSS umbrella repo inviting contributors, the first command in
the README failing is a rough front door. A `git submodule update --remote` and
commit fixes it.

---

MIT. Built against the public contract only — no credentials were used or needed.
