/**
 * `freeticket-roast` → el veredicto (superficie **stage**, negra).
 *
 * El roast es el gancho; la recomendación es el punto. Por eso la jerarquía
 * visual es: las líneas del roast grandes arriba, el giro, y después el show con
 * **una cita literal de su propia descripción**. Esa cita es el argumento — sin
 * ella la recomendación es un chiste con link.
 *
 * Reglas que el render impone por construcción:
 *  - **La cita es del evento, no del agente.** Va marcada como cita (`<blockquote>`,
 *    en itálica, atribuida al show) para que nunca se lea como línea del roast.
 *  - **Sin CTA de compra.** El botón lleva a la página del evento, no a un
 *    checkout: la orden solo se crea tras confirmación explícita, por
 *    `freeticket-comprar`. Un "Comprar ahora" acá saltaría ese paso.
 *  - **Fecha en la zona de la función.** `timezone` es obligatorio en el payload
 *    justamente para que no exista la versión que muestra UTC.
 *  - Orbe de gradiente estático de marca. Sin animación: es un render efímero
 *    dentro de un iframe, y `prefers-reduced-motion` ya lo cubriría igual.
 */

import { dateInTz, esc, money } from "../format";
import { shell } from "../shell";
import type { RoastVerdict } from "../payloads";

const CSS = `
.stagewrap{position:relative;isolation:isolate}
.orb{
  position:absolute;z-index:-1;inset-inline-start:-90px;inset-block-start:-120px;
  width:340px;height:340px;border-radius:9999px;pointer-events:none;
  background:radial-gradient(circle at 50% 50%,var(--chart-3) 0%,transparent 68%);
  opacity:.30;filter:blur(18px);
}
.orb2{
  inset-inline-start:auto;inset-inline-end:-110px;inset-block-start:120px;
  width:300px;height:300px;
  background:radial-gradient(circle at 50% 50%,var(--chart-2) 0%,transparent 68%);
  opacity:.22;
}
.kicker{
  font-size:.6875rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;
  color:var(--accent);
}
.roast{display:grid;gap:10px;margin:14px 0 20px}
.roast p{
  font-weight:900;letter-spacing:-0.02em;line-height:1.12;
  font-size:clamp(1.125rem,3.6vw,1.5rem);
}
.roast p:last-child{color:var(--muted-foreground)}
.turn{
  font-size:1rem;line-height:1.45;padding-left:14px;
  border-left:3px solid var(--primary);
}
.show{margin-top:18px}
.show h2{font-size:clamp(1.25rem,4.4vw,1.625rem);font-weight:900;line-height:1;letter-spacing:-0.02em}
blockquote.ev{
  margin:12px 0 0;padding:12px 16px;border-radius:var(--radius-md);
  background:var(--muted);color:var(--foreground);
  font-style:italic;font-size:.9375rem;line-height:1.45;
}
blockquote.ev cite{
  display:block;margin-top:7px;font-style:normal;font-size:.6875rem;
  letter-spacing:.06em;text-transform:uppercase;color:var(--muted-foreground);
}
.facts{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-top:14px}
.alt{margin-top:16px;font-size:.8125rem;color:var(--muted-foreground)}
.alt a{color:var(--accent);font-weight:700;text-decoration:none}
.alt a:hover{text-decoration:underline}
`;

export function renderRoastVerdict(d: RoastVerdict): string {
	const s = d.show;
	const when = s.startsAt ? dateInTz(s.startsAt, s.timezone) : null;
	const price =
		s.priceFrom !== null ? `desde ${money(s.priceFrom, s.currency)}` : null;
	const url = `https://appfreeticket.com/eventos/${encodeURIComponent(s.slug)}`;

	const body = `<style>${CSS}</style>
<div class="stagewrap">
<span class="orb" aria-hidden="true"></span>
<span class="orb orb2" aria-hidden="true"></span>

<div class="kicker">El veredicto</div>
<div class="roast">${d.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>
<p class="turn">${esc(d.diagnosis)}</p>

<div class="card show">
<h2>${esc(s.name)}</h2>
<blockquote class="ev">${esc(s.evidence)}<cite>De la descripción del show</cite></blockquote>
<div class="facts">
${s.city ? `<span class="badge neutral">${esc(s.city)}</span>` : ""}
${when ? `<span class="sub mono">${esc(when)}</span>` : ""}
${price ? `<span class="badge tickets">${esc(price)}</span>` : ""}
</div>
<div style="margin-top:16px">
<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Ver este show</a>
</div>
</div>

${
	d.alternate
		? `<p class="alt">¿No te suena? La otra opción es
<a href="https://appfreeticket.com/eventos/${encodeURIComponent(d.alternate.slug)}" target="_blank" rel="noopener noreferrer">${esc(d.alternate.name)}</a>${d.alternate.city ? ` en ${esc(d.alternate.city)}` : ""}.</p>`
		: ""
}
</div>`;

	return shell({ surface: "stage", title: `El veredicto · ${s.name}`, body });
}
