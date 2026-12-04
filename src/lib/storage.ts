const STORAGE_KEY = "vietqr_bill_edit_secrets";
const BANK_PREF_KEY = "vietqr_last_bank_info";

type SecretMap = Record<string, string>;

export interface SavedBankInfo {
  bankBin: string;
  accountNo: string;
  accountName: string;
}

function readSecretMap(): SecretMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: SecretMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.length > 0) {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeSecretMap(map: SecretMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private-browsing errors gracefully
  }
}

export function getEditSecret(slug: string): string | null {
  if (!slug) return null;
  const map = readSecretMap();
  return map[slug] ?? null;
}

export function saveEditSecret(slug: string, editSecret: string): void {
  if (!slug || !editSecret) return;
  const map = readSecretMap();
  map[slug] = editSecret;
  writeSecretMap(map);
}

export function removeEditSecret(slug: string): void {
  if (!slug) return;
  const map = readSecretMap();
  if (slug in map) {
    delete map[slug];
    writeSecretMap(map);
  }
}

export function getAllSavedSlugs(): string[] {
  return Object.keys(readSecretMap());
}

export function getSavedBankInfo(): SavedBankInfo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BANK_PREF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBankInfo>;
    if (
      typeof parsed.bankBin === "string" &&
      typeof parsed.accountNo === "string"
    ) {
      return {
        bankBin: parsed.bankBin,
        accountNo: parsed.accountNo,
        accountName: typeof parsed.accountName === "string" ? parsed.accountName : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveBankInfo(info: SavedBankInfo): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BANK_PREF_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage errors gracefully
  }
}
