/**
 * Preview de confirmación para writes destructivos — `*_delete`, `sales_refund`,
 * `sales_cancel`, `subscriptions_cancel`.
 *
 * El punto del hito 5 es que el humano vea **qué se va a romper antes** de que se
 * rompa. Así que esta UI:
 *
 *  - **No ejecuta nada, y lo dice.** No hay botón que dispare la operación: el
 *    render es puro y el iframe no tiene canal para escribir. La confirmación
 *    sigue siendo la palabra del humano en el chat. Un botón "Confirmar" acá
 *    sería mentira o sería peligroso — las dos peores opciones.
 *  - **Enumera consecuencias concretas**, las que el tool ya leyó de la API. Nada
 *    de "esta acción no se puede deshacer" a secas: cuántas entradas, a qué
 *    correo, por cuánta plata.
 *  - Usa `--destructive`, que design.md mantiene distinto de `--live`: un badge
 *    de "EN VIVO" no debe leerse como error, ni al revés.
 */

import { esc, money } from "../format";
import { icon, shell } from "../shell";
import type { DestructivePreview } from "../payloads";

export function renderDestructivePreview(d: DestructivePreview): string {
	const amount = d.amount ? money(d.amount.value, d.amount.currency) : null;

	const body = `<div class="head">
<h1>Confirma antes de continuar</h1>
<span class="badge bad"><span style="width:12px;height:12px">${icon.warn}</span>${esc(d.irreversible ? "Irreversible" : "Destructivo")}</span>
</div>

<div class="card" style="border-color:var(--destructive)">
<div class="row" style="margin-bottom:14px">
<div style="min-width:0">
<div class="sub">Se va a ${esc(d.verb)}</div>
<h2 style="font-size:1.125rem;margin-top:3px">${esc(d.resourceKind)} · ${esc(d.resourceLabel)}</h2>
<div class="sub mono" style="margin-top:4px">${esc(d.resourceId)}</div>
</div>
${
	amount
		? `<div style="text-align:right">
<div class="sub">Monto</div>
<div class="mono" style="font-size:1.5rem;font-weight:700;letter-spacing:-0.02em;color:var(--destructive)">${esc(amount)}</div>
</div>`
		: ""
}
</div>

<div class="sub" style="font-weight:700;text-transform:uppercase;letter-spacing:.06em;font-size:.6875rem;margin-bottom:8px">Qué implica</div>
<ul style="margin:0;padding-left:18px;display:grid;gap:6px;font-size:.875rem">
${d.consequences.map((c) => `<li>${esc(c)}</li>`).join("")}
</ul>
</div>

<div class="hint">
<strong>Nada se ejecutó todavía.</strong> Esta vista solo muestra el efecto de
<span class="mono">${esc(d.operation)}</span>. Para continuar, confírmalo en el chat;
para cancelar, dilo y no se toca nada.
</div>`;

	return shell({
		surface: "dashboard",
		title: `Confirmar ${d.operation}`,
		body,
	});
}
