import apiClient from "./axios";
import { apiData, type ApiEnvelope } from "./response";
import type { MijozQarzlari } from "@/types/qarzTaqsimoti";

export type ObyektQarzJami = {
  customerId: string;
  fullName: string;
  phone: string;
  obyektId: string | null;
  obyektName: string | null;
  currency: "UZS" | "USD";
  totalDebt: string;
  salesCount: number;
};

export async function obyektQarzJamlariniOlish(signal: AbortSignal): Promise<ObyektQarzJami[]> {
  return apiData((await apiClient.get<ObyektQarzJami[] | ApiEnvelope<ObyektQarzJami[]>>("/finance/debts", {
    params: { groupBy: "obyekt" },
    signal,
    xatoniYashirish: true,
  })).data);
}

// GET /partners/customers/:id/debts — mijozning ochiq qarzlari to'lov tartibida (eng eskisi birinchi),
// hisob qoldig'i va valyutalar bo'yicha jami qarz. `fon` — xato bo'lsa qizil toast chiqmaydi (oyna o'zi ko'rsatadi).
// `obyektId` (uuid yoki "NONE") — faqat shu obyektning qarzlari va jami; `byObyekt` doim butun mijoz bo'yicha.
export async function mijozQarzlariniOlish(customerId: string, fon = false, obyektId?: string): Promise<MijozQarzlari> {
  const sozlama = {
    ...(fon ? { xatoniYashirish: true } : {}),
    ...(obyektId ? { params: { obyektId } } : {}),
  };
  const javob = apiData(
    (await apiClient.get<MijozQarzlari | ApiEnvelope<MijozQarzlari>>(`/partners/customers/${customerId}/debts`, Object.keys(sozlama).length ? sozlama : undefined)).data
  );
  return {
    ...javob,
    items: Array.isArray(javob?.items) ? javob.items : [],
    byObyekt: Array.isArray(javob?.byObyekt) ? javob.byObyekt : [],
  };
}
