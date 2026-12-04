/**
 * Client & Server VietQR (EMVCo MPM + NAPAS247) payload builder.
 * Pure TypeScript, zero external API dependencies.
 */

const NAPAS_GUID = "A000000727";
const SERVICE_CODE_ACCOUNT = "QRIBFTTA";
const CURRENCY_VND = "704";
const COUNTRY_VN = "VN";

export interface VietQRParams {
  /** 6-digit NAPAS bank BIN (e.g. "970436" for Vietcombank) */
  bankBin: string;
  /** Beneficiary bank account number (preserved as string to keep leading zeros) */
  accountNo: string;
  /** Integer VND amount. Omit or <= 0 to generate a static QR without fixed amount. */
  amount?: number;
  /** Transfer memo/description (will be sanitized to ASCII alphanumeric, max 25-30 chars) */
  memo?: string;
}

/**
 * Format a single EMVCo Tag-Length-Value (TLV) field.
 */
export function formatTLV(id: string, value: string): string {
  const length = value.length.toString().padStart(2, "0");
  return `${id}${length}${value}`;
}

/**
 * Remove Vietnamese diacritics, strip all non-alphanumeric characters (keeping spaces),
 * collapse whitespace, and truncate to `maxLength` (default 25, max 30).
 */
export function sanitizeTransferMemo(text: string, maxLength = 25): string {
  const limit = Math.min(30, Math.max(1, Math.floor(maxLength)));
  const stripped = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (stripped.length <= limit) {
    return stripped;
  }

  return stripped.slice(0, limit).trim();
}

/**
 * Build a clean default transfer memo for a participant on a bill.
 */
export function buildDefaultTransferMemo(
  participantName: string,
  billTitle: string,
  maxLength = 25
): string {
  const combined = `${participantName} ${billTitle}`.trim();
  const sanitized = sanitizeTransferMemo(combined, maxLength);
  if (sanitized) return sanitized;
  return sanitizeTransferMemo(`Chia tien ${participantName}`, maxLength) || "Chia tien";
}

/**
 * Compute CRC-16/CCITT-FALSE checksum:
 * - Polynomial: 0x1021
 * - Initial value: 0xFFFF
 * - No reflection, XorOut = 0x0000
 * Returns 4-character uppercase hex string.
 */
export function calculateCRC16CCITT(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= (payload.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Build a valid EMVCo NAPAS247 VietQR string ready to be rendered as a QR code.
 */
export function buildVietQRPayload(params: VietQRParams): string {
  const bankBin = params.bankBin.trim();
  const accountNo = params.accountNo.trim();

  if (!/^\d{6}$/.test(bankBin)) {
    throw new Error("Mã BIN ngân hàng phải gồm đúng 6 chữ số.");
  }
  if (!accountNo || !/^[A-Za-z0-9]{1,40}$/.test(accountNo)) {
    throw new Error("Số tài khoản không hợp lệ.");
  }

  const roundedAmount =
    typeof params.amount === "number" && Number.isFinite(params.amount)
      ? Math.round(params.amount)
      : 0;
  const hasAmount = roundedAmount > 0;

  // ID 00: Payload Format Indicator = "01"
  const field00 = formatTLV("00", "01");
  // ID 01: Point of Initiation Method ("12" = Dynamic, "11" = Static)
  const field01 = formatTLV("01", hasAmount ? "12" : "11");

  // ID 38: Merchant Account Information (NAPAS VietQR)
  const beneficiaryOrg =
    formatTLV("00", bankBin) + formatTLV("01", accountNo);
  const merchantAccountInfo =
    formatTLV("00", NAPAS_GUID) +
    formatTLV("01", beneficiaryOrg) +
    formatTLV("02", SERVICE_CODE_ACCOUNT);
  const field38 = formatTLV("38", merchantAccountInfo);

  // ID 53: Transaction Currency = "704" (VND)
  const field53 = formatTLV("53", CURRENCY_VND);

  // ID 54: Transaction Amount (only when > 0)
  const field54 = hasAmount ? formatTLV("54", String(roundedAmount)) : "";

  // ID 58: Country Code = "VN"
  const field58 = formatTLV("58", COUNTRY_VN);

  // ID 62: Additional Data Field Template (Sub-tag 08: Purpose of Transaction)
  const sanitizedMemo = params.memo ? sanitizeTransferMemo(params.memo, 25) : "";
  const field62 = sanitizedMemo
    ? formatTLV("62", formatTLV("08", sanitizedMemo))
    : "";

  const payloadWithoutCrc = `${field00}${field01}${field38}${field53}${field54}${field58}${field62}6304`;
  const crc = calculateCRC16CCITT(payloadWithoutCrc);

  return `${payloadWithoutCrc}${crc}`;
}
