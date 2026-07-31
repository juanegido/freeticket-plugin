/**
 * La LogIA · modo batalla → tarjeta de puntuación (superficie **stage**).
 *
 * Muestra el fallo de una ronda: la línea del fan, los cinco ejes con su nota y
 * su razón, el total, y la salida — el show real y lo que el agente puede hacer
 * si se queda.
 *
 * Decisiones que el render impone:
 *  - **Nunca muestra contenido descalificado.** `fanLine` no llega en el payload
 *    cuando la entrada puntuó cero por atacar una característica; se muestra la
 *    categoría del fallo, no el texto. La regla no depende de que el render se
 *    porte bien: no tiene los datos.
 *  - **Los cinco ejes son la misma magnitud** (0–4 de "qué tan bien está hecho"),
 *    no cinco categorías distintas — así que un solo hue con distinta longitud,
 *    no un color por eje. Un arcoíris acá sugeriría que los ejes compiten entre sí.
 *  - **Cada nota va con su razón.** Un número sin motivo es un veredicto; con
 *    motivo es una clase de comedia, que es lo que hace que quieran otra ronda.
 *  - **El premio se declara, no se insinúa.** En exhibición dice que no hay premio.
 */

import { dateInTz, esc, money } from "../format";
import { icon, shell } from "../shell";
import type { LogiaScorecard } from "../payloads";

const MAX_AXIS = 4;
const MAX_TOTAL = 20;

const CSS = `
.hdr{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px;margin-bottom:16px}
.mark{font-weight:900;letter-spacing:-0.03em;font-size:clamp(1.5rem,5vw,2rem);line-height:1}
.mark span{color:var(--accent)}
.line{
  margin:0 0 18px;padding:14px 16px;border-radius:var(--radius-md);
  background:var(--muted);border-left:3px solid var(--accent);
  font-size:1rem;line-height:1.45;font-style:italic;
}
.dq{
  margin:0 0 18px;padding:14px 16px;border-radius:var(--radius-md);
  background:var(--muted);border-left:3px solid var(--destructive);
  display:flex;gap:11px;align-items:flex-start;font-size:.9375rem;line-height:1.45;
}
.dq span.i{width:17px;height:17px;flex:none;margin-top:2px;color:var(--destructive)}
.axes{display:grid;gap:13px}
.axis .top{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.axis .name{font-weight:700;font-size:.9375rem}
.axis .val{font-family:var(--font-mono);font-weight:700;font-size:.875rem;color:var(--muted-foreground)}
.axis .track{
  margin-top:6px;height:8px;border-radius:9999px;background:var(--muted);
  display:flex;gap:2px;overflow:hidden;
}
.axis .track i{flex:1;display:block;background:var(--border)}
.axis .track i.on{background:var(--accent)}
.axis .why{margin-top:5px;font-size:.8125rem;color:var(--muted-foreground);line-height:1.4}
.total{
  margin-top:20px;padding-top:16px;border-top:1px solid var(--border);
  display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px;
}
.total .n{font-family:var(--font-mono);font-weight:700;font-size:clamp(1.75rem,7vw,2.5rem);letter-spacing:-0.03em;line-height:1}
.total .n small{font-size:.875rem;color:var(--muted-foreground);font-weight:400;letter-spacing:0}
.verdict{margin-top:16px;font-size:1rem;line-height:1.5}
.keep{margin-top:12px}
.keep ul{margin:8px 0 0;padding-left:18px;display:grid;gap:5px;font-size:.875rem;color:var(--muted-foreground)}
.keep ul strong{color:var(--foreground);font-weight:600}
`;

function axisRow(a: { axis: string; value: number; note: string }): string {
	const v = Math.max(0, Math.min(MAX_AXIS, a.value));
	const pips = Array.from(
		{ length: MAX_AXIS },
		(_, i) => `<i class="${i < v ? "on" : ""}"></i>`,
	).join("");
	return `<div class="axis">
<div class="top"><span class="name">${esc(a.axis)}</span><span class="val">${v}/${MAX_AXIS}</span></div>
<div class="track" role="img" aria-label="${esc(a.axis)}: ${v} de ${MAX_AXIS}">${pips}</div>
<div class="why">${esc(a.note)}</div>
</div>`;
}

export function renderLogiaScorecard(d: LogiaScorecard): string {
	const s = d.show;
	const when = s.startsAt ? dateInTz(s.startsAt, s.timezone) : null;
	const price =
		s.priceFrom !== null ? money(s.priceFrom, s.currency) : null;

	const entry = d.disqualified
		? `<p class="dq"><span class="i">${icon.warn}</span><span>${esc(d.disqualified.reason)}</span></p>`
		: d.fanLine
			? `<p class="line">${esc(d.fanLine)}</p>`
			: "";

	const body = `<style>${CSS}</style>
<div class="hdr">
<h1>La Log<span style="color:var(--accent)">IA</span></h1>
<span class="sub">Ronda ${d.round}</span>
<span class="badge ${d.prize.kind === "none" ? "neutral" : "tickets"}" style="margin-left:auto">${esc(d.prize.label)}</span>
</div>

${entry}

<div class="card">
<div class="axes">${d.scores.map(axisRow).join("")}</div>
<div class="total">
<span class="mark">Puntaje</span>
<span class="n">${d.total}<small> / ${MAX_TOTAL}</small></span>
</div>
</div>

<p class="verdict">${esc(d.verdict)}</p>

<div class="card" style="margin-top:18px">
<h2>${esc(s.name)}</h2>
<div class="facts" style="display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-top:10px">
${s.city ? `<span class="badge neutral">${esc(s.city)}</span>` : ""}
${when ? `<span class="sub mono">${esc(when)}</span>` : ""}
${price ? `<span class="badge tickets">${esc(price)}</span>` : ""}
</div>
${
	s.maxPerOrder
		? `<p class="sub" style="margin-top:9px">Máximo ${s.maxPerOrder} entradas por orden.</p>`
		: ""
}
<div style="margin-top:15px">
<a class="btn" href="https://appfreeticket.com/eventos/${encodeURIComponent(s.slug)}" target="_blank" rel="noopener noreferrer">Ver LA LOGIA</a>
</div>
</div>

<div class="card keep" style="margin-top:12px">
<h2>Y me quedo</h2>
<ul>${d.keepAgent.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>
</div>`;

	return shell({ surface: "stage", title: `La LogIA · ronda ${d.round}`, body });
}
