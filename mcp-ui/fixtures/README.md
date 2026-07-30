# Fixtures

Payloads fijos: entran a un render, sale HTML estable. Los usan
`test/renders.test.ts` (snapshots) y `scripts/render-previews.ts` (galería).

Cada archivo tiene exactamente la forma que declara el contrato — nada de campos
inventados.

## Procedencia — importa cuál es cuál

| Fixture | Origen |
|---|---|
| `public-events-list.json` | **Captura real** de `GET /api/public/events` (2026-07-29). Descripciones recortadas por largo; el resto va literal. |
| `reports-summary.json`, `reports-timeseries.json`, `reports-inventory.json` | **Sintéticos.** El contrato B2B pide API key + workspace y este trabajo se hizo sin credenciales. Formas tomadas de `openapi.json` 1.5.0 (`ReportSummary`, `ReportTimeseriesRow`, `InventoryRow`); nombres de evento tomados del catálogo público real, no placeholders. |
| `ticket-access-*.json` | **Sintéticos**, forma de `TicketAccess`. Dos estados a propósito: válido y rechazado por reembolso. |
| `destructive-refund.json` | **Sintético.** No es respuesta de la API: es el preview que arma el tool antes de confirmar. Sin datos personales inventados. |
| `order-created.json`, `order-status-paid.json` | **Sintéticos.** `POST /public/orders` crea ventas y preferencias de Mercado Pago **reales**, y FreeTicket lo marca pendiente de QA — así que nunca se llamó. El `checkoutUrl` dice `EJEMPLO-NO-REAL`. |

Los números sintéticos son coherentes entre sí (ingresos ÷ entradas = 50.000 COP,
`capacity = sold + reserved + available`): un render que se ve bien con datos
imposibles esconde bugs.

## Regenerar la captura pública

```bash
curl -s 'https://appfreeticket.com/api/public/events?pageSize=6&sort=date_asc' \
  | jq '.data' > fixtures/public-events-list.json
```

Solo lecturas. Los fixtures B2B no se pueden regenerar sin credenciales.
