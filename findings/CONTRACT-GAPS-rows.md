# Filas propuestas para `ai-native/CONTRACT-GAPS.md`

Tres hallazgos en el contrato público B2C (`/api/public` 0.3.0), verificados en
vivo el **2026-07-29**. Siguen la regla de oro: se piden arriba, no se tapan
abajo. El cliente (`freeticket-comprar`) documenta el workaround y marca el
campo como no usable, pero **no lo reimplementa**.

Formato y estados calcados de la tabla existente (`identified` · `requested` ·
`in-progress` · `shipped` · `wontfix`).

---

| Funcionalidad | Endpoint(s) que faltan | Contrato | Cliente | Issue free-admin | Estado |
|---|---|---|---|---|---|
| **`GET /public/events?city=` no filtra — devuelve `[]` para todo valor.** Falla con la cadena exacta que la propia API emite (`"Bogotá"`, 27 eventos), en toda variante de acento/caso, y también con el venue completamente enlazado (`gordo-y-feo-mosquera` → `dates[0].city: "Mosquera"`, `venueName: "Auditorio Municipal Mosquera"`). Los demás filtros del mismo endpoint (`q`, `from`, `to`, `sort`, `page`, `pageSize`) sí funcionan, lo que aísla la falla en `city`. **Ya está expuesto a agentes en producción:** `public_events_list(city: "Bogotá")` sobre `POST /mcp/public` (anónimo, sin credenciales) devuelve 0 eventos vs. 50 sin filtro. El cliente no tiene culpa — `src/tools/public.ts` pasa `city` como `z.string().optional()` sin transformar. **Impacto: es el filtro de descubrimiento primario de un agente comprador — "qué hay en Bogotá" devuelve catálogo vacío.** Repro (REST + MCP): `findings/repro-city-filter.sh` | `GET /public/events` — arreglar el filtro `city` server-side en `free-admin` (el hito 7 lo declara shipped reusando "la query autoritativa del portal"; el portal sí filtra, así que la divergencia está en el binding del param, no en el modelo) | B2C (`/api/public`) | mcp `public_events_list` ⚠️ en producción, skill `freeticket-comprar` | — | identified |
| **Sin `meta` de paginación.** `GET /public/events` acepta `page`/`pageSize` pero responde un `data` plano: sin `total`, sin `pageCount`, sin cursor. Un agente no puede saber si hay más páginas salvo paginando hasta recibir una página corta, ni mostrarle al comprador "página 2 de 7" | `GET /public/events` — agregar `meta: { page, pageSize, total, hasMore }` (o cursor, coherente con el estilo del B2B) | B2C (`/api/public`) | mcp `public_events_list`, skill `freeticket-comprar` | — | identified |
| **`pageSize` sobre el máximo no valida.** El spec declara `pageSize` ≤ 50; `pageSize=51` responde **200**, no 422. El cap se aplica en silencio, así que un cliente no puede detectar que pidió de más | `GET /public/events` — devolver 422 con el `Error` del contrato, o declarar el clamp explícito en el spec | B2C (`/api/public`) | mcp `public_events_list` | — | identified |

| **`ReportTimeseriesRow` no trae `currency`** (a diferencia de `ReportSummary`, que sí). Un render de serie temporal no puede etiquetar su propio eje: o inventa "COP" y le miente al organizador que cobra en USD/MXN, o muestra números sin divisa. `mcp-ui/src/ui/renders/reports-timeseries.ts` elige lo segundo | `GET /reports/timeseries` — agregar `currency` a la fila (o un `meta` con la divisa del workspace) | B2B | mcp `reports_timeseries` + su render mcp-ui | — | identified |
| **`PublicEventSummary` no trae `timezone`**, solo `nextDate` en UTC. Como 47 de 50 eventos del catálogo caen en otro día calendario en UTC que en hora local, una tarjeta de catálogo **estructuralmente no puede** mostrar la fecha correcta con ese payload: hace falta un request extra por evento a `/events/{slug}`. `renderPublicEventsList` recibe la zona por parámetro (default `America/Bogota`) y lo declara en el pie | `GET /public/events` — agregar `timezone` al summary, o un label ya localizado | B2C (`/api/public`) | mcp `public_events_list` + su render mcp-ui, skill `freeticket-comprar` | — | identified |

