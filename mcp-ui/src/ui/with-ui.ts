/**
 * `withUi` — adjunta un recurso `ui://` al resultado de un tool sin tocar el
 * payload estructurado.
 *
 * Contrato (hito 5 del ROADMAP-AI-FIRST):
 *  - **El agente razona con el JSON; el humano ve la UI.** El bloque de texto va
 *    SIEMPRE primero y con el mismo contenido que devolvía `run()`. Un cliente
 *    sin soporte de UI ignora el `resource` y no nota la diferencia.
 *  - **Nunca cambia el resultado.** Si el render explota, se registra y se
 *    devuelve el JSON solo: un bug de presentación no puede romper un tool.
 *  - **Nunca agrega UI a un error.** `isError` sale tal cual, sin adornos.
 *
 * Envoltorio de `run()` de `src/api.ts`, no reemplazo: la firma de entrada es la
 * misma promesa del SDK generado.
 */

export interface McpTextContent {
	type: "text";
	text: string;
}

export interface McpUiResource {
	type: "resource";
	resource: {
		uri: string;
		mimeType: "text/html";
		text: string;
	};
}

export interface McpToolResult {
	content: (McpTextContent | McpUiResource)[];
	isError?: boolean;
}

type SdkResult = { data?: unknown; error?: unknown };

/**
 * Construye el EmbeddedResource `ui://`. Es exactamente la forma que produce
 * `createUIResource()` de `@mcp-ui/server` con
 * `{ content: { type: "rawHtml" }, encoding: "text" }`; se arma a mano para no
 * sumar una dependencia por un objeto de tres campos. Si se prefiere el paquete,
 * reemplazar solo esta función.
 */
export function uiResource(uri: string, html: string): McpUiResource {
	return {
		type: "resource",
		resource: { uri, mimeType: "text/html", text: html },
	};
}

export interface WithUiOptions<T> {
	/** URI estable del recurso. Convención: `ui://freeticket/<tool>`. */
	uri: string;
	/** Render puro: payload → HTML autocontenido. Sin efectos, sin fetch. */
	render: (data: T) => string;
}

/**
 * Igual que `run()`, más el recurso visual cuando la llamada salió bien.
 *
 * ```ts
 * server.tool("reports_summary", "…", schema, async (q) =>
 *   withUi(getReportsSummary({ query: q, client }), {
 *     uri: "ui://freeticket/reports-summary",
 *     render: renderReportsSummary,
 *   }),
 * );
 * ```
 */
export async function withUi<T>(
	p: Promise<SdkResult>,
	{ uri, render }: WithUiOptions<T>,
): Promise<McpToolResult> {
	const r = await p;

	if (r.error !== undefined) {
		return {
			isError: true,
			content: [{ type: "text", text: JSON.stringify(r.error, null, 2) }],
		};
	}

	const text: McpTextContent = {
		type: "text",
		text: JSON.stringify(r.data, null, 2),
	};

	let ui: McpUiResource | undefined;
	try {
		ui = uiResource(uri, render(r.data as T));
	} catch (e) {
		// Un render roto degrada a JSON, no tumba el tool.
		console.error(`[mcp-ui] render failed for ${uri}:`, e);
	}

	return { content: ui ? [text, ui] : [text] };
}
