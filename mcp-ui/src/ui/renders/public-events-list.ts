/**
 * `public_events_list` → tarjetas de catálogo (superficie **stage**, negra).
 *
 * Dos restricciones que moldean este render:
 *
 *  1. **Sin requests externos.** `coverImageUrl` apunta al storage de Supabase;
 *     cargarla desde el iframe sería un request externo, que el contrato de
 *     mcp-ui prohíbe. Así que la portada se *dibuja*: un gradiente de marca
 *     derivado del slug, estable entre renders. Nunca un `<img>` remoto, nunca
 *     un placeholder roto.
 *  2. **`PublicEventSummary` no trae `timezone`.** Solo `nextDate` en UTC. Como
 *     47 de 50 eventos del catálogo caen en otro día calendario en UTC que en
 *     hora local, mostrar el UTC crudo daría el día equivocado — pero el payload
 *     tampoco alcanza para localizar bien. Se resuelve con una zona explícita
 *     por parámetro (default `America/Bogota`, la de todo el catálogo actual) y
 *     se pide el campo arriba en CONTRACT-GAPS. No se adivina en silencio.
 *
 * design.md prohíbe la fila genérica de tres tarjetas iguales: grid de dos
 * columnas.
 */

import { dateInTz, esc, money } from "../format";
import { shell } from "../shell";
import type { PublicEventSummary } from "../payloads";

/** Gradiente estable por slug, con los hues de marca. Determinista: mismo slug, misma portada. */
function cover(slug: string): string {
	const hues = ["--chart-1", "--chart-2", "--chart-3", "--chart-4"];
	let h = 0;
	for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
	const a = hues[h % hues.length];
	const b = hues[(h >> 3) % hues.length];
	return `linear-gradient(135deg,var(${a}) 0%,var(${b}) 100%)`;
}

function card(e: PublicEventSummary, tz: string): string {
	const when = e.nextDate ? dateInTz(e.nextDate, tz) : null;
	const price =
		e.priceFrom !== null ? `desde ${money(e.priceFrom, e.currency)}` : null;

	return `<a class="ev" href="https://appfreeticket.com/eventos/${encodeURIComponent(e.slug)}" target="_blank" rel="noopener noreferrer">
<span class="ev-cover" style="background:${cover(e.slug)}" aria-hidden="true"></span>
<span class="ev-body">
<span class="ev-top">
${e.city ? `<span class="badge neutral">${esc(e.city)}</span>` : ""}
${when ? `<span class="sub mono">${esc(when)}</span>` : ""}
</span>
<span class="ev-name">${esc(e.name)}</span>
${price ? `<span class="ev-price">${esc(price)}</span>` : ""}
</span>
</a>`;
}

const CSS = `
.ev{
  display:grid;grid-template-columns:76px 1fr;gap:14px;align-items:stretch;
  background:var(--card);border:1px solid var(--border);border-radius:var(--radius-lg);
  padding:14px;text-decoration:none;color:inherit;overflow:hidden;
  transition:box-shadow var(--dur-base) var(--ease),transform var(--dur-fast) var(--ease);
}
.ev:hover{box-shadow:var(--glow-teal);transform:translateY(-1px)}
.ev:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.ev-cover{border-radius:var(--radius-md);min-height:76px;display:block}
.ev-body{display:flex;flex-direction:column;gap:7px;min-width:0}
.ev-top{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}
.ev-name{font-weight:900;letter-spacing:-0.01em;line-height:1.1;font-size:1rem}
.ev-price{font-family:var(--font-mono);font-size:.8125rem;color:var(--accent);font-weight:700}
`;

export function renderPublicEventsList(
	events: PublicEventSummary[],
	tz = "America/Bogota",
): string {
	if (!events?.length) {
		return shell({
			surface: "stage",
			title: "Eventos",
			body: `<div class="head"><h1>Eventos</h1></div>
<div class="card"><p class="sub">No hay funciones con entradas a la venta para esa búsqueda.</p>
<p class="sub" style="margin-top:8px">Si filtraste por ciudad, ese filtro está roto en la API y siempre devuelve vacío: busca por texto y filtra la ciudad del lado del cliente.</p></div>`,
		});
	}

	const cities = [...new Set(events.map((e) => e.city).filter(Boolean))];

	const body = `<style>${CSS}</style>
<div class="head">
<h1>Eventos</h1>
<span class="sub">${events.length} ${events.length === 1 ? "función" : "funciones"}${cities.length ? ` · ${esc(cities.slice(0, 3).join(", "))}${cities.length > 3 ? "…" : ""}` : ""}</span>
</div>
<div class="grid c2">${events.map((e) => card(e, tz)).join("")}</div>
<div class="hint">Horas en <strong>${esc(tz)}</strong>. El catálogo devuelve <span class="mono">nextDate</span> en UTC sin zona, así que la zona se fija acá; para la hora exacta de cada función, consulta la disponibilidad del evento.</div>`;

	return shell({ surface: "stage", title: "Eventos", body });
}
