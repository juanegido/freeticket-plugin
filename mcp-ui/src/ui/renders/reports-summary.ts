/**
 * `reports_summary` → cuatro stat tiles.
 *
 * Decisión de forma: el payload son **cuatro escalares de un período**, no una
 * serie. Un gráfico de cuatro barras sin eje temporal no dice nada que el número
 * no diga mejor, así que acá el hero number *es* la visualización. La serie
 * temporal vive en su propio tool (`reports_timeseries`) con su propio render.
 *
 * Tampoco se mezclan magnitudes distintas en un mismo eje: ingresos (dinero),
 * tickets (unidades) y ventas (unidades) son tres escalas — cuatro tiles, no un
 * gráfico de ejes dobles.
 */

import { esc, int, money } from "../format";
import { shell } from "../shell";
import type { ReportSummary } from "../payloads";

interface Tile {
	label: string;
	value: string;
	foot?: string;
}

function tile(t: Tile): string {
	return `<div class="card tile">
<div class="label">${esc(t.label)}</div>
<div class="value">${esc(t.value)}</div>
${t.foot ? `<div class="foot">${esc(t.foot)}</div>` : ""}
</div>`;
}

export function renderReportsSummary(d: ReportSummary): string {
	const tiles: Tile[] = [
		{
			label: "Ingresos",
			value: money(d.revenue, d.currency),
			foot: d.currency,
		},
		{
			label: "Entradas vendidas",
			value: int(d.ticketsSold),
			foot:
				d.salesCount > 0
					? `${(d.ticketsSold / d.salesCount).toLocaleString("es-CO", { maximumFractionDigits: 1 })} por venta`
					: undefined,
		},
		{ label: "Ventas", value: int(d.salesCount) },
		{ label: "Membresías activas", value: int(d.activeMemberships) },
	];

	const body = `<div class="head">
<h1>Resumen</h1>
<span class="sub mono">${esc(d.period)}</span>
</div>
<div class="grid c4">${tiles.map(tile).join("")}</div>
<details class="data"><summary>Ver datos</summary><div class="tblwrap">
<table><thead><tr><th>Métrica</th><th class="num">Valor</th></tr></thead><tbody>
<tr><td>Ingresos</td><td class="num">${esc(money(d.revenue, d.currency))}</td></tr>
<tr><td>Entradas vendidas</td><td class="num">${esc(int(d.ticketsSold))}</td></tr>
<tr><td>Ventas</td><td class="num">${esc(int(d.salesCount))}</td></tr>
<tr><td>Membresías activas</td><td class="num">${esc(int(d.activeMemberships))}</td></tr>
</tbody></table></div></details>`;

	return shell({ surface: "dashboard", title: `Resumen · ${d.period}`, body });
}
