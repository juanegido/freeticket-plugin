/**
 * Genera `preview/` — un HTML por render más una galería.
 *
 * Los renders son funciones puras `payload → string`, así que la vista se puede
 * ver sin levantar un servidor MCP ni tener credenciales. Eso es todo el punto:
 * revisar un cambio visual no debería exigir un workspace.
 *
 *   npx tsx scripts/render-previews.ts
 *   python3 -m http.server -d preview 8080   # los iframes de la galería piden http://
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
	renderDestructivePreview,
	renderLogiaScorecard,
	renderOrderCreated,
	renderOrderStatus,
	renderPublicEventsList,
	renderReportsInventory,
	renderReportsSummary,
	renderReportsTimeseries,
	renderRoastVerdict,
	renderTicketAccess,
} from "../src/ui/index";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "preview");

function fixture<T>(name: string): T {
	return JSON.parse(readFileSync(join(ROOT, "fixtures", name), "utf8")) as T;
}

interface Item {
	file: string;
	tool: string;
	surface: "dashboard" | "stage";
	note: string;
	html: string;
}

const items: Item[] = [
	{
		file: "reports-summary.html",
		tool: "reports_summary",
		surface: "dashboard",
		note: "Cuatro escalares de un período: stat tiles, no gráfico.",
		html: renderReportsSummary(fixture("reports-summary.json")),
	},
	{
		file: "reports-timeseries.html",
		tool: "reports_timeseries",
		surface: "dashboard",
		note: "Una serie en el eje (ingresos). Entradas y ventas van en la tabla, no en un segundo eje.",
		html: renderReportsTimeseries(fixture("reports-timeseries.json")),
	},
	{
		file: "reports-inventory.html",
		tool: "reports_inventory",
		surface: "dashboard",
		note: "Barra apilada por fila con gap de 2px; leyenda + números directos.",
		html: renderReportsInventory(fixture("reports-inventory.json")),
	},
	{
		file: "ticket-access-valid.html",
		tool: "tickets_access",
		surface: "dashboard",
		note: "Puerta: se lee a medio metro. Color de estado con ícono y palabra.",
		html: renderTicketAccess(fixture("ticket-access-valid.json")),
	},
	{
		file: "ticket-access-refunded.html",
		tool: "tickets_access",
		surface: "dashboard",
		note: "Rechazo con motivo: sin el motivo, el staff no tiene qué decir.",
		html: renderTicketAccess(fixture("ticket-access-refunded.json")),
	},
	{
		file: "confirm-refund.html",
		tool: "sales_refund",
		surface: "dashboard",
		note: "Preview destructivo. No ejecuta nada y lo dice: la confirmación es del humano, en el chat.",
		html: renderDestructivePreview(fixture("destructive-refund.json")),
	},
	{
		file: "public-events-list.html",
		tool: "public_events_list",
		surface: "stage",
		note: "Catálogo B2C con datos reales del 29 jul. Portadas dibujadas: cero requests externos.",
		html: renderPublicEventsList(fixture("public-events-list.json")),
	},
	{
		file: "roast-verdict.html",
		tool: "freeticket-roast",
		surface: "stage",
		note: "El roast es el gancho; la cita de la descripción del show es el argumento. Sin CTA de compra: la orden se confirma en el chat.",
		html: renderRoastVerdict(fixture("roast-verdict.json")),
	},
	{
		file: "logia-scorecard.html",
		tool: "freeticket-roast · modo batalla",
		surface: "stage",
		note: "Cinco ejes, misma magnitud: un hue, no un color por eje. Cada nota con su razón. El premio se declara, no se insinúa.",
		html: renderLogiaScorecard(fixture("logia-scorecard.json")),
	},
	{
		file: "order-created.html",
		tool: "public_orders_create",
		surface: "stage",
		note: "El agente entrega el link de Mercado Pago y se detiene. Nunca toca datos de pago.",
		html: renderOrderCreated(fixture("order-created.json")),
	},
	{
		file: "order-status-paid.html",
		tool: "public_orders_get",
		surface: "stage",
		note: "Orden pagada con los tickets emitidos.",
		html: renderOrderStatus(fixture("order-status-paid.json")),
	},
];

function gallery(): string {
	const cards = items
		.map(
			(i) => `<figure>
<figcaption>
<code>${i.tool}</code>
<span class="s ${i.surface}">${i.surface}</span>
<a href="${i.file}" target="_blank" rel="noopener">abrir</a>
</figcaption>
<p>${i.note}</p>
<iframe src="${i.file}" loading="lazy" title="${i.tool}"></iframe>
</figure>`,
		)
		.join("");

	return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>mcp-ui · FreeTicket — galería de renders</title>
<style>
:root{color-scheme:light dark}
body{margin:0;padding:28px;background:#f5f5f5;color:#070707;
  font-family:Archivo,system-ui,sans-serif;line-height:1.5}
h1{font-weight:900;letter-spacing:-0.02em;font-size:1.75rem;margin:0 0 6px}
.lede{color:#717182;max-width:70ch;margin:0 0 26px}
.grid{display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));
  max-width:1400px}
figure{margin:0;background:#fff;border:1px solid #e0e0e0;border-radius:20px;
  padding:14px;display:flex;flex-direction:column;gap:8px}
figcaption{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:.8125rem}
code{font-family:"Geist Mono",ui-monospace,monospace;font-weight:700}
.s{padding:2px 9px;border-radius:9999px;font-size:.625rem;font-weight:700;
  text-transform:uppercase;letter-spacing:.06em}
.s.dashboard{background:#ffd102;color:#070707}
.s.stage{background:#070707;color:#fff}
a{margin-left:auto;color:#1ebbb2;font-weight:700;text-decoration:none}
a:hover{text-decoration:underline}
p{margin:0;font-size:.8125rem;color:#717182;min-height:2.6em}
iframe{width:100%;height:420px;border:1px solid #e0e0e0;border-radius:14px;background:#fff}
@media (prefers-color-scheme:dark){
  body{background:#070707;color:#fff}
  figure{background:#17181b;border-color:#26272b}
  iframe{border-color:#26272b;background:#17181b}
}
</style></head><body>
<h1>mcp-ui · FreeTicket</h1>
<p class="lede">Once renders, dos superficies. Cada uno es una función pura
<code>payload → HTML</code> autocontenido: sin requests externos, sin scripts, sin
lógica de negocio. Los iframes necesitan <code>http://</code> —
<code>python3 -m http.server -d preview 8080</code>.</p>
<div class="grid">${cards}</div>
</body></html>`;
}

mkdirSync(OUT, { recursive: true });
for (const i of items) writeFileSync(join(OUT, i.file), i.html, "utf8");
writeFileSync(join(OUT, "index.html"), gallery(), "utf8");

console.log(`wrote ${items.length + 1} files to preview/`);
for (const i of items)
	console.log(`  ${i.file.padEnd(30)} ${i.tool} (${i.surface})`);
