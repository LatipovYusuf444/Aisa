// Yetkazib beruvchi (zavod) bonusi — backend: /finance/supplier-bonuses.
export type ZavodBonusiHolati = "DRAFT" | "CONFIRMED" | "CANCELLED";

type NomliYozuv = { id: string; name?: string | null };

export type ZavodBonusi = {
  id: string;
  docNumber?: string | null;
  date?: string | null;
  supplierId: string;
  supplier?: NomliYozuv | null;
  amount: number | string;
  // Bonus valyutasi (backend 01.12): `amount` shu valyutada. Eski bonuslar — UZS; maydon kelmasa ham UZS.
  currency?: "UZS" | "USD" | null;
  note?: string | null;
  status: ZavodBonusiHolati;
  branchId?: string | null;
  branch?: NomliYozuv | null;
  createdBy?: { id: string; fullName?: string | null } | null;
  createdAt?: string;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
};

export type ZavodBonusiFiltri = {
  supplierId?: string;
  branchId?: string;
  status?: ZavodBonusiHolati;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type ZavodBonusiPayload = {
  supplierId: string;
  amount: number;
  // Ixtiyoriy (yuborilmasa UZS); PATCH da faqat qoralamada o'zgaradi, null yuborilmaydi (backend 400 qaytaradi).
  currency?: "UZS" | "USD";
  date?: string;
  branchId?: string;
  note?: string;
};
