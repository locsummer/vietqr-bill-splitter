export interface BankInfo {
  bin: string;
  code: string;
  shortName: string;
  name: string;
  keywords: string[];
}

/**
 * Static directory of Vietnamese banks with official 6-digit NAPAS BIN codes.
 * Ordered with the most commonly used banks first for fast mobile selection.
 */
export const VIETNAM_BANKS: readonly BankInfo[] = [
  {
    bin: "970436",
    code: "VCB",
    shortName: "Vietcombank",
    name: "Ngân hàng TMCP Ngoại thương Việt Nam",
    keywords: ["vcb", "vietcombank", "ngoai thuong"],
  },
  {
    bin: "970407",
    code: "TCB",
    shortName: "Techcombank",
    name: "Ngân hàng TMCP Kỹ thương Việt Nam",
    keywords: ["tcb", "techcombank", "ky thuong"],
  },
  {
    bin: "970422",
    code: "MB",
    shortName: "MBBank",
    name: "Ngân hàng TMCP Quân đội",
    keywords: ["mb", "mbbank", "quan doi"],
  },
  {
    bin: "970418",
    code: "BIDV",
    shortName: "BIDV",
    name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam",
    keywords: ["bidv", "dau tu phat trien"],
  },
  {
    bin: "970415",
    code: "ICB",
    shortName: "VietinBank",
    name: "Ngân hàng TMCP Công thương Việt Nam",
    keywords: ["icb", "vtb", "vietinbank", "cong thuong"],
  },
  {
    bin: "970416",
    code: "ACB",
    shortName: "ACB",
    name: "Ngân hàng TMCP Á Châu",
    keywords: ["acb", "a chau"],
  },
  {
    bin: "970432",
    code: "VPB",
    shortName: "VPBank",
    name: "Ngân hàng TMCP Việt Nam Thịnh Vượng",
    keywords: ["vpb", "vpbank", "thinh vuong"],
  },
  {
    bin: "970423",
    code: "TPB",
    shortName: "TPBank",
    name: "Ngân hàng TMCP Tiên Phong",
    keywords: ["tpb", "tpbank", "tien phong"],
  },
  {
    bin: "970405",
    code: "VBA",
    shortName: "Agribank",
    name: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam",
    keywords: ["agribank", "vba", "nong nghiep"],
  },
  {
    bin: "970403",
    code: "STB",
    shortName: "Sacombank",
    name: "Ngân hàng TMCP Sài Gòn Thương Tín",
    keywords: ["stb", "sacombank", "sai gon thuong tin"],
  },
  {
    bin: "970437",
    code: "HDB",
    shortName: "HDBank",
    name: "Ngân hàng TMCP Phát triển TP.HCM",
    keywords: ["hdb", "hdbank"],
  },
  {
    bin: "970441",
    code: "VIB",
    shortName: "VIB",
    name: "Ngân hàng TMCP Quốc tế Việt Nam",
    keywords: ["vib", "quoc te"],
  },
  {
    bin: "970443",
    code: "SHB",
    shortName: "SHB",
    name: "Ngân hàng TMCP Sài Gòn - Hà Nội",
    keywords: ["shb", "sai gon ha noi"],
  },
  {
    bin: "970426",
    code: "MSB",
    shortName: "MSB",
    name: "Ngân hàng TMCP Hàng Hải",
    keywords: ["msb", "hang hai", "maritime"],
  },
  {
    bin: "970448",
    code: "OCB",
    shortName: "OCB",
    name: "Ngân hàng TMCP Phương Đông",
    keywords: ["ocb", "phuong dong"],
  },
  {
    bin: "970440",
    code: "SEAB",
    shortName: "SeABank",
    name: "Ngân hàng TMCP Đông Nam Á",
    keywords: ["seab", "seabank", "dong nam a"],
  },
  {
    bin: "970431",
    code: "EIB",
    shortName: "Eximbank",
    name: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam",
    keywords: ["eib", "eximbank", "xuat nhap khau"],
  },
  {
    bin: "970449",
    code: "LPB",
    shortName: "LPBank",
    name: "Ngân hàng TMCP Lộc Phát Việt Nam",
    keywords: ["lpb", "lpbank", "lien viet", "lienvietpostbank", "loc phat"],
  },
  {
    bin: "970428",
    code: "NAB",
    shortName: "Nam A Bank",
    name: "Ngân hàng TMCP Nam Á",
    keywords: ["nab", "nam a", "namabank"],
  },
  {
    bin: "970454",
    code: "VCCB",
    shortName: "BVBank / Timo",
    name: "Ngân hàng TMCP Bản Việt (BVBank / Timo)",
    keywords: ["bvbank", "ban viet", "vccb", "timo"],
  },
  {
    bin: "546034",
    code: "CAKE",
    shortName: "CAKE by VPBank",
    name: "Ngân hàng số CAKE by VPBank",
    keywords: ["cake", "vpbank"],
  },
  {
    bin: "546035",
    code: "UBANK",
    shortName: "Ubank by VPBank",
    name: "Ngân hàng số Ubank by VPBank",
    keywords: ["ubank", "vpbank"],
  },
  {
    bin: "970425",
    code: "ABB",
    shortName: "ABBank",
    name: "Ngân hàng TMCP An Bình",
    keywords: ["abb", "abbank", "an binh"],
  },
  {
    bin: "970409",
    code: "BAB",
    shortName: "Bac A Bank",
    name: "Ngân hàng TMCP Bắc Á",
    keywords: ["bab", "bac a", "bacabank"],
  },
  {
    bin: "970438",
    code: "BVB",
    shortName: "BaoViet Bank",
    name: "Ngân hàng TMCP Bảo Việt",
    keywords: ["bvb", "baoviet", "bao viet"],
  },
  {
    bin: "970452",
    code: "KLB",
    shortName: "KienlongBank",
    name: "Ngân hàng TMCP Kiên Long",
    keywords: ["klb", "kienlong", "kien long"],
  },
  {
    bin: "970419",
    code: "NCB",
    shortName: "NCB",
    name: "Ngân hàng TMCP Quốc Dân",
    keywords: ["ncb", "quoc dan"],
  },
  {
    bin: "970430",
    code: "PGB",
    shortName: "PGBank",
    name: "Ngân hàng TMCP Thịnh vượng và Phát triển",
    keywords: ["pgb", "pgbank"],
  },
  {
    bin: "970412",
    code: "PVCB",
    shortName: "PVcomBank",
    name: "Ngân hàng TMCP Đại Chúng Việt Nam",
    keywords: ["pvcb", "pvcombank", "dai chung"],
  },
  {
    bin: "970400",
    code: "SGICB",
    shortName: "SaigonBank",
    name: "Ngân hàng TMCP Sài Gòn Công Thương",
    keywords: ["sgicb", "saigonbank", "sai gon cong thuong"],
  },
  {
    bin: "970427",
    code: "VAB",
    shortName: "VietABank",
    name: "Ngân hàng TMCP Việt Á",
    keywords: ["vab", "vietabank", "viet a"],
  },
  {
    bin: "970433",
    code: "VIETBANK",
    shortName: "VietBank",
    name: "Ngân hàng TMCP Việt Nam Thương Tín",
    keywords: ["vietbank", "thuong tin"],
  },
  {
    bin: "970424",
    code: "SHBVN",
    shortName: "Shinhan Bank",
    name: "Ngân hàng TNHH MTV Shinhan Việt Nam",
    keywords: ["shinhan", "shbvn"],
  },
  {
    bin: "970457",
    code: "WVN",
    shortName: "Woori Bank",
    name: "Ngân hàng TNHH MTV Woori Việt Nam",
    keywords: ["woori", "wvn"],
  },
  {
    bin: "422589",
    code: "CIMB",
    shortName: "CIMB",
    name: "Ngân hàng TNHH MTV CIMB Việt Nam",
    keywords: ["cimb"],
  },
  {
    bin: "458761",
    code: "HSBC",
    shortName: "HSBC",
    name: "Ngân hàng TNHH MTV HSBC Việt Nam",
    keywords: ["hsbc"],
  },
  {
    bin: "970410",
    code: "SCVN",
    shortName: "Standard Chartered",
    name: "Ngân hàng TNHH MTV Standard Chartered Việt Nam",
    keywords: ["scvn", "standard chartered"],
  },
  {
    bin: "970439",
    code: "PBVN",
    shortName: "Public Bank",
    name: "Ngân hàng TNHH MTV Public Việt Nam",
    keywords: ["pbvn", "public bank"],
  },
  {
    bin: "970434",
    code: "IVB",
    shortName: "Indovina Bank",
    name: "Ngân hàng TNHH Indovina",
    keywords: ["ivb", "indovina"],
  },
  {
    bin: "970458",
    code: "UOB",
    shortName: "UOB",
    name: "Ngân hàng United Overseas Bank Việt Nam",
    keywords: ["uob"],
  },
];

const bankByBinMap = new Map<string, BankInfo>(
  VIETNAM_BANKS.map((bank) => [bank.bin, bank])
);

export function getBankByBin(bin: string): BankInfo | undefined {
  return bankByBinMap.get(bin.trim());
}

function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function searchBanks(query: string): BankInfo[] {
  const normalized = normalizeForSearch(query);
  if (!normalized) return [...VIETNAM_BANKS];

  return VIETNAM_BANKS.filter((bank) => {
    const haystack = [
      bank.bin,
      bank.code,
      bank.shortName,
      bank.name,
      ...bank.keywords,
    ]
      .map(normalizeForSearch)
      .join(" ");
    return haystack.includes(normalized);
  });
}
