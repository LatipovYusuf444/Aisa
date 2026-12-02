// Mijozlar / kompaniyalar / yetkazib beruvchilar Excel eksporti ekrandagi filtr bilan (backend 02.12): fayl ekrandagi ro'yxat bilan bir xil.
// Filtr tanlanmagan bo'lsa parametr umuman yuborilmaydi — fayl avvalgidek (hamma qator). Parametrlar birga — VA.
// UI'siz — node:test bilan sinaladi.
import type { MijozTelegramFiltri } from "./telegramXabarnoma.ts";

// Ekrandagi Telegram filtri → telegram query qiymati ("hammasi" — yuborilmaydi; boshqa qiymat backendda 400).
export const TELEGRAM_EKSPORT_QIYMATLARI: Record<Exclude<MijozTelegramFiltri, "hammasi">, string> = {
  ulangan: "LINKED",
  ulanmagan: "NOT_LINKED",
  ochirgan: "STOPPED",
  bloklagan: "BLOCKED",
};

export type MijozEksportFiltri = {
  // Qidiruv maydoni (backend ekrandagi maydonlar bo'yicha qidiradi: ism, telefonlar, manzil, lavozim, ijtimoiy tarmoqlar, kompaniya).
  qidiruv?: string;
  // "Faqat qarzdorlar" ekranda haqiqatan qo'llangan (hisob-kitob yuklangan) — onlyDebtors=true.
  faqatQarzdorlar?: boolean;
  telegram?: MijozTelegramFiltri;
  // Qarz UZS / Qarz USD ustunlari (qatorlarni toraytirmaydi).
  qarzUstunlari?: boolean;
};

/** GET /partners/customers/export query: faqat tanlangan filtrlar. */
export function mijozEksportParametrlari(filtr: MijozEksportFiltri): Record<string, string | boolean> {
  const search = filtr.qidiruv?.trim();
  const telegram = filtr.telegram && filtr.telegram !== "hammasi" ? TELEGRAM_EKSPORT_QIYMATLARI[filtr.telegram] : undefined;
  return {
    ...(search ? { search } : {}),
    ...(filtr.faqatQarzdorlar ? { onlyDebtors: true } : {}),
    ...(telegram ? { telegram } : {}),
    ...(filtr.qarzUstunlari ? { withDebt: true } : {}),
  };
}

/** Kompaniyalar / yetkazib beruvchilar eksporti: ekrandagi qidiruv — search (bo'sh bo'lsa yuborilmaydi). */
export function qidiruvParametri(qidiruv?: string): Record<string, string> {
  const search = qidiruv?.trim();
  return search ? { search } : {};
}
