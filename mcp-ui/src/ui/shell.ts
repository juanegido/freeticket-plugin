/**
 * Shell del documento HTML para un recurso `ui://`.
 *
 * Reglas duras (design.md + contrato mcp-ui):
 *  - **Cero requests externos.** Sin Google Fonts, sin CDN, sin imágenes remotas.
 *    El recurso se renderiza en un iframe sandboxeado; cualquier fetch externo
 *    falla o filtra. Por eso Archivo se declara pero se degrada al stack del
 *    sistema, y las portadas de evento se dibujan (gradiente de marca) en vez
 *    de cargarse.
 *  - **Render puro del payload.** Cero lógica de negocio acá: si un número no
 *    vino en el JSON, no se calcula ni se estima.
 *  - Animar solo `transform` / `opacity` / `box-shadow`; respetar
 *    `prefers-reduced-motion` siempre.
 *  - Mobile-first: nada de scroll horizontal en el body; lo ancho scrollea en su
 *    propio contenedor.
 */

import { type Surface, surfaceVars } from "./tokens";

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0;padding:20px;
  background:var(--background);color:var(--foreground);
  font-family:var(--font-sans);font-size:1rem;line-height:1.5;
  -webkit-font-smoothing:antialiased;
  overflow-x:hidden;
}
h1,h2,h3{margin:0;font-weight:900;letter-spacing:-0.02em;line-height:.95}
h1{font-size:clamp(1.35rem,4vw,1.75rem)}
h2{font-size:1rem;letter-spacing:-0.01em;line-height:1.2}
p{margin:0}
.wrap{max-width:960px;margin:0 auto}
.head{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px;margin-bottom:18px}
.sub{color:var(--muted-foreground);font-size:.8125rem}
.mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}

/* Cards: rounded-lg (20px). Nunca pill. */
.card{
  background:var(--card);border:1px solid var(--border);
  border-radius:var(--radius-lg);padding:16px;
}
.grid{display:grid;gap:12px}
@media(min-width:560px){.grid.c2{grid-template-columns:repeat(2,1fr)}}
@media(min-width:760px){.grid.c4{grid-template-columns:repeat(4,1fr)}}

/* Stat tile — hero number. Sin plot, así que sin hover. */
.tile .label{
  font-size:.6875rem;text-transform:uppercase;letter-spacing:.08em;
  color:var(--muted-foreground);font-weight:600;
}
.tile .value{
  font-family:var(--font-mono);font-weight:700;
  font-size:clamp(1.5rem,5vw,2rem);line-height:1.1;letter-spacing:-0.02em;
  margin-top:6px;font-variant-numeric:tabular-nums;
}
.tile .foot{margin-top:4px;font-size:.75rem;color:var(--muted-foreground)}

/* Badges/tags: pill. Colorean por dominio de negocio. */
.badge{
  display:inline-flex;align-items:center;gap:6px;
  padding:4px 11px;border-radius:9999px;
  font-size:.6875rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;
  white-space:nowrap;
}
.badge.tickets{background:var(--tickets);color:var(--tickets-foreground)}
.badge.membresias{background:var(--membresias);color:var(--membresias-foreground)}
.badge.live{background:var(--live);color:var(--live-foreground)}
.badge.bad{background:var(--destructive);color:var(--destructive-foreground)}
.badge.neutral{background:var(--muted);color:var(--muted-foreground);border:1px solid var(--border)}
.badge svg{width:12px;height:12px;flex:none}

/* Botón sólido: pill + glow en hover. 44px de target táctil. */
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:8px;
  min-height:44px;padding:0 22px;border:0;border-radius:9999px;
  font-family:inherit;font-size:.9375rem;font-weight:700;cursor:pointer;
  text-decoration:none;
  background:var(--primary);color:var(--primary-foreground);
  transition:box-shadow var(--dur-base) var(--ease),transform var(--dur-fast) var(--ease-spring);
}
.btn:hover{box-shadow:var(--glow-yellow)}
.btn:active{transform:scale(.98)}
.btn:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.btn.teal{background:var(--tickets);color:var(--tickets-foreground)}
.btn.teal:hover{box-shadow:var(--glow-teal)}

/* Chart shell — lo ancho scrollea acá, no en el body. */
.plot{overflow-x:auto;overscroll-behavior-x:contain}
svg.chart{display:block;width:100%;height:auto;min-width:280px}
svg.chart .grid-line{stroke:var(--border);stroke-width:1}
svg.chart .axis{fill:var(--muted-foreground);font-size:10px;font-family:var(--font-mono)}
svg.chart .mark{transition:opacity var(--dur-fast) var(--ease)}
svg.chart:hover .mark{opacity:.45}
svg.chart .mark:hover,svg.chart .mark:focus-visible{opacity:1;outline:none}
svg.chart .mark-label{
  fill:var(--foreground);font-size:10px;font-weight:700;
  font-family:var(--font-mono);pointer-events:none;
}

/* Leyenda: presente siempre con >=2 series. La identidad nunca es solo color. */
.legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px;font-size:.75rem}
.legend .item{display:inline-flex;align-items:center;gap:7px;color:var(--muted-foreground)}
.legend .swatch{width:10px;height:10px;border-radius:3px;flex:none}

/* Barra apilada: 2px de gap de superficie entre segmentos (mark spec). */
.stack{display:flex;height:16px;border-radius:9999px;overflow:hidden;background:var(--muted);gap:2px}
.stack span{display:block;height:100%}

/* Vista tabla — el relief obligatorio cuando el fill queda bajo 3:1. */
details.data{margin-top:14px}
details.data summary{
  cursor:pointer;font-size:.75rem;color:var(--muted-foreground);
  padding:8px 0;min-height:32px;
}
details.data summary:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.tblwrap{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:.8125rem}
th,td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--border);white-space:nowrap}
th{font-size:.6875rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted-foreground)}
td.num,th.num{text-align:right;font-family:var(--font-mono);font-variant-numeric:tabular-nums}

.rows{display:grid;gap:10px}
.row{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;justify-content:space-between}
.hint{
  margin-top:14px;padding:11px 14px;border-radius:var(--radius-md);
  background:var(--muted);color:var(--muted-foreground);font-size:.8125rem;
}
.hint strong{color:var(--foreground)}

@media(prefers-reduced-motion:reduce){
  *{transition:none!important;animation:none!important}
}
`;

export interface ShellOptions {
	surface: Surface;
	/** Título del documento. No se muestra: lo lee el cliente/lector de pantalla. */
	title: string;
	body: string;
}

/** Envuelve un fragmento en un documento HTML autocontenido. */
export function shell({ surface, title, body }: ShellOptions): string {
	return `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>${surfaceVars(surface)}${BASE_CSS}</style>
</head><body><div class="wrap">${body}</div></body></html>`;
}

/** Iconos como SVG inline — design.md prohíbe emojis en la UI de producto. */
export const icon = {
	check:
		'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
	cross:
		'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
	clock:
		'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 4.6V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
	warn: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2l6 11.6H2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 6.4v3.1M8 11.6v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};
