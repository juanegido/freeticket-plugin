/**
 * `reports_timeseries` → barras de ingresos por bucket.
 *
 * Decisiones de forma, y por qué:
 *
 *  - **Una sola serie en el plot: ingresos.** El payload trae además
 *    `ticketsSold` y `salesCount`, que son *otra escala* (unidades vs. dinero).
 *    Superponerlas exigiría un segundo eje y, y un gráfico de ejes dobles es el
 *    error número uno de visualización: la comparación visual que sugiere es
 *    falsa. Van completas en la vista tabla, no en el eje.
 *  - **Sin leyenda:** con una serie, el título ya la nombra.
 *  - **Labels directos selectivos:** solo el pico y el último bucket. Un número
 *    sobre cada barra es ruido, no información.
 *  - **Vista tabla obligatoria, no opcional.** El validador de paleta marca
 *    `--chart-1` (#FFD102) en 1,42:1 contra la superficie clara del dashboard:
 *    por debajo de 3:1 el relleno no se sostiene solo, y el relief exigido es
 *    label visible o vista tabla. Acá van las dos.
 *  - **Hover sin JavaScript:** `<title>` nativo por marca da tooltip accesible;
 *    el atenuado del resto es CSS. Cero scripts dentro del iframe.
 */

import { bucketLabel, esc, int, moneyAxis } from "../format";
import { shell } from "../shell";
import type { ReportTimeseriesRow } from "../payloads";

const W = 760;
const H = 240;
const PAD = { top: 24, right: 16, bottom: 28, left: 52 };

/** Barra con las esquinas superiores redondeadas, anclada a la línea base. */
function barPath(x: number, y: number, w: number, h: number, r = 4): string {
	const rr = Math.max(0, Math.min(r, w / 2, h));
	return `M${x} ${y + h} V${y + rr} Q${x} ${y} ${x + rr} ${y} H${x + w - rr} Q${x + w} ${y} ${x + w} ${y + rr} V${y + h} Z`;
}

function emptyState(): string {
	return shell({
		surface: "dashboard",
		title: "Ingresos por período",
		body: `<div class="head"><h1>Ingresos por período</h1></div>
<div class="card"><p class="sub">La consulta no devolvió buckets. Amplía el rango con <span class="mono">from</span> / <span class="mono">to</span>, o revisa que el evento tenga ventas confirmadas en ese período.</p></div>`,
	});
}

export function renderReportsTimeseries(rows: ReportTimeseriesRow[]): string {
	if (!rows?.length) return emptyState();

	const plotW = W - PAD.left - PAD.right;
	const plotH = H - PAD.top - PAD.bottom;
	const baseline = PAD.top + plotH;

	const max = Math.max(...rows.map((r) => r.revenue), 0) || 1;
	const slot = plotW / rows.length;
	const barW = Math.max(3, Math.min(slot * 0.62, 44));

	const yFor = (v: number) => PAD.top + plotH * (1 - v / max);
	const xFor = (i: number) => PAD.left + slot * i + (slot - barW) / 2;

	// Ejes: cero, mitad y máximo. Recesivos, no protagonistas.
	const ticks = [0, 0.5, 1].map((f) => {
		const v = max * f;
		const y = yFor(v);
		return `<line class="grid-line" x1="${PAD.left}" y1="${y.toFixed(1)}" x2="${W - PAD.right}" y2="${y.toFixed(1)}"/>
<text class="axis" x="${PAD.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${esc(moneyAxis(v))}</text>`;
	});

	const peak = rows.reduce((a, b) => (b.revenue > a.revenue ? b : a), rows[0]);
	const labelled = new Set([rows.indexOf(peak), rows.length - 1]);
	const everyNth = rows.length <= 8 ? 1 : Math.ceil(rows.length / 7);

	const marks = rows.map((r, i) => {
		const x = xFor(i);
		const y = yFor(r.revenue);
		const h = baseline - y;
		const label = bucketLabel(r.bucket);
		// Sin símbolo de divisa a propósito: `ReportTimeseriesRow` no trae
		// `currency` (a diferencia de `ReportSummary`), así que inventar "COP"
		// sería mentirle al organizador que cobra en USD o MXN.
		const tip = `${label} · ${int(r.revenue)} · ${int(r.ticketsSold)} entradas · ${int(r.salesCount)} ventas`;

		const bar = `<path class="mark" tabindex="0" fill="var(--chart-1)" d="${barPath(x, y, barW, Math.max(h, r.revenue > 0 ? 2 : 0))}"><title>${esc(tip)}</title></path>`;

		const direct =
			labelled.has(i) && r.revenue > 0
				? `<text class="mark-label" x="${(x + barW / 2).toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle">${esc(moneyAxis(r.revenue))}</text>`
				: "";

		const xLab =
			i % everyNth === 0
				? `<text class="axis" x="${(x + barW / 2).toFixed(1)}" y="${(baseline + 16).toFixed(1)}" text-anchor="middle">${esc(label)}</text>`
				: "";

		return bar + direct + xLab;
	});

	const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);
	const totalTickets = rows.reduce((s, r) => s + r.ticketsSold, 0);
	const totalSales = rows.reduce((s, r) => s + r.salesCount, 0);

	const body = `<div class="head">
<h1>Ingresos por período</h1>
<span class="sub">${rows.length} ${rows.length === 1 ? "bucket" : "buckets"} · pico ${esc(bucketLabel(peak.bucket))}</span>
</div>
<div class="card">
<div class="plot">
<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ingresos por período. Máximo ${esc(moneyAxis(max))}.">
${ticks.join("")}
<line class="grid-line" x1="${PAD.left}" y1="${baseline}" x2="${W - PAD.right}" y2="${baseline}"/>
${marks.join("")}
</svg>
</div>
<details class="data" open><summary>Ver datos — incluye entradas y ventas, que no van en el eje</summary>
<div class="tblwrap"><table>
<thead><tr><th>Bucket</th><th class="num">Ingresos</th><th class="num">Entradas</th><th class="num">Ventas</th></tr></thead>
<tbody>${rows
		.map(
			(r) =>
				`<tr><td class="mono">${esc(bucketLabel(r.bucket))}</td><td class="num">${esc(moneyAxis(r.revenue))}</td><td class="num">${esc(int(r.ticketsSold))}</td><td class="num">${esc(int(r.salesCount))}</td></tr>`,
		)
		.join("")}</tbody>
<tfoot><tr><th>Total</th><th class="num">${esc(moneyAxis(totalRevenue))}</th><th class="num">${esc(int(totalTickets))}</th><th class="num">${esc(int(totalSales))}</th></tr></tfoot>
</table></div></details>
</div>`;

	return shell({ surface: "dashboard", title: "Ingresos por período", body });
}
