import type { HisobotValyutasi } from "./hisobotValyutasi";

export type HisobKitobHujjatQatori = {
  id: string;
  // Asl hujjat IDsi (sotuv / kirim): qator bosilganda shu hujjat ochiladi. Kelmagan bo'lsa — "".
  refId: string;
  hujjat: string;
  turi: string;
  sana: string;
  debet: number | null;
  kredit: number | null;
  qoldiq: number | null;
};

function summa(value: unknown): number | null {
  if (value === null || value === undefined || (typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && !value.trim())) return null;
  const son = Number(value);
  return Number.isFinite(son) ? son : null;
}

// Hujjatlar oynasidan ochiladigan turlar → Tovar harakati hisobotidagi HujjatKorish turi.
// Faqat backend refId'ni aniq shu hujjatga bergan turlar: PURCHASE — /inventory/purchases/{refId}, SALE — sotuv IDsi.
const OCHILADIGAN_TURLAR: Record<string, string> = { PURCHASE: "PURCHASE", SALE: "SALE" };

export function hujjatOchishTuri(row: Pick<HisobKitobHujjatQatori, "turi" | "refId">) {
  return row.refId ? OCHILADIGAN_TURLAR[row.turi] ?? null : null;
}

/** Backendning hujjatlari va yurma qoldig'i; frontend kurs qo'llamaydi va qoldiqni qayta hisoblamaydi. */
export function hisobKitobHujjatlariniMoslash(raw: unknown, currency: HisobotValyutasi): HisobKitobHujjatQatori[] {
  const data = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  if (data.currency && data.currency !== currency) throw new Error("Hujjatlar valyutasi tanlangan valyutaga mos kelmadi.");
  const items = Array.isArray(raw) ? raw : data.items ?? data.documents;
  if (!Array.isArray(items)) throw new Error("Hujjatlar ro'yxatini o'qib bo'lmadi. Qayta urinib ko'ring.");
  return items.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error("Hisobotda hujjat ma'lumotlari noto'g'ri qaytdi.");
    const row = item as Record<string, unknown>;
    if (row.currency && row.currency !== currency) throw new Error("Hujjat valyutasi tanlangan valyutaga mos kelmadi.");
    return {
      id: `${row.documentId ?? row.refId ?? row.id ?? "hujjat"}:${index}`,
      refId: typeof row.refId === "string" || typeof row.refId === "number" ? String(row.refId) : "",
      hujjat: String(row.docNumber ?? row.documentNumber ?? row.number ?? "—"),
      turi: String(row.docType ?? row.type ?? row.documentType ?? ""),
      sana: String(row.date ?? row.createdAt ?? ""),
      debet: summa(row.debit),
      kredit: summa(row.credit),
      qoldiq: summa(row.runningBalance ?? row.balance ?? row.closingBalance),
    };
  });
}
