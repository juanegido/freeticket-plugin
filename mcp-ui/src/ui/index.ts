/**
 * mcp-ui para FreeTicket — hito 5 (B2B) y la parte visual del hito 8 (B2C).
 *
 * El agente razona con el JSON; el humano ve la UI. `withUi` adjunta el recurso
 * `ui://` sin tocar el payload, así que un cliente sin soporte visual sigue
 * recibiendo exactamente lo de antes.
 *
 * Cómo se cablea en `src/tools/*.ts` — un tool, un render, cero lógica de negocio
 * en la vista:
 *
 * ```ts
 * import { renderReportsSummary, withUi } from "../ui";
 *
 * server.tool(
 *   "reports_summary",
 *   "Resumen del período (GET /reports/summary).",
 *   { from: z.string().optional(), to: z.string().optional() },
 *   async (query) =>
 *     withUi(getReportsSummary({ query, client }), {
 *       uri: "ui://freeticket/reports-summary",
 *       render: renderReportsSummary,
 *     }),
 * );
 * ```
 *
 * Los payloads envueltos en `{ data: … }` se desenvuelven antes del render:
 *
 * ```ts
 * withUi(getReportsInventory({ query, client }), {
 *   uri: "ui://freeticket/reports-inventory",
 *   render: (d: { data: InventoryRow[] }) => renderReportsInventory(d.data),
 * });
 * ```
 */

export { withUi, uiResource } from "./with-ui";
export type {
	McpToolResult,
	McpTextContent,
	McpUiResource,
	WithUiOptions,
} from "./with-ui";

export { shell, icon } from "./shell";
export { surfaceVars, SURFACE_HEX } from "./tokens";
export type { Surface } from "./tokens";
export * from "./format";
export type * from "./payloads";

// Dashboard (B2B) — superficie clara.
export { renderReportsSummary } from "./renders/reports-summary";
export { renderReportsTimeseries } from "./renders/reports-timeseries";
export { renderReportsInventory } from "./renders/reports-inventory";
export { renderTicketAccess } from "./renders/tickets-access";
export { renderDestructivePreview } from "./renders/confirm-destructive";

// Stage (B2C) — superficie negra.
export { renderPublicEventsList } from "./renders/public-events-list";
export { renderOrderCreated, renderOrderStatus } from "./renders/public-order";
export { renderRoastVerdict } from "./renders/roast-verdict";
export { renderLogiaScorecard } from "./renders/logia-scorecard";

/** URIs estables. Un cliente puede cachear por URI, así que no cambian por payload. */
export const UI_URI = {
	reportsSummary: "ui://freeticket/reports-summary",
	reportsTimeseries: "ui://freeticket/reports-timeseries",
	reportsInventory: "ui://freeticket/reports-inventory",
	ticketAccess: "ui://freeticket/ticket-access",
	confirmDestructive: "ui://freeticket/confirm-destructive",
	publicEventsList: "ui://freeticket/public-events-list",
	publicOrder: "ui://freeticket/public-order",
	roastVerdict: "ui://freeticket/roast-verdict",
	logiaScorecard: "ui://freeticket/logia-scorecard",
} as const;
