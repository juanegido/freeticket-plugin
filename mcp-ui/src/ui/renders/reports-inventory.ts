/**
 * `reports_inventory` → barras de capacidad por evento · fecha · tipo de ticket.
 *
 * Tres series compuestas sobre un mismo total (vendido + reservado + disponible
 * = capacidad), así que la forma correcta es una barra apilada por fila, no tres
 * barras sueltas: lo que importa es la *proporción* de un cupo.
 *
 *  - **Leyenda presente siempre** (3 series ≥ 2) y además cada segmento va con su
 *    número directo: la identidad nunca queda solo en el color.
 *  - **Gap de 2px de superficie entre segmentos** (mark spec), así el límite entre
 *    vendido y reservado se lee sin depender del contraste entre los dos fills.
 *  - Color **por significado**, no por apariencia: vendido usa el token del
 *    dominio Tickets (teal), reservado el amarillo de "en curso", disponible el
 *    gris neutro. Nada de inventar un hue por serie.
 *  - No se recalcula nada: `capacity`/`sold`/`reserved`/`available` salen del
 *    payload tal cual. Los porcentajes son presentación, no negocio.
 */

import { dayInTz, esc, int, pct } from "../format";
import { shell } from "../shell";
import type { EventStatus, InventoryRow } from "../payloads";

const STATUS_CLASS: Record<EventStatus, string> = {
	PUBLISHED: "tickets",
	SOLD_OUT: "live",
	DRAFT: "neutral",
	CANCELLED: "bad",
	COMPLETED: "neutral",
};

const STATUS_LABEL: Record<EventStatus, string> = {
	PUBLISHED: "Publicado",
	SOLD_OUT: "Agotado",
	DRAFT: "Borrador",
	CANCELLED: "Cancelado",
	COMPLETED: "Finalizado",
};

const LEGEND = `<div class="legend">
<span class="item"><span class="swatch" style="background:var(--tickets)"></span>Vendido</span>
<span class="item"><span class="swatch" style="background:var(--chart-1)"></span>Reservado</span>
<span class="item"><span class="swatch" style="background:var(--chart-5)"></span>Disponible</span>
</div>`;

function row(r: InventoryRow): string {
	const cap = Math.max(r.capacity, 0);
	const seg = (v: number, color: string) =>
		v > 0
			? `<span style="width:${((v / (cap || 1)) * 100).toFixed(2)}%;background:${color}"></span>`
			: "";

	const scope = [r.ticketTypeName, r.startsAt ? dayInTz(r.startsAt, "America/Bogota") : null]
		.filter(Boolean)
		.join(" · ");

	return `<div class="card">
<div class="row" style="margin-bottom:10px">
<div style="min-width:0">
<h2>${esc(r.eventName)}</h2>
${scope ? `<div class="sub">${esc(scope)}</div>` : ""}
</div>
<span class="badge ${STATUS_CLASS[r.eventStatus] ?? "neutral"}">${esc(STATUS_LABEL[r.eventStatus] ?? r.eventStatus)}</span>
</div>
<div class="stack" role="img" aria-label="De ${int(cap)} lugares: ${int(r.sold)} vendidos, ${int(r.reserved)} reservados, ${int(r.available)} disponibles.">
${seg(r.sold, "var(--tickets)")}${seg(r.reserved, "var(--chart-1)")}${seg(r.available, "var(--chart-5)")}
</div>
<div class="row" style="margin-top:9px;font-size:.8125rem">
<span class="sub"><strong class="mono" style="color:var(--foreground)">${esc(int(r.sold))}</strong> vendido${r.sold === 1 ? "" : "s"} · ${pct(r.sold, cap)}%</span>
<span class="sub"><strong class="mono" style="color:var(--foreground)">${esc(int(r.reserved))}</strong> reservado${r.reserved === 1 ? "" : "s"}</span>
<span class="sub"><strong class="mono" style="color:var(--foreground)">${esc(int(r.available))}</strong> disponible${r.available === 1 ? "" : "s"} de ${esc(int(cap))}</span>
</div>
</div>`;
}

export function renderReportsInventory(rows: InventoryRow[]): string {
	if (!rows?.length) {
		return shell({
			surface: "dashboard",
			title: "Inventario",
			body: `<div class="head"><h1>Inventario</h1></div>
<div class="card"><p class="sub">Sin filas para esos filtros. Prueba sin <span class="mono">eventId</span>, o con <span class="mono">includeDrafts=true</span> si el evento todavía es borrador.</p></div>`,
		});
	}

	const cap = rows.reduce((s, r) => s + r.capacity, 0);
	const sold = rows.reduce((s, r) => s + r.sold, 0);
	const reserved = rows.reduce((s, r) => s + r.reserved, 0);
	const available = rows.reduce((s, r) => s + r.available, 0);

	const body = `<div class="head">
<h1>Inventario</h1>
<span class="sub">${rows.length} ${rows.length === 1 ? "fila" : "filas"} · ${esc(int(sold))} de ${esc(int(cap))} vendidos (${pct(sold, cap)}%)</span>
</div>
${LEGEND}
<div class="rows" style="margin-top:14px">${rows.map(row).join("")}</div>
<details class="data"><summary>Ver datos</summary><div class="tblwrap">
<table><thead><tr><th>Evento</th><th>Tipo</th><th class="num">Cap.</th><th class="num">Vendido</th><th class="num">Reservado</th><th class="num">Disponible</th></tr></thead>
<tbody>${rows
		.map(
			(r) =>
				`<tr><td>${esc(r.eventName)}</td><td>${esc(r.ticketTypeName ?? "—")}</td><td class="num">${esc(int(r.capacity))}</td><td class="num">${esc(int(r.sold))}</td><td class="num">${esc(int(r.reserved))}</td><td class="num">${esc(int(r.available))}</td></tr>`,
		)
		.join("")}</tbody>
<tfoot><tr><th>Total</th><th></th><th class="num">${esc(int(cap))}</th><th class="num">${esc(int(sold))}</th><th class="num">${esc(int(reserved))}</th><th class="num">${esc(int(available))}</th></tr></tfoot>
</table></div></details>`;

	return shell({ surface: "dashboard", title: "Inventario", body });
}
