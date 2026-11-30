// Mijoz kartasidagi obyektlar (qurilish joylari): ro'yxat, forma, rol ruxsatlari va qarzlar tabidagi obyekt bo'yicha filtr.
// UI'siz, nisbiy ".ts" importlar — node testlari to'g'ridan-to'g'ri yuklaydi. Obyekti yo'q mijoz uchun hech narsa o'zgarmasligi shu yerda
// hal qilinadi: `obyektliQarzlarmi` false bo'lsa qarzlar tabi avvalgidek chiziladi.
import { rolniNormallashtirish } from "./roles.ts";
import { OBYEKTSIZ, avansBormi, type MijozObyekti, type ObyektMalumoti, type ObyektPuli, type ObyektQarzi } from "../types/obyekt.ts";
import type { MijozQarzQatori, MijozQarzlari } from "../types/qarzTaqsimoti.ts";

type RolEgasi = { role?: string | null; roleName?: string | null } | null | undefined;

const rol = (user: RolEgasi) => rolniNormallashtirish(user?.role) || rolniNormallashtirish(user?.roleName);

/** Obyekt qo'shish va tahrirlash: KASSIR, ADMIN, DIREKTOR (OMBORCHI faqat ko'radi). Profil yuklanmagan bo'lsa — yo'q. */
export function obyektQoshaOladimi(user: RolEgasi) {
  const joriy = rol(user);
  return joriy === "KASSIR" || joriy === "ADMIN" || joriy === "DIREKTOR";
}

/** Arxivga olish, qaytarish va o'chirish: faqat ADMIN va DIREKTOR (backend boshqalarga 403). */
export function obyektniBoshqaraOladimi(user: RolEgasi) {
  const joriy = rol(user);
  return joriy === "ADMIN" || joriy === "DIREKTOR";
}

/** Obyekt qo'shildi/o'zgardi/arxivlandi/o'chirildi (window CustomEvent, detail.customerId): boshqa oynalardagi tanlovlar qayta yuklashi uchun. */
export const OBYEKTLAR_YANGILANDI_HODISASI = "mijoz-obyektlari:yangilandi";

export const OBYEKT_NOMI_UZUNLIGI = 120;
export const OBYEKT_MATNI_UZUNLIGI = 300;

export type ObyektFormaQiymati = { name: string; address: string; note: string };
export type ObyektFormaXatosi = "name" | "nameLong" | "address" | "note";

/** Forma tekshiruvi (backend DTO qoidalari): nom trim qilinadi va majburiy (≤120), manzil va izoh ≤300 (trim qilinmaydi). */
export function obyektFormasi(forma: ObyektFormaQiymati): { payload: ObyektMalumoti; error?: never } | { error: ObyektFormaXatosi; payload?: never } {
  const name = forma.name.trim();
  if (!name) return { error: "name" };
  if (name.length > OBYEKT_NOMI_UZUNLIGI) return { error: "nameLong" };
  if (forma.address.length > OBYEKT_MATNI_UZUNLIGI) return { error: "address" };
  if (forma.note.length > OBYEKT_MATNI_UZUNLIGI) return { error: "note" };
  return { payload: { name, ...(forma.address ? { address: forma.address } : {}), ...(forma.note ? { note: forma.note } : {}) } };
}

/** PATCH tanasi: faqat o'zgargan maydonlar (null hech qachon — backend 400; bo'sh manzil/izoh "" bilan tozalanadi). O'zgarish yo'q — null. */
export function obyektPatchi(eski: Pick<MijozObyekti, "name" | "address" | "note">, yangi: ObyektMalumoti): Partial<ObyektMalumoti> | null {
  const patch: Partial<ObyektMalumoti> = {};
  if (yangi.name !== eski.name) patch.name = yangi.name;
  const address = yangi.address ?? "";
  const note = yangi.note ?? "";
  if (address !== (eski.address ?? "")) patch.address = address;
  if (note !== (eski.note ?? "")) patch.note = note;
  return Object.keys(patch).length ? patch : null;
}

/** Faol obyektlar oldin, arxivdagilar keyin; har guruh ichida nom bo'yicha (backend tartibi saqlanadi). */
export function obyektlarTartibi(obyektlar: readonly MijozObyekti[]): MijozObyekti[] {
  return [...obyektlar.filter((item) => !item.isArchived), ...obyektlar.filter((item) => item.isArchived)];
}

