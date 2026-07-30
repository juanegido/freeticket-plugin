/**
 * Formato y escapado. Sin dependencias: `Intl` alcanza.
 *
 * Los dos errores que estos helpers existen para hacer imposibles:
 *  1. Montos: la API devuelve **unidades enteras**, no centavos. `50000` COP es
 *     $50.000 — dividir por 100 cotiza una entrada de 500 pesos.
 *  2. Fechas: `startsAt` viene en UTC y cada fecha trae su `timezone` IANA.
 *     Renderizar el UTC crudo mueve el show un día (47 de 50 eventos del
 *     catálogo caen en otro día calendario en UTC que en hora local).
 */

/** Escapa para contexto de texto/atributo HTML. Todo dato de la API pasa por acá. */
export function esc(v: unknown): string {
	return String(v ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

/**
 * Monto en unidades enteras de su divisa. `money(50000,"COP")` → `$ 50.000`.
 * Nunca divide por 100 y nunca asume COP: la divisa la fija el organizador
 * (COP, USD, MXN, EUR…).
 */
export function money(amount: number, currency: string): string {
	try {
		const parts = new Intl.NumberFormat("es-CO", {
			style: "currency",
			currency,
			maximumFractionDigits: 0,
		}).formatToParts(amount);

		// es-CO separa el símbolo del número con un NBSP ("$\u00a050.000"). Se pega
		// solo cuando el símbolo termina en "$" ($50.000, US$12); un código
		// alfabético necesita el espacio o queda "EUR45".
		const sym = parts.find((x) => x.type === "currency")?.value ?? "";
		const glue = /\$$/.test(sym) ? "" : " ";

		return parts
			.map((x) => (x.type === "literal" ? glue : x.value))
			.join("")
			.trim();
	} catch {
		// Divisa no reconocida por Intl: no inventamos símbolo.
		return `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(amount)} ${currency}`;
	}
}

/** Compacto para ejes: `1,2 M` / `450 k`. Solo para labels de eje, nunca para totales. */
export function moneyAxis(amount: number): string {
	if (Math.abs(amount) >= 1_000_000)
		return `${(amount / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
	if (Math.abs(amount) >= 1_000)
		return `${Math.round(amount / 1_000).toLocaleString("es-CO")} k`;
	return amount.toLocaleString("es-CO");
}

export function int(n: number): string {
	return n.toLocaleString("es-CO");
}

/**
 * Reconstruye la fecha desde `formatToParts` en vez de limpiar la cadena ya
 * armada. Un `replace(/\./g,"")` sobre el resultado se come también el punto de
 * "p. m." y deja "8:00 p m", que se lee como un typo. Acá cada pieza se trata
 * por lo que es: se quita el punto de las abreviaturas (`mié.` → `mié`) y se
 * compacta el período del día (`p. m.` → `p.m.`).
 */
function partsToText(
	iso: string,
	tz: string,
	opts: Intl.DateTimeFormatOptions,
): string {
	const parts = new Intl.DateTimeFormat("es-CO", {
		timeZone: tz,
		...opts,
	}).formatToParts(new Date(iso));

	return parts
		.map((x) => {
			// "mié." → "mié" según la versión de ICU; "p. m." → "p.m." siempre.
			if (x.type === "weekday" || x.type === "month")
				return x.value.replace(/\.$/, "");
			if (x.type === "dayPeriod") return x.value.replace(/\s+/gu, "");
			return x.value;
		})
		.join("")
		// ICU separa la hora del período con U+202F (narrow no-break space), no con
		// U+00A0: normalizar TODO separador Unicode o queda "8:00p.m." pegado.
		.replace(/\p{Zs}/gu, " ")
		.trim();
}

/**
 * Fecha/hora local en la zona IANA del evento. `tz` es obligatorio a propósito:
 * no hay default razonable y omitirlo es exactamente el bug que evitamos.
 */
export function dateInTz(iso: string, tz: string): string {
	try {
		return partsToText(iso, tz, {
			weekday: "short",
			day: "2-digit",
			month: "short",
			hour: "numeric",
			minute: "2-digit",
			hour12: true,
		});
	} catch {
		return iso;
	}
}

/** Solo el día, en la zona del evento. Para agrupar/encabezar. */
export function dayInTz(iso: string, tz: string): string {
	try {
		return partsToText(iso, tz, {
			weekday: "short",
			day: "2-digit",
			month: "short",
		});
	} catch {
		return iso;
	}
}

/** Etiqueta de bucket de serie temporal (`2026-07-29` o ISO). Sin zona: ya viene agrupado. */
export function bucketLabel(bucket: string): string {
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(bucket);
	if (!m) return bucket;
	return new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" })
		.format(new Date(`${m[0]}T12:00:00Z`))
		.replace(/\./g, "");
}

export function pct(part: number, whole: number): number {
	return whole <= 0 ? 0 : Math.round((part / whole) * 100);
}
