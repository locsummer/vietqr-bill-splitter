import { ImageResponse } from "next/og";
import { getBillBySlug } from "@/db/queries";
import { getBankByBin } from "@/lib/banks";
import { calculateBill } from "@/lib/calculator";
import { formatVndWithSymbol } from "@/lib/format";

export const dynamic = "force-dynamic";
export const alt = "Chia tiền hóa đơn kèm VietQR tự động";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

interface OgFont {
  name: string;
  data: ArrayBuffer;
  style: "normal";
  weight: 400 | 700;
}

let cachedFontsPromise: Promise<OgFont[]> | null = null;

async function fetchGoogleFontTtf(weight: 400 | 700): Promise<ArrayBuffer | null> {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@${weight}&display=swap`,
      {
        headers: {
          // Request TTF format supported by Satori
          "User-Agent": "Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.1; Trident/6.0)",
        },
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"]truetype['"]\)/i);
    const fontUrl = match?.[1]?.replace(/['"]/g, "");
    if (!fontUrl) return null;

    const fontRes = await fetch(fontUrl, {
      signal: AbortSignal.timeout(2500),
    });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

async function getVietnameseFonts(): Promise<OgFont[]> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = (async () => {
      const [regular, bold] = await Promise.all([
        fetchGoogleFontTtf(400),
        fetchGoogleFontTtf(700),
      ]);
      const fonts: OgFont[] = [];
      if (regular) {
        fonts.push({
          name: "Be Vietnam Pro",
          data: regular,
          style: "normal",
          weight: 400,
        });
      }
      if (bold) {
        fonts.push({
          name: "Be Vietnam Pro",
          data: bold,
          style: "normal",
          weight: 700,
        });
      }
      return fonts;
    })();
  }
  const fonts = await cachedFontsPromise;
  if (fonts.length === 0) {
    cachedFontsPromise = null;
  }
  return fonts;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [bill, fonts] = await Promise.all([
    getBillBySlug(slug),
    getVietnameseFonts(),
  ]);

  const fontFamily =
    fonts.length > 0 ? '"Be Vietnam Pro", sans-serif' : "sans-serif";

  if (!bill) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #ecfdf5 0%, #f8fafc 100%)",
            fontFamily,
            padding: 64,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 28,
              fontWeight: 700,
              color: "#059669",
              marginBottom: 16,
            }}
          >
            CHIA TIỀN ĐI ĂN • VIETQR
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 48,
              fontWeight: 700,
              color: "#0f172a",
            }}
          >
            Không tìm thấy hóa đơn
          </div>
        </div>
      ),
      {
        ...size,
        ...(fonts.length > 0 ? { fonts } : {}),
      }
    );
  }

  const calculation = calculateBill({
    participants: bill.participants.map((p) => ({ id: p.id, name: p.name })),
    items: bill.items.map((item) => ({
      id: item.id,
      name: item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      assignments: item.assignments.map((a) => ({
        participantId: a.participantId,
        shareWeight: a.shareWeight,
      })),
    })),
    taxPercent: bill.taxPercent,
    serviceFeePercent: bill.serviceFeePercent,
    discountValue: bill.discountValue,
    discountType: bill.discountType,
    roundingMode: bill.roundingMode,
  });

  const displayTotal =
    bill.roundingMode === "ceil_1000"
      ? calculation.totalCollected
      : calculation.grandTotal;

  const calcMap = new Map(
    calculation.participants.map((p) => [p.participantId, p.finalAmount])
  );
  const payableParticipants = bill.participants.filter(
    (p) => (calcMap.get(p.id) ?? 0) > 0
  );
  const paidCount = payableParticipants.filter((p) => p.isPaid).length;
  const bank = getBankByBin(bill.bankBin);
  const truncatedTitle =
    bill.title.length > 48 ? `${bill.title.slice(0, 47)}…` : bill.title;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background:
            "linear-gradient(135deg, #047857 0%, #059669 45%, #10b981 100%)",
          padding: 44,
          fontFamily,
        }}
      >
        {/* Main Card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            backgroundColor: "#ffffff",
            borderRadius: 32,
            padding: "48px 54px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.18)",
          }}
        >
          {/* Top Brand Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: "#059669",
                  color: "#ffffff",
                  fontSize: 24,
                  fontWeight: 700,
                }}
              >
                QR
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#047857",
                  letterSpacing: "0.02em",
                }}
              >
                CHIA TIỀN ĐI ĂN • VIETQR
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor:
                  payableParticipants.length > 0 &&
                  paidCount === payableParticipants.length
                    ? "#d1fae5"
                    : "#fef3c7",
                color:
                  payableParticipants.length > 0 &&
                  paidCount === payableParticipants.length
                    ? "#065f46"
                    : "#92400e",
                padding: "10px 22px",
                borderRadius: 999,
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              {paidCount}/{payableParticipants.length} người đã trả
            </div>
          </div>

          {/* Center: Bill Title & Total */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 18,
              marginTop: 12,
              marginBottom: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 52,
                fontWeight: 700,
                color: "#0f172a",
                lineHeight: 1.2,
              }}
            >
              {truncatedTitle}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 26,
                  fontWeight: 400,
                  color: "#64748b",
                }}
              >
                Tổng cộng:
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: 64,
                  fontWeight: 700,
                  color: "#059669",
                }}
              >
                {formatVndWithSymbol(displayTotal)}
              </div>
            </div>
          </div>

          {/* Bottom Stats Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "2px solid #e2e8f0",
              paddingTop: 26,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", fontSize: 18, color: "#64748b" }}>
                  Thành viên
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: 28,
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {bill.participants.length} người
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", fontSize: 18, color: "#64748b" }}>
                  Số món
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: 28,
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {bill.items.length} món
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", fontSize: 18, color: "#64748b" }}>
                  Nhận qua
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: 28,
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {bank ? bank.shortName : `BIN ${bill.bankBin}`}
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                backgroundColor: "#f1f5f9",
                color: "#334155",
                padding: "12px 22px",
                borderRadius: 14,
                fontSize: 20,
                fontWeight: 700,
              }}
            >
              Mở link để quét VietQR →
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length > 0 ? { fonts } : {}),
    }
  );
}
