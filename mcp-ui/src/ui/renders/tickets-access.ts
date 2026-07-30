/**
 * `tickets_access` / `tickets_checkin` → resultado de acceso en puerta.
 *
 * Contexto de uso real: alguien de staff en la entrada, de noche, con ruido y el
 * teléfono en una mano. La respuesta útil se lee de un vistazo a medio metro —
 * por eso una banda de estado a todo el ancho y tipografía grande, no una tabla.
 *
 * `status` es un **color de estado**, no una serie categórica: va siempre con
 * ícono + palabra, nunca color solo (turno de noche + daltonismo + pantalla al
 * sol es exactamente el caso donde el color solo falla). Los íconos son SVG
 * inline: design.md prohíbe emojis en la UI de producto.
 *
 * `saleStatus` se muestra cuando explica el rechazo (reembolsada, cancelada):
 * "no válido" sin motivo deja al staff sin nada que decirle a la persona.
 */

import { dateInTz, esc } from "../format";
import { icon, shell } from "../shell";
import type { SaleStatus, TicketAccess } from "../payloads";

type Look = { bg: string; fg: string; glyph: string; title: string };

const LOOK: Record<TicketAccess["status"], Look> = {
	VALID: {
		bg: "var(--tickets)",
		fg: "var(--tickets-foreground)",
		glyph: icon.check,
		title: "Adelante",
	},
	USED: {
		bg: "var(--chart-1)",
		fg: "#070707",
		glyph: icon.clock,
		title: "Ya ingresó",
	},
	INVALID: {
		bg: "var(--destructive)",
		fg: "var(--destructive-foreground)",
		glyph: icon.cross,
		title: "No válido",
	},
};

const SALE_REASON: Partial<Record<SaleStatus, string>> = {
	PENDING: "El pago de esta venta todavía no está confirmado.",
	ABANDONED: "La venta quedó abandonada: nunca se completó el pago.",
	CANCELLED: "La venta fue cancelada.",
	REFUNDED: "La venta fue reembolsada.",
};

export function renderTicketAccess(d: TicketAccess): string {
	const look = LOOK[d.status] ?? LOOK.INVALID;
	const reason = d.status === "VALID" ? undefined : SALE_REASON[d.saleStatus];

	const band = `<div style="
  background:${look.bg};color:${look.fg};
  border-radius:var(--radius-lg);padding:22px 20px;
  display:flex;align-items:center;gap:16px;">
<span style="width:44px;height:44px;flex:none;display:grid;place-items:center;
  border-radius:9999px;background:${look.fg};color:${look.bg}">
<span style="width:24px;height:24px;display:block">${look.glyph}</span></span>
<span>
<span style="display:block;font-size:clamp(1.5rem,6vw,2rem);font-weight:900;line-height:.95;letter-spacing:-0.02em">${esc(look.title)}</span>
<span style="display:block;font-family:var(--font-mono);font-size:.8125rem;opacity:.75;margin-top:4px">${esc(d.ticketCode)}</span>
</span>
</div>`;

	const facts: [string, string][] = [
		["Evento", d.eventName],
		["Función", dateInTz(d.startsAt, "America/Bogota")],
		["Tipo", d.ticketTypeName],
		[
			"Ingreso registrado",
			d.checkedInAt ? dateInTz(d.checkedInAt, "America/Bogota") : "—",
		],
	];

	const body = `<div class="head"><h1>Control de acceso</h1></div>
${band}
${
	reason
		? `<div class="hint" style="display:flex;gap:10px;align-items:flex-start">
<span style="width:16px;height:16px;flex:none;margin-top:2px;color:var(--destructive)">${icon.warn}</span>
<span><strong>${esc(reason)}</strong></span></div>`
		: ""
}
<div class="card" style="margin-top:12px"><div class="rows">
${facts
	.map(
		([k, v]) =>
			`<div class="row"><span class="sub">${esc(k)}</span><span style="font-weight:600">${esc(v)}</span></div>`,
	)
	.join("")}
</div></div>`;

	return shell({
		surface: "dashboard",
		title: `Acceso ${d.ticketCode} · ${look.title}`,
		body,
	});
}
