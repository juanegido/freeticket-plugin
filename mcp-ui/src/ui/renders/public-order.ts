/**
 * `public_orders_create` / `public_orders_get` → orden B2C (superficie **stage**).
 *
 * El límite de pago es la razón de ser de este render: el agente **nunca** toca
 * datos de tarjeta. Lo único que hace es poner el `checkoutUrl` de Mercado Pago
 * delante del humano, grande y con el total al lado, para que pague él. Por eso
 * el CTA es un `<a>` a Mercado Pago y no un botón que "procesa" nada.
 *
 * El apartado de stock dura 30 minutos y `POST /orders` **no es idempotente**
 * (FreeTicket lo anota `idempotentHint: false`): la vista dice el plazo, y no
 * ofrece ningún "reintentar" que pudiera duplicar la venta.
 */

import { esc, money } from "../format";
import { icon, shell } from "../shell";
import type { OrderCreated, OrderStatusPayload } from "../payloads";

type Status = OrderCreated["status"];

const STATUS: Record<Status, { cls: string; label: string; glyph: string }> = {
	pending: { cls: "neutral", label: "Pendiente de pago", glyph: icon.clock },
	paid: { cls: "tickets", label: "Pagada", glyph: icon.check },
	expired: { cls: "bad", label: "Vencida", glyph: icon.warn },
	cancelled: { cls: "bad", label: "Cancelada", glyph: icon.cross },
};

function totalBlock(total: number, currency: string, reference: string): string {
	return `<div class="row" style="align-items:flex-end">
<div>
<div class="sub">Referencia</div>
<div class="mono" style="font-weight:700;margin-top:2px">${esc(reference)}</div>
</div>
<div style="text-align:right">
<div class="sub">Total</div>
<div class="mono" style="font-size:clamp(1.5rem,6vw,2rem);font-weight:700;letter-spacing:-0.02em;line-height:1.05">${esc(money(total, currency))}</div>
</div>
</div>`;
}

function badge(s: Status): string {
	const v = STATUS[s] ?? STATUS.pending;
	return `<span class="badge ${v.cls}"><span style="width:12px;height:12px">${v.glyph}</span>${esc(v.label)}</span>`;
}

/** Orden recién creada: el paso siguiente es que el humano pague. */
export function renderOrderCreated(d: OrderCreated): string {
	const body = `<div class="head">
<h1>Tu orden está lista</h1>
${badge(d.status)}
</div>

<div class="card">
${totalBlock(d.total, d.currency, d.reference)}
<div style="margin-top:18px">
<a class="btn teal" href="${esc(d.checkoutUrl)}" target="_blank" rel="noopener noreferrer">Pagar en Mercado Pago</a>
</div>
</div>

<div class="hint">
<strong>Aparté tus entradas por 30 minutos.</strong> El pago se hace en Mercado
Pago: nadie más que tú maneja los datos de tu tarjeta. Cuando termines, se
confirma la orden y la entrada llega por correo con su código QR.
</div>`;

	return shell({
		surface: "stage",
		title: `Orden ${d.reference}`,
		body,
	});
}

/** Estado de la orden. Con `paid`, los tickets emitidos. */
export function renderOrderStatus(d: OrderStatusPayload): string {
	const tickets = d.tickets ?? [];

	const ticketList = tickets.length
		? `<div class="card" style="margin-top:12px">
<h2 style="margin-bottom:10px">${tickets.length} ${tickets.length === 1 ? "entrada emitida" : "entradas emitidas"}</h2>
<div class="rows">${tickets
				.map(
					(t) =>
						`<div class="row"><span class="mono" style="font-weight:700">${esc(t.ticketCode)}</span><span class="badge tickets">${esc(t.ticketTypeName)}</span></div>`,
				)
				.join("")}</div>
</div>`
		: "";

	const note: Record<Status, string> = {
		pending:
			"Todavía no vemos el pago confirmado. Si acabas de pagar, puede tardar un momento.",
		paid: "Te enviamos las entradas por correo con su código QR. Muéstralo en la puerta.",
		expired:
			"Se venció el apartado de 30 minutos y las entradas volvieron a estar disponibles.",
		cancelled: "Esta orden fue cancelada.",
	};

	const body = `<div class="head">
<h1>Estado de tu orden</h1>
${badge(d.status)}
</div>
<div class="card">${totalBlock(d.total, d.currency, d.reference)}</div>
${ticketList}
<div class="hint">${esc(note[d.status] ?? "")}</div>`;

	return shell({
		surface: "stage",
		title: `Orden ${d.reference} · ${STATUS[d.status]?.label ?? d.status}`,
		body,
	});
}
