/**
 * Snapshots + invariantes.
 *
 * Los snapshots atrapan cambios visuales no intencionales. Las invariantes son
 * lo que de verdad importa: convierten las reglas de design.md y del contrato
 * mcp-ui en aserciones, para que no dependan de que alguien se acuerde.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
	renderDestructivePreview,
	renderLogiaScorecard,
	renderOrderCreated,
	renderOrderStatus,
	renderPublicEventsList,
	renderReportsInventory,
	renderReportsSummary,
	renderReportsTimeseries,
	renderRoastVerdict,
	renderTicketAccess,
	withUi,
} from "../src/ui/index";

const fx = <T>(n: string): T =>
	JSON.parse(
		readFileSync(join(__dirname, "..", "fixtures", n), "utf8"),
	) as T;

const RENDERS: [string, () => string][] = [
	["reports_summary", () => renderReportsSummary(fx("reports-summary.json"))],
	[
		"reports_timeseries",
		() => renderReportsTimeseries(fx("reports-timeseries.json")),
	],
	[
		"reports_inventory",
		() => renderReportsInventory(fx("reports-inventory.json")),
	],
	[
		"tickets_access:valid",
		() => renderTicketAccess(fx("ticket-access-valid.json")),
	],
	[
		"tickets_access:refunded",
		() => renderTicketAccess(fx("ticket-access-refunded.json")),
	],
	[
		"confirm_destructive",
		() => renderDestructivePreview(fx("destructive-refund.json")),
	],
	[
		"public_events_list",
		() => renderPublicEventsList(fx("public-events-list.json")),
	],
	["public_orders_create", () => renderOrderCreated(fx("order-created.json"))],
	["public_orders_get", () => renderOrderStatus(fx("order-status-paid.json"))],
	["roast_verdict", () => renderRoastVerdict(fx("roast-verdict.json"))],
	["logia_scorecard", () => renderLogiaScorecard(fx("logia-scorecard.json"))],
];

describe("snapshots — payload fijo, HTML estable", () => {
	for (const [name, render] of RENDERS) {
		it(name, () => expect(render()).toMatchSnapshot());
	}
});

describe("autocontenido — cero requests externos", () => {
	for (const [name, render] of RENDERS) {
		it(name, () => {
			const html = render();
			// Nada que dispare un fetch al renderizar.
			expect(html).not.toMatch(/<img\b/i);
			expect(html).not.toMatch(/<script\b/i);
			expect(html).not.toMatch(/<link\b/i);
			expect(html).not.toMatch(/@import/i);
			expect(html).not.toMatch(/url\(\s*['"]?https?:/i);
			expect(html).not.toMatch(/\bfetch\s*\(/);
			expect(html).not.toMatch(/<iframe\b/i);
		});
	}

	it("los únicos enlaces externos son navegaciones que abre el humano", () => {
		const html = renderOrderCreated(fx("order-created.json"));
		const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
		expect(hrefs.length).toBeGreaterThan(0);
		for (const h of hrefs) {
			expect(h).toMatch(/^https:\/\/(www\.mercadopago\.com\.co|appfreeticket\.com)/);
		}
		// Un target=_blank sin noopener es una fuga de referrer.
		expect(html).toMatch(/rel="noopener noreferrer"/);
	});
});

describe("design.md", () => {
	for (const [name, render] of RENDERS) {
		it(`${name}: nunca #000000 puro`, () => {
			expect(render().toLowerCase()).not.toMatch(/#000000|#000\b/);
		});
	}

	it("el copy de cara al usuario no usa voseo", () => {
		const all = RENDERS.map(([, r]) => r()).join("\n");
		expect(all).not.toMatch(
			/\b(confirmá|comprá|elegí|revisá|probá|ampliá|decilo|tenés|podés|consultá|agregá)\b/i,
		);
	});

	it("respeta prefers-reduced-motion", () => {
		expect(renderReportsSummary(fx("reports-summary.json"))).toMatch(
			/prefers-reduced-motion/,
		);
	});
});

describe("escapado", () => {
	it("neutraliza HTML que venga en el payload", () => {
		const html = renderPublicEventsList([
			{
				slug: "x",
				name: '<img src=x onerror="alert(1)">',
				description: null,
				coverImageUrl: null,
				city: "</style><script>alert(2)</script>",
				nextDate: null,
				priceFrom: null,
				currency: "COP",
			},
		]);
		expect(html).not.toMatch(/<img\b/i);
		expect(html).not.toMatch(/<script\b/i);
		expect(html).toContain("&lt;img");
		expect(html).toContain("&lt;script");
	});
});

describe("formato — los dos errores que importan", () => {
	it("COP en unidades enteras, no centavos", () => {
		const html = renderOrderCreated(fx("order-created.json"));
		expect(html).toMatch(/100\.000/); // $100.000, nunca $1.000,00
		expect(html).not.toMatch(/1\.000,00/);
	});

	it("la hora sale en la zona del evento, no en UTC", () => {
		const html = renderTicketAccess(fx("ticket-access-valid.json"));
		// startsAt 2026-07-30T01:00Z en America/Bogota = 29 jul, 8:00 p. m.
		expect(html).toMatch(/29/);
		expect(html).not.toContain("2026-07-30T01:00:00.000Z");
	});
});

describe("withUi", () => {
	const ok = Promise.resolve({ data: { period: "2026-07" } });

	it("pone el texto primero: un cliente sin UI no nota el cambio", async () => {
		const r = await withUi(ok, { uri: "ui://t", render: () => "<p>hola</p>" });
		expect(r.content[0].type).toBe("text");
		expect(r.content[1].type).toBe("resource");
		expect(r.content).toHaveLength(2);
	});

	it("el recurso es text/html bajo ui://", async () => {
		const r = await withUi(ok, { uri: "ui://t", render: () => "<p>hola</p>" });
		const res = r.content[1];
		if (res.type !== "resource") throw new Error("esperaba resource");
		expect(res.resource.uri).toBe("ui://t");
		expect(res.resource.mimeType).toBe("text/html");
		expect(res.resource.text).toBe("<p>hola</p>");
	});

	it("no adorna errores", async () => {
		const r = await withUi(Promise.resolve({ error: { code: "NOT_FOUND" } }), {
			uri: "ui://t",
			render: () => "<p>no debería</p>",
		});
		expect(r.isError).toBe(true);
		expect(r.content).toHaveLength(1);
		expect(r.content[0].type).toBe("text");
	});

	it("un render roto degrada a JSON en vez de tumbar el tool", async () => {
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});
		const r = await withUi(ok, {
			uri: "ui://t",
			render: () => {
				throw new Error("boom");
			},
		});
		expect(r.isError).toBeUndefined();
		expect(r.content).toHaveLength(1);
		expect(r.content[0]).toMatchObject({ type: "text" });
		expect(spy).toHaveBeenCalled();
		spy.mockRestore();
	});
});

describe("estados vacíos", () => {
	it("no rompen y explican qué hacer", () => {
		expect(renderReportsTimeseries([])).toMatch(/no devolvió buckets/);
		expect(renderReportsInventory([])).toMatch(/Sin filas/);
		// El catálogo vacío advierte del filtro city roto en vez de mentir.
		expect(renderPublicEventsList([])).toMatch(/ese filtro está roto/);
	});
});
