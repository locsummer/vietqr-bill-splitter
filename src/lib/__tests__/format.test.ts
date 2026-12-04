import { describe, expect, it } from "vitest";
import {
  formatNumericInput,
  formatVnd,
  formatVndWithSymbol,
  parseDecimalInput,
  parseVndInput,
} from "@/lib/format";

describe("format helpers", () => {
  it("formats VND amounts with comma thousands separators", () => {
    expect(formatVnd(0)).toBe("0");
    expect(formatVnd(150_000)).toBe("150,000");
    expect(formatVndWithSymbol(1_250_000)).toBe("1,250,000đ");
    expect(formatVnd(Number.NaN)).toBe("0");
  });

  it("formats and parses raw numeric inputs while capping at 1 billion VND", () => {
    expect(formatNumericInput("")).toBe("");
    expect(formatNumericInput("000150000")).toBe("150,000");
    expect(formatNumericInput("150,000đ")).toBe("150,000");
    expect(formatNumericInput("99999999999999999999")).toBe("1,000,000,000");

    expect(parseVndInput("")).toBe(0);
    expect(parseVndInput("150,000")).toBe(150_000);
    expect(parseVndInput("150.000đ")).toBe(150_000);
    expect(parseVndInput("99999999999999999999")).toBe(1_000_000_000);
  });

  it("parses decimal inputs with either dot or comma separators", () => {
    expect(parseDecimalInput("7.5")).toBe(7.5);
    expect(parseDecimalInput("7,5")).toBe(7.5);
    expect(parseDecimalInput("")).toBe(0);
    expect(parseDecimalInput("abc", 8)).toBe(8);
    expect(parseDecimalInput("-5", 0)).toBe(0);
  });
});
