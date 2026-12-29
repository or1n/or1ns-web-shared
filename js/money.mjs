// Money as integer cents: read what a person typed, and show it. Pure (page and server).
//   parseCents("1.234,50") === 123450     centsText(123450) === "1234,50"     formatCents(123450, "nl-NL")

/** "12,50", "12.50", "1.234,50" or "€ 7" to cents; undefined when empty or not an amount (no negatives). */
export function parseCents(text) {
  let s = String(text ?? "").replace(/[€\s]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, "");
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(s);
  return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0") || 0) : undefined;
}

/**
 * A signed amount from a file (bank export, payslip, letter) to cents, without any float step; null when it is not one.
 * "+1.234,56", "-3,5", "1234.56", "12,-" and a minus sign printed after the figure. With no comma a dot is the decimal mark.
 */
export function signedCents(value) {
  let s = String(value ?? "").trim().replace(/[\s€]/g, "");
  const behind = s.endsWith("-") && !s.endsWith(",-") && !s.startsWith("-");
  if (behind) s = "-" + s.slice(0, -1);
  s = s.replace(/,-$/, ",00");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const m = /^([+-])?(\d{1,13})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const cents = Number(m[2]) * 100 + Number((m[3] || "").padEnd(2, "0") || 0);
  return m[1] === "-" && cents ? -cents : cents;
}

/** Cents as plain input text with a decimal comma, "" for nothing. */
export const centsText = (cents) => (cents === undefined || cents === null || cents === "" ? "" : (Number(cents) / 100).toFixed(2).replace(".", ","));

/** Cents as money in the locale. */
export const formatCents = (cents, locale, currency = "EUR") => new Intl.NumberFormat(locale, { style: "currency", currency }).format((Number(cents) || 0) / 100);