/** Ko'rsatiladigan qarz summalari (musbatlari) valyutalar bo'yicha: obyekt ro'yxatidagi `debt[]` yoki qarzlar tabidagi `debtTotals`. */
export function musbatSummalar(summalar: readonly ObyektPuli[] | Partial<Record<string, string | number | null>> | null | undefined): Array<{ currency: string; amount: number }> {
  if (!summalar) return [];
  const juftlar: Array<[string, unknown]> = Array.isArray(summalar)
    ? (summalar as readonly ObyektPuli[]).map((item) => [String(item?.currency ?? ""), item?.amount])
    : Object.entries(summalar as Record<string, unknown>);
  return juftlar
    .map(([currency, amount]) => ({ currency, amount: Number(amount) }))
    .filter((item) => item.currency && Number.isFinite(item.amount) && item.amount > 0);
}

/** Mijoz obyektlar bilan ishlaydimi: byObyekt da haqiqiy obyekt qatori bor (faqat "Obyektsiz" qatori bo'lsa — yo'q). */
export function obyektliQarzlarmi(byObyekt: readonly ObyektQarzi[] | null | undefined) {
  return (byObyekt ?? []).some((item) => item.obyektId !== null && item.obyektId !== undefined);
}

/**
 * Qarzlar tabidagi obyekt kartalari: faol obyektlar doim; arxivdagisi — qarzi yoki avansi bo'lsa; "Obyektsiz" — qarzi bo'lsa.
 * Obyekti yo'q mijozda bo'sh.
 */
export function korinadiganObyektQarzlari(byObyekt: readonly ObyektQarzi[] | null | undefined): ObyektQarzi[] {
  if (!obyektliQarzlarmi(byObyekt)) return [];
  return (byObyekt ?? []).filter((item) => {
    const qarzBor = musbatSummalar(item.debtTotals).length > 0;
    if (item.obyektId === null || item.obyektId === undefined) return qarzBor;
    return !item.isArchived || qarzBor || avansBormi(item.advance);
  });
}

/** Qarzlar tabidagi filtr: "ALL" — hammasi, "NONE" — obyektsiz qarzlar, aks holda obyekt id. */
export type ObyektFiltri = "ALL" | typeof OBYEKTSIZ | string;

export const obyektFiltriKaliti = (obyektId: string | null | undefined): ObyektFiltri => obyektId ?? OBYEKTSIZ;

/** Qarz qatorlarini obyekt bo'yicha mijoz tomonida filtrlash (bitta so'rov; `byObyekt` doim butun mijoz bo'yicha keladi). */
export function qarzlarniObyektBoyicha<T extends Pick<MijozQarzQatori, "obyektId">>(qatorlar: readonly T[], filtr: ObyektFiltri): T[] {
  if (filtr === "ALL") return [...qatorlar];
  if (filtr === OBYEKTSIZ) return qatorlar.filter((item) => !item.obyektId);
  return qatorlar.filter((item) => item.obyektId === filtr);
}

/** Filtrga mos jami qarz: hammasi — `debtTotals`, obyekt (yoki "Obyektsiz") — shu obyektning `byObyekt` qatoridagi jami. */
export function filtrJamiQarzi(malumot: Pick<MijozQarzlari, "debtTotals" | "byObyekt"> | null | undefined, filtr: ObyektFiltri) {
  if (filtr === "ALL") return musbatSummalar(malumot?.debtTotals);
  const qator = (malumot?.byObyekt ?? []).find((item) => obyektFiltriKaliti(item.obyektId) === filtr);
  return musbatSummalar(qator?.debtTotals);
}

/** Tanlangan filtr hali ham mavjudmi (obyekt o'chirilgan/arxivlanib yo'qolgan bo'lsa — "ALL" ga qaytiladi). */
export function obyektFiltriMavjudmi(qatorlar: readonly ObyektQarzi[], filtr: ObyektFiltri) {
  return filtr === "ALL" || qatorlar.some((item) => obyektFiltriKaliti(item.obyektId) === filtr);
}
