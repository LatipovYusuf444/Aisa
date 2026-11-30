// Sotuv va mijoz obyekti (qurilish joyi): sotuv formasi, POS, tasdiqlash va to'lov oynalari uchun umumiy qoidalar.
// Backend 30.11: obyekt faqat `customerId` bilan; mijozning faol obyekti bo'lsa tasdiqlashda majburiy (errors.obyekt.required);
// qoralamani obyektsiz saqlash mumkin. Obyekti yo'q mijoz uchun hech narsa yuborilmaydi va ko'rsatilmaydi.
// UI'siz: testlar to'g'ridan-to'g'ri import qiladi (nisbiy ".ts" importlar).

import type { MijozObyekti, ObyektQisqa } from "../types/obyekt.ts";

type ObyektliSotuv = { obyektId?: string | null; obyekt?: ObyektQisqa | null; customerId?: string | null; customer?: { id?: string } | null };

/** Sotuvning obyekt id'si ("" — obyektsiz). */
export function sotuvObyektId(sotuv: ObyektliSotuv | null | undefined): string {
  return sotuv?.obyektId || sotuv?.obyekt?.id || "";
}

/** Sotuvning obyekt nomi ("" — obyektsiz yoki nomi kelmagan). */
export function sotuvObyektNomi(sotuv: ObyektliSotuv | null | undefined): string {
  return sotuv?.obyekt?.name?.trim() || "";
}

/** Yaratish (POST) tanasiga: obyekt faqat mijoz va tanlangan obyekt bo'lsa; aks holda kalit umuman bo'lmaydi. */
export function obyektMaydoni(customerId: string | null | undefined, obyektId: string | null | undefined): { obyektId?: string } {
  return customerId && obyektId ? { obyektId } : {};
}

/**
 * Bitta faol obyekt bo'lsa — uning id'si (tasdiqlashda baribir majburiy, boshqa tanlov yo'q), aks holda "".
 * Yangi sotuv/POS'da avtomatik tanlash uchun.
 */
export function yagonaFaolObyekt(faolObyektlar: readonly Pick<MijozObyekti, "id">[]): string {
  return faolObyektlar.length === 1 ? faolObyektlar[0].id : "";
}

/** Tanlangan obyekt faol ro'yxatda bormi (arxivga olingan/o'chirilgan obyekt yangi sotuvga yozilmaydi). */
export function obyektFaolmi(obyektId: string, faolObyektlar: readonly Pick<MijozObyekti, "id">[]): boolean {
  return Boolean(obyektId) && faolObyektlar.some((item) => item.id === obyektId);
}

/**
 * Tasdiqlashdan oldin obyekt tanlash kerakmi: mijozli sotuv, mijozning faol obyekti bor va sotuvdagi obyekt yo'q yoki endi faol emas
 * (arxivga olingan). Ro'yxat hali yuklanmagan bo'lsa `false` — backend baribir errors.obyekt.required qaytaradi.
 */
export function tasdiqlashgaObyektKerak(sotuv: ObyektliSotuv, faolObyektlar: readonly Pick<MijozObyekti, "id">[]): boolean {
  const customerId = sotuv.customerId || sotuv.customer?.id;
  if (!customerId || faolObyektlar.length === 0) return false;
  return !obyektFaolmi(sotuvObyektId(sotuv), faolObyektlar);
}

const OBYEKT_PREFIKSI = "errors.obyekt.";

/** Server xato tanasidagi obyekt kodining oxirgi qismi ("required", "archived", "not_found"...); obyekt xatosi bo'lmasa "". */
export function obyektXatoKodi(tafsilot: unknown): string {
  const malumot = tafsilot && typeof tafsilot === "object" ? (tafsilot as Record<string, unknown>) : {};
  const ichki = malumot.error && typeof malumot.error === "object" ? (malumot.error as Record<string, unknown>) : {};
  const kod = [malumot.code, ichki.code].find((item): item is string => typeof item === "string" && item.startsWith(OBYEKT_PREFIKSI));
  return kod ? kod.slice(OBYEKT_PREFIKSI.length) : "";
}

/** Tanlovni qayta ko'rsatishni talab qiladigan kodlar: obyekt tanlanmagan, arxivga olingan yoki topilmadi. */
export function obyektQaytaTanlanadimi(kod: string): boolean {
  return kod === "required" || kod === "archived" || kod === "not_found";
}

/**
 * Qoralamaning mijozi/kompaniyasi almashtirilayotgan PATCH uchun obyekt kaliti. Backend `clientCompanyId` ni obyektli qoralamada
 * `obyektId` siz rad etadi (customer_required): mijoz o'zgarsa obyekt olib tashlanadi (`null` — boshqa mijozning obyekti bo'lolmaydi),
 * faqat kompaniya o'zgarsa saqlangan obyekt aniq qayta yuboriladi. Obyektsiz qoralamada yoki mijoz/kompaniya o'zgarmasa — `{}`.
 */
export function mijozPatchiObyekti(patch: { customerId?: unknown; clientCompanyId?: unknown }, aslObyektId: string): { obyektId?: string | null } {
  if (!aslObyektId) return {};
  if ("customerId" in patch) return { obyektId: null };
  if ("clientCompanyId" in patch) return { obyektId: aslObyektId };
  return {};
}
