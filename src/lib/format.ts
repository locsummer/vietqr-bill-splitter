/**
 * Currency & number formatting helpers for VND inputs and displays.
 */

const vndFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

/**
 * Format an integer VND amount with comma thousands separators (e.g. 150,000).
 */
export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return vndFormatter.format(safe);
}

/**
 * Format an integer VND amount with trailing "đ" symbol (e.g. 150,000đ).
 */
export function formatVndWithSymbol(amount: number): string {
  return `${formatVnd(amount)}đ`;
}

const DEFAULT_MAX_VND = 1_000_000_000;

/**
 * Format raw text from a numeric input field into comma-separated digits.
 * Empty string stays empty so the user can clear the input cleanly.
 * Caps value at `maxValue` (default 1 billion VND) to prevent accidental extra zeros or overflow.
 */
export function formatNumericInput(
  raw: string,
  maxValue = DEFAULT_MAX_VND
): string {
  const digitsOnly = raw.replace(/\D/g, "");
  if (!digitsOnly) return "";
  const normalized = digitsOnly.replace(/^0+(?=\d)/, "");
  // Prevent unsafe integer overflow when pasting very long digit strings
  const capped =
    normalized.length > 12
      ? maxValue
      : Math.min(maxValue, Number.parseInt(normalized, 10));
  return vndFormatter.format(capped);
}

/**
 * Parse a formatted VND string (e.g. "150,000" or "150.000đ") into a non-negative integer.
 */
export function parseVndInput(
  raw: string,
  maxValue = DEFAULT_MAX_VND
): number {
  const digitsOnly = raw.replace(/\D/g, "");
  if (!digitsOnly) return 0;
  const normalized = digitsOnly.replace(/^0+(?=\d)/, "");
  if (normalized.length > 12) return maxValue;
  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(maxValue, parsed);
}

/**
 * Parse a decimal string (accepts both "." and "," as decimal separator) into a non-negative number.
 */
export function parseDecimalInput(raw: string, fallback = 0): number {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return fallback;
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
}
