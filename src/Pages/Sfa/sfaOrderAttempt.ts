import type { SfaOrderInput } from "@/types/sfa";

export function pendingSfaOrder(storageKey: string): SfaOrderInput | undefined {
  try {
    const raw = sessionStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) as SfaOrderInput : undefined;
  } catch {
    return undefined;
  }
}

export function storeSfaOrderAttempt(storageKey: string, attempt?: SfaOrderInput) {
  try {
    if (attempt) sessionStorage.setItem(storageKey, JSON.stringify(attempt));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Retry remains available while the editor is open.
  }
}
