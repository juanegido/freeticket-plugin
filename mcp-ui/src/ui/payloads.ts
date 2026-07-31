/**
 * Formas de payload que consumen los renders.
 *
 * Espejo de los tipos generados (`src/client/types.gen.ts`,
 * `src/public-client/types.gen.ts`) — se declaran acá aparte para que los
 * renders y sus tests no dependan del codegen. Al integrar en `freeticket-mcp`,
 * reemplazar por los `import type` de los clientes generados: los campos son los
 * mismos, tomados de `openapi.json` 1.5.0 y `public-openapi.json` 0.3.0.
 *
 * Un render nunca inventa un campo que el contrato no expone.
 */

export type EventStatus =
	| "DRAFT"
	| "PUBLISHED"
	| "SOLD_OUT"
	| "CANCELLED"
	| "COMPLETED";

export type SaleStatus =
	| "PENDING"
	| "CONFIRMED"
	| "ABANDONED"
	| "CANCELLED"
	| "REFUNDED";

/** `GET /reports/summary` */
export interface ReportSummary {
	period: string;
	currency: string;
	revenue: number;
	ticketsSold: number;
	salesCount: number;
	activeMemberships: number;
}

/** `GET /reports/timeseries` */
export interface ReportTimeseriesRow {
	bucket: string;
	revenue: number;
	ticketsSold: number;
	salesCount: number;
}

/** `GET /reports/inventory` */
export interface InventoryRow {
	eventId: string;
	eventName: string;
	eventStatus: EventStatus;
	eventDateId: string | null;
	startsAt: string | null;
	ticketTypeId: string | null;
	ticketTypeName: string | null;
	capacity: number;
	sold: number;
	reserved: number;
	available: number;
}

/** `GET /tickets/{ticketCode}/access` */
export interface TicketAccess {
	ticketCode: string;
	valid: boolean;
	status: "VALID" | "USED" | "INVALID";
	saleStatus: SaleStatus;
	eventId: string;
	eventName: string;
	eventDateId: string;
	startsAt: string;
	ticketTypeName: string;
	checkedInAt: string | null;
}

/** `GET /public/events` — `PublicEventSummary` */
export interface PublicEventSummary {
	slug: string;
	name: string;
	description: string | null;
	coverImageUrl: string | null;
	city: string | null;
	nextDate: string | null;
	priceFrom: number | null;
	currency: string;
}

/** `POST /public/orders` — `OrderCreated` */
export interface OrderCreated {
	orderId: string;
	reference: string;
	status: "pending" | "paid" | "expired" | "cancelled";
	total: number;
	currency: string;
	checkoutUrl: string;
}

/** `GET /public/orders/{id}` — `OrderStatus` */
export interface OrderStatusPayload {
	orderId: string;
	reference: string;
	status: "pending" | "paid" | "expired" | "cancelled";
	total: number;
	currency: string;
	tickets: { ticketCode: string; ticketTypeName: string }[];
}

/**
 * Veredicto del `freeticket-roast`. Tampoco es respuesta de la API: lo compone
 * la skill con el roast que escribió y el evento que YA leyó del catálogo en
 * vivo. `evidence` es una cita literal de la `description` de ese evento — es lo
 * que convierte la recomendación en un argumento y no en un chiste con link.
 */
export interface RoastVerdict {
	/** El roast. Tres o cuatro líneas; el render no recorta ni reescribe. */
	lines: string[];
	/** El giro: por qué ese defecto apunta a ese show. */
	diagnosis: string;
	show: {
		slug: string;
		name: string;
		/** Cita literal de la descripción del evento. */
		evidence: string;
		city: string | null;
		startsAt: string | null;
		/** Zona IANA de la función. Sin esto no se puede mostrar la hora. */
		timezone: string;
		priceFrom: number | null;
		currency: string;
	};
	/** Segunda opción. Una, no cinco. */
	alternate?: { slug: string; name: string; city: string | null };
}

/**
 * Tarjeta de puntuación del modo batalla de La LogIA.
 *
 * `fanLine` solo viene cuando la entrada **puntuó**. Si fue descalificada, el
 * payload trae `disqualified` y NO la línea: la regla de moderación es no
 * repetir nunca el contenido descalificado, ni siquiera para explicar el fallo.
 * El render no puede violarla porque no recibe el texto.
 */
export interface LogiaScorecard {
	round: number;
	/** La línea del fan, solo si puntuó. Ausente si fue descalificada. */
	fanLine?: string;
	/** Motivo por categoría, nunca citando el contenido. */
	disqualified?: { reason: string };
	scores: { axis: string; value: number; note: string }[];
	/** 0–20. El render no lo recalcula: lo puntúa la skill. */
	total: number;
	/** La respuesta del agente al cierre de la ronda. */
	verdict: string;
	/**
	 * Sin credencial de workspace el modo corre en exhibición y esto va en
	 * `none` — se dice, no se insinúa un premio que no existe.
	 */
	prize: { kind: "none" | "discount" | "comp"; label: string };
	show: {
		slug: string;
		name: string;
		city: string | null;
		startsAt: string | null;
		timezone: string;
		priceFrom: number | null;
		currency: string;
		maxPerOrder: number | null;
	};
	/** Lo que el agente sí puede hacer si se queda. Solo capacidades reales. */
	keepAgent: string[];
}

/**
 * Preview de una operación destructiva. No es una respuesta de la API: lo arma
 * el tool con lo que YA leyó, para mostrar qué se va a borrar/reembolsar antes
 * de confirmar. El render no decide nada — solo muestra.
 */
export interface DestructivePreview {
	/** Tool que se va a ejecutar, p. ej. `sales_refund`. */
	operation: string;
	/** Verbo humano en español neutro: "reembolsar", "borrar", "cancelar". */
	verb: string;
	/** Tipo de recurso: "Venta", "Evento", "Tipo de ticket"… */
	resourceKind: string;
	resourceLabel: string;
	resourceId: string;
	/** Consecuencias concretas, una por línea. Nada genérico. */
	consequences: string[];
	amount?: { value: number; currency: string };
	/** `true` cuando la operación no se puede deshacer. */
	irreversible: boolean;
}
