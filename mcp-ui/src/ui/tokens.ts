/**
 * Tokens de marca, calcados de https://appfreeticket.com/design.md.
 *
 * Única fuente de verdad de color/forma/movimiento para los renders `ui://`.
 * Regla de design.md: **nunca hardcodear hex en un render** — todo sale de acá
 * como custom property. Si un token cambia en `globals.css`, se cambia acá y
 * los seis renders se actualizan juntos.
 *
 * Dos superficies fijas por audiencia (NO es un toggle de tema):
 *  - `stage`     — negro, B2C (catálogo, orden). Default de `:root`.
 *  - `dashboard` — claro, B2B (reportes, inventario, puerta, confirmaciones).
 */

export type Surface = "stage" | "dashboard";

/** Compartido por ambas superficies: forma, movimiento, glow, series de datos. */
const SHARED = `
  --radius-xs: 6px;
  --radius-sm: 10px;
  --radius-md: 14px;
  --radius-lg: 20px;
  --radius-xl: 28px;

  --dur-fast: 120ms;
  --dur-base: 200ms;
  --dur-slow: 360ms;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);

  --glow-yellow: 0 0 24px -4px #ffd10266, 0 0 8px -2px #ffd10240;
  --glow-teal:   0 0 24px -4px #1ebbb266, 0 0 8px -2px #1ebbb240;
  --glow-purple: 0 0 24px -4px #5615c166, 0 0 8px -2px #5615c140;

  /* Series de datos. design.md: usar SIEMPRE estos, no inventar por serie. */
  --chart-1: #ffd102;
  --chart-2: #1ebbb2;
  --chart-3: #5615c1;
  --chart-4: #ff4d2e;
  --chart-5: #999999;

  /* Dominios de negocio — usar por significado, no por apariencia. */
  --tickets: #1ebbb2;
  --tickets-foreground: #070707;
  --membresias: #5615c1;
  --membresias-foreground: #ffffff;
  --live: #ff4d2e;
  --live-foreground: #ffffff;

  --font-sans: Archivo, "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
`;

/** Stage — negro de marca. FT Base #070707, nunca #000000 puro. */
const STAGE = `
  --background: #070707;
  --foreground: #ffffff;
  --card: #17181b;
  --muted: #17181b;
  --muted-foreground: #999999;
  --border: #26272b;
  --input: #17181b;
  --primary: #ffd102;
  --primary-foreground: #070707;
  --accent: #1ebbb2;
  --accent-foreground: #070707;
  --ring: #1ebbb2;
  --destructive: #e5484d;
  --destructive-foreground: #ffffff;
`;

/** Dashboard — "paper" claro. Tablas densas necesitan legibilidad, no ambiente. */
const DASHBOARD = `
  --background: #ffffff;
  --foreground: #070707;
  --card: #ffffff;
  --muted: #f5f5f5;
  --muted-foreground: #717182;
  --border: #e0e0e0;
  --input: #f7f7f7;
  --primary: #ffd102;
  --primary-foreground: #070707;
  --accent: #ffd102;
  --accent-foreground: #070707;
  --ring: #ffd102;
  --destructive: #e5484d;
  --destructive-foreground: #ffffff;
`;

export function surfaceVars(surface: Surface): string {
	return `:root{${SHARED}${surface === "stage" ? STAGE : DASHBOARD}}`;
}

/** Color de superficie plano — lo necesitan los gaps de 2px entre marcas. */
export const SURFACE_HEX: Record<Surface, string> = {
	stage: "#070707",
	dashboard: "#ffffff",
};