| **No hay modelo de credencial para un agente de fan.** `GET /customer/me` y `GET /customer/tickets` existen en el contrato vivo (1.5.0) y son exactamente la superficie "mis entradas" que necesita un agente de comprador — pero exigen **API key de servicio enterprise** + header `X-Customer-Session` del canje SSO headless. Un tercero no puede construir "recuérdame mis eventos" sin ser enterprise. Es el cuello de botella de la mitad de retención de cualquier agente B2C | `GET /public/customer/*` con auth del propio comprador (device flow como `ft login`, o el `session_token` del SSO sin la key enterprise) | B2C (`/api/public`) | skill `freeticket-roast` (La LogIA), `freeticket-comprar` | — | identified |

<!-- Insertar arriba de la línea de endpoint-requester, ordenadas por prioridad. -->

---

## Nota sobre `Idempotency-Key` en `POST /public/orders`

No es una fila nueva: ya está registrada en el hito 7 como pendiente (*"el
builder OpenAPI no soporta header params aún y no hay store de dedupe"*).
Se anota acá solo porque **define el contrato del cliente**: sin dedupe,
`POST /orders` no es idempotente, así que `freeticket-comprar` prohíbe el retry
automático y escala el fallo al humano en vez de arriesgar una venta duplicada.
Cuando el header shipee, el cliente pasa a generarlo y el retry se vuelve seguro.

## Nota sobre el estado real del MCP remoto

`ROADMAP-AI-FIRST.md` está **bastante más atrasado que el código**. Documenta el
mcp hasta 0.9.0 y marca el hito 4 (OAuth) como ⬜ *bloqueado*, cuando en git el
repo va en **0.11.0** y el authorization server OAuth 2.1 embebido está vivo y
verificado:

- discovery RFC 8414 en `/.well-known/oauth-authorization-server` y RFC 9728 en
  `/.well-known/oauth-protected-resource` → **200**
- `/authorize` · `/token` · `/register`, PKCE `S256`, scopes `b2b` y `admin`
- `POST /mcp` responde **401 + `WWW-Authenticate: Bearer resource_metadata=…`**,
  que es justamente el challenge que dispara el flujo en claude.ai — no es una
  mala configuración
- consentimiento por device flow contra free-admin (0.11.0), sin pegar API keys

Vale la pena actualizar las casillas: hoy el doc subvalora el trabajo hecho en
dos hitos.

Lo que sí falta: **`@freeticket/mcp` no resuelve en npm** (404) aunque el hito 8
marca 0.9.0 como publicado. Eso deja el `.mcp.json` del hito 6
(`npx -y @freeticket/mcp`) sin paquete que instalar. El endpoint anónimo
`POST /mcp/public` (0.10.0) sí funciona sin credenciales y es hoy el único camino
MCP sin instalación. `freeticket-comprar` igual no depende del MCP: habla HTTP
plano contra `/api/public`, así que funciona con o sin publicación en npm.

## Nota sobre drift del contrato B2B en `freeticket-mcp`

El `openapi.json` vendorizado en `freeticket-mcp` está en **1.4.0 (39 paths)**
mientras el vivo es **1.5.0 (44 paths)**. Faltan cinco, y no son cualquiera:

```
/api-keys
/api-keys/{id}
/api/customer-auth/enterprise-exchange
/customer/me
/customer/tickets
```

Las tres últimas son justo la superficie **de cara al fan** — la que haría posible
un agente de comprador con memoria. El agente `contract-sync` existe para esto y
la regla dice "`contract-sync` antes de cada ola"; basta con correr
`pnpm sync-openapi` y regenerar. Ningún path desapareció, así que el drift es
solo de adición: nada roto, pero el mcp no puede exponer tools que no sabe que
existen.

## Nota sobre el clone de `ai-native`

El comando que documenta su propio README falla:

```
$ git clone --recurse-submodules https://github.com/AppFreeticket/ai-native.git
fatal: remote error: upload-pack: not our ref c0200d34d4918ae127a545dcb194ce9d8785745b
fatal: Fetched in submodule path 'cli', but it did not contain c0200d34…
```

El puntero de `cli` apunta a un commit que no existe en el repo público
(force-push o estado privado). `skills` apunta a `58cf3db` cuando su HEAD público
es `fda2d27` — viejo pero válido; `mcp` coincide. Para un repo paraguas OSS que
invita a contribuir, el primer comando del README no debería fallar. Se arregla
con `git submodule update --remote` y commit de los punteros.
