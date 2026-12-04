import { describe, expect, it } from "vitest";
import { getBankByBin, searchBanks } from "@/lib/banks";
import {
  buildDefaultTransferMemo,
  buildVietQRPayload,
  calculateCRC16CCITT,
  formatTLV,
  sanitizeTransferMemo,
} from "@/lib/vietqr";

/**
 * Simple EMVCo TLV parser used in tests to verify every generated tag & length.
 */
function parseTLV(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  let offset = 0;
  while (offset + 4 <= raw.length) {
    const tag = raw.slice(offset, offset + 2);
    const len = Number.parseInt(raw.slice(offset + 2, offset + 4), 10);
    const val = raw.slice(offset + 4, offset + 4 + len);
    result[tag] = val;
    offset += 4 + len;
  }
  return result;
}

describe("sanitizeTransferMemo", () => {
  it("strips Vietnamese diacritics (including đ/Đ), removes special chars & emoji, and truncates cleanly", () => {
    expect(sanitizeTransferMemo("Nguyễn Văn Ánh - Lẩu Thái 🍲!")).toBe(
      "Nguyen Van Anh Lau Thai"
    );
    expect(sanitizeTransferMemo("Đặng Quốc Đạt @ 123/456")).toBe(
      "Dang Quoc Dat 123 456"
    );
    expect(
      sanitizeTransferMemo("Chuỗi rất dài vượt quá hai mươi lăm ký tự chuẩn", 25)
        .length
    ).toBeLessThanOrEqual(25);
  });

  it("builds a clean default transfer memo", () => {
    const memo = buildDefaultTransferMemo("Trần Thị Điệp", "Tiệc tất niên 2026");
    expect(memo).toMatch(/^[A-Za-z0-9 ]+$/);
    expect(memo.length).toBeLessThanOrEqual(25);
    expect(memo.startsWith("Tran Thi Diep")).toBe(true);
  });
});

describe("calculateCRC16CCITT", () => {
  it("matches the standard CRC-16/CCITT-FALSE check vector", () => {
    expect(calculateCRC16CCITT("123456789")).toBe("29B1");
  });
});

describe("buildVietQRPayload", () => {
  it("generates a valid EMVCo NAPAS247 dynamic VietQR payload with exact TLV structure and CRC", () => {
    const payload = buildVietQRPayload({
      bankBin: "970436",
      accountNo: "0011001234567",
      amount: 150000,
      memo: "Nguyễn An - Lẩu Thái!",
    });

    // Verify CRC-16 over everything up to and including "6304"
    const bodyWithCrcTag = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(bodyWithCrcTag.endsWith("6304")).toBe(true);
    expect(crc).toBe(calculateCRC16CCITT(bodyWithCrcTag));
    expect(crc).toMatch(/^[0-9A-F]{4}$/);

    // Parse top-level TLVs
    const root = parseTLV(payload);
    expect(root["00"]).toBe("01"); // Payload Format Indicator
    expect(root["01"]).toBe("12"); // Dynamic QR
    expect(root["53"]).toBe("704"); // VND
    expect(root["54"]).toBe("150000"); // Amount
    expect(root["58"]).toBe("VN"); // Country
    expect(root["63"]).toBe(crc);

    // Parse Merchant Account Information (Tag 38)
    const tag38 = parseTLV(root["38"]);
    expect(tag38["00"]).toBe("A000000727"); // NAPAS GUID
    expect(tag38["02"]).toBe("QRIBFTTA"); // Transfer to Account

    // Parse Beneficiary Org (Tag 38 -> Sub-tag 01)
    const beneficiary = parseTLV(tag38["01"]);
    expect(beneficiary["00"]).toBe("970436");
    expect(beneficiary["01"]).toBe("0011001234567"); // Leading zeros preserved

    // Parse Additional Data Field (Tag 62 -> Sub-tag 08)
    const tag62 = parseTLV(root["62"]);
    expect(tag62["08"]).toBe("Nguyen An Lau Thai");
  });

  it("matches exact expected NAPAS247 string byte-for-byte", () => {
    const payload = buildVietQRPayload({
      bankBin: "970422",
      accountNo: "0987654321",
      amount: 50000,
      memo: "Chia tien an",
    });

    const expectedWithoutCrc =
      "000201" +
      "010212" +
      formatTLV(
        "38",
        "0010A000000727" +
          formatTLV("01", "0006970422" + "01100987654321") +
          "0208QRIBFTTA"
      ) +
      "5303704" +
      "540550000" +
      "5802VN" +
      formatTLV("62", formatTLV("08", "Chia tien an")) +
      "6304";

    expect(payload).toBe(
      expectedWithoutCrc + calculateCRC16CCITT(expectedWithoutCrc)
    );
  });

  it("generates a static QR (01=11) without tag 54 when amount is omitted or 0", () => {
    const payload = buildVietQRPayload({
      bankBin: "970407",
      accountNo: "19031234567890",
    });
    const root = parseTLV(payload);
    expect(root["01"]).toBe("11");
    expect(root["54"]).toBeUndefined();
    expect(root["62"]).toBeUndefined();
  });

  it("throws descriptive errors for invalid bank BIN or account number", () => {
    expect(() =>
      buildVietQRPayload({ bankBin: "123", accountNo: "123456" })
    ).toThrow();
    expect(() =>
      buildVietQRPayload({ bankBin: "970436", accountNo: "123-456!" })
    ).toThrow();
  });
});

describe("banks directory", () => {
  it("finds banks by BIN and supports Vietnamese/abbreviation search", () => {
    expect(getBankByBin("970436")?.shortName).toBe("Vietcombank");
    expect(searchBanks("tcb").some((b) => b.bin === "970407")).toBe(true);
    expect(searchBanks("ngoại thương").some((b) => b.bin === "970436")).toBe(
      true
    );
  });
});
