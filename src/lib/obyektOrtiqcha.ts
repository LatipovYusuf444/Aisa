// Kassadagi mijoz to'lovi va obyektlar (backend 30.11): to'lov qaysi obyekt qarzini yopadi va obyekt qarzidan oshgan pul qayerga
// ketadi (KEEP — shu obyekt avansi; MOVE — boshqa obyekt, yana qolsa `then`). Zanjir backendga ichma-ich (`then`) yuboriladi, UI esa
// uni tekis qadamlar ro'yxati sifatida quradi. UI'siz, faqat nisbiy ".ts" importlar — testlarda to'g'ridan-to'g'ri ishlaydi.
import {
  OBYEKTSIZ,
  OBYEKT_ZANJIRI_MAKS_MOVE,
  ortiqchaQadamlari,
  ortiqchaXatosi,
  type MijozObyekti,
  type ObyektAvansigaTushgan,
  type ObyektOrtiqchasi,
  type ObyektPuli,
  type ObyektQarzi,
  type ObyektValyutasi,
} from "../types/obyekt.ts";
import type { QarzTaqsimotQatori } from "../types/qarzTaqsimoti.ts";

/** Zanjirning bitta qadami (`then`siz). */
export type OrtiqchaQadam = { mode: "KEEP" } | { mode: "MOVE"; obyektId: string };

/**
 * To'lov tanlovidagi bitta obyekt: `id` — uuid yoki "NONE" ("Obyektsiz"), `nomi` — NONE da null (UI o'zi tarjima qiladi).
 * `qarz` — ochiq qarz valyutalar bo'yicha (son), `avans` — obyekt avansi (o'z valyutasida, faqat musbat bo'lsa).
 */
export type ObyektVarianti = {
  id: string;
  nomi: string | null;
  arxivda: boolean;
  qarz: Partial<Record<ObyektValyutasi, number>>;
  avans: ObyektPuli | null;
};

const son = (qiymat: unknown) => {
  const raqam = Number(qiymat);
  return Number.isFinite(raqam) ? raqam : 0;
};
const avansYokiNull = (avans: ObyektPuli | null | undefined): ObyektPuli | null => (avans && son(avans.amount) > 0 ? avans : null);

/** Tekis qadamlar (har biri `then`siz). */
export function zanjirQadamlari(zanjir: ObyektOrtiqchasi | null | undefined): OrtiqchaQadam[] {
  return ortiqchaQadamlari(zanjir).map((qadam) => (qadam.mode === "MOVE" ? { mode: "MOVE", obyektId: qadam.obyektId } : { mode: "KEEP" }));
}

/** Tekis qadamlardan ichma-ich zanjir (backend shakli); bo'sh ro'yxat — null. KEEP dan keyingi qadamlar tashlanadi. */
export function qadamlardanZanjir(qadamlar: readonly OrtiqchaQadam[]): ObyektOrtiqchasi | null {
  const keepIndeksi = qadamlar.findIndex((qadam) => qadam.mode === "KEEP");
  const kerakli = keepIndeksi >= 0 ? qadamlar.slice(0, keepIndeksi + 1) : qadamlar;
  let natija: ObyektOrtiqchasi | null = null;
  for (let i = kerakli.length - 1; i >= 0; i -= 1) {
    const qadam = kerakli[i];
    natija = qadam.mode === "KEEP" ? { mode: "KEEP" } : { mode: "MOVE", obyektId: qadam.obyektId, ...(natija ? { then: natija } : {}) };
  }
  return natija;
}

/** Zanjir oxiriga qadam qo'shish (oxirgi MOVE ning `then` i bo'ladi). */
export function zanjirgaQoshish(zanjir: ObyektOrtiqchasi | null | undefined, qadam: OrtiqchaQadam): ObyektOrtiqchasi {
  return qadamlardanZanjir([...zanjirQadamlari(zanjir), qadam]) as ObyektOrtiqchasi;
}

/** Oxirgi qadamni olib tashlash; bitta qadam qolgan bo'lsa — null. */
export function zanjirOxiriniOlibTashlash(zanjir: ObyektOrtiqchasi | null | undefined): ObyektOrtiqchasi | null {
  return qadamlardanZanjir(zanjirQadamlari(zanjir).slice(0, -1));
}

/** Pul hozir qaysi obyektda turibdi: to'lov obyekti yoki oxirgi MOVE nishoni. */
export function zanjirOxiri(manba: string, zanjir: ObyektOrtiqchasi | null | undefined): string {
  let joriy = manba;
  for (const qadam of zanjirQadamlari(zanjir)) if (qadam.mode === "MOVE") joriy = qadam.obyektId;
  return joriy;
}

/**
 * GET .../debts `byObyekt` (qarz, avans, arxiv) va GET .../obyekts ro'yxati birlashtiriladi: byObyekt ustun, ro'yxatdagi qolgan
 * obyektlar (masalan, qarzlar yuklanmagan bo'lsa) qo'shiladi, "Obyektsiz" doim oxirida (bo'lsa).
 */
export function obyektVariantlari(byObyekt: readonly ObyektQarzi[] | null | undefined, obyektlar: readonly MijozObyekti[] = []): ObyektVarianti[] {
  const natija: ObyektVarianti[] = [];
  let obyektsiz: ObyektVarianti | null = null;
  for (const qator of byObyekt ?? []) {
    const qarz: Partial<Record<ObyektValyutasi, number>> = {};
    for (const [valyuta, summa] of Object.entries(qator.debtTotals ?? {})) {
      if (valyuta === "UZS" || valyuta === "USD") qarz[valyuta] = son(summa);
    }
    const variant: ObyektVarianti = { id: qator.obyektId ?? OBYEKTSIZ, nomi: qator.obyektId ? qator.name ?? "" : null, arxivda: Boolean(qator.isArchived), qarz, avans: avansYokiNull(qator.advance) };
    if (qator.obyektId) natija.push(variant);
    else obyektsiz = variant;
  }
  const bor = new Set(natija.map((variant) => variant.id));
  for (const obyekt of obyektlar) {
    if (bor.has(obyekt.id)) continue;
    const qarz: Partial<Record<ObyektValyutasi, number>> = {};
    for (const pul of obyekt.debt ?? []) qarz[pul.currency] = (qarz[pul.currency] ?? 0) + son(pul.amount);
    natija.push({ id: obyekt.id, nomi: obyekt.name, arxivda: Boolean(obyekt.isArchived), qarz, avans: avansYokiNull(obyekt.advance) });
  }
  return obyektsiz ? [...natija, obyektsiz] : natija;
}

export const qarzBormi = (variant: Pick<ObyektVarianti, "qarz">) => Object.values(variant.qarz).some((summa) => son(summa) > 0);

/** Mijozda obyekt bormi: shundagina obyekt tanlovi ko'rsatiladi va `obyektId`/`excess` yuboriladi. */
export function obyektlarBormi(byObyekt: readonly ObyektQarzi[] | null | undefined, obyektlar: readonly MijozObyekti[] = []): boolean {
  return obyektlar.length > 0 || (byObyekt ?? []).some((qator) => Boolean(qator.obyektId));
}

/**
 * To'lov obyekti tanlovi: faol obyektlar doim; arxivdagi va "Obyektsiz" — qarzi bo'lsa (yoki hozir tanlangan bo'lsa, masalan qoralama
 * tahririda). Arxivdagi obyekt qarzini to'lash mumkin, unga yangi sotuv yozilmaydi.
 */
export function tolovObyektlari(variantlar: readonly ObyektVarianti[], joriy = ""): ObyektVarianti[] {
  return variantlar.filter((variant) => variant.id === joriy || ((variant.id === OBYEKTSIZ || variant.arxivda) ? qarzBormi(variant) : true));
}

/**
 * Pul qolgan joy uchun keyingi tanlovlar. KEEP: "Obyektsiz" da va arxivdagi obyektda bo'lmaydi, KEEP dan keyin hech narsa yo'q.
 * MOVE nishonlari: to'lov obyekti va zanjirda bo'lganlardan boshqa obyektlar (arxivdagi va "Obyektsiz" — faqat qarzi bo'lsa),
 * 4 ta MOVE dan keyin — yo'q.
 */
export function keyingiTanlovlar(p: { manba: string; zanjir: ObyektOrtiqchasi | null | undefined; variantlar: readonly ObyektVarianti[] }): {
  joriy: string;
  keepMumkin: boolean;
  moveNishonlari: ObyektVarianti[];
} {
  const qadamlar = zanjirQadamlari(p.zanjir);
  const joriy = zanjirOxiri(p.manba, p.zanjir);
  if (qadamlar.some((qadam) => qadam.mode === "KEEP")) return { joriy, keepMumkin: false, moveNishonlari: [] };
  const arxivda = p.variantlar.some((variant) => variant.id === joriy && variant.arxivda);
  const korilgan = new Set([p.manba, ...qadamlar.flatMap((qadam) => (qadam.mode === "MOVE" ? [qadam.obyektId] : []))]);
  const moveSoni = qadamlar.length;
  return {
    joriy,
    keepMumkin: joriy !== OBYEKTSIZ && !arxivda,
    moveNishonlari:
      moveSoni >= OBYEKT_ZANJIRI_MAKS_MOVE
        ? []
        : p.variantlar.filter((variant) => !korilgan.has(variant.id) && ((variant.id === OBYEKTSIZ || variant.arxivda) ? qarzBormi(variant) : true)),
  };
}

/**
 * Tanlovni zanjirga qo'shib, backend qoidalari bo'yicha tekshiradi (takrorlanish, 4 ta MOVE, NONE/arxivda KEEP).
 * To'g'ri bo'lsa `{ zanjir }`, aks holda `{ xato }` (ortiqchaXatosi kodi).
 */
export function ortiqchaTanlash(p: { manba: string; zanjir: ObyektOrtiqchasi | null | undefined; qadam: OrtiqchaQadam; variantlar: readonly ObyektVarianti[] }):
  | { zanjir: ObyektOrtiqchasi; xato?: undefined }
  | { xato: Exclude<ReturnType<typeof ortiqchaXatosi>, "">; zanjir?: undefined } {
  const zanjir = zanjirgaQoshish(p.zanjir, p.qadam);
  const arxivdagilar = new Set(p.variantlar.filter((variant) => variant.arxivda).map((variant) => variant.id));
  const xato = ortiqchaXatosi(zanjir, p.manba, arxivdagilar);
  return xato ? { xato } : { zanjir };
}

/** Zanjir matni: "Chilonzor → Yunusobod → avans". `nom` — obyekt nomi (NONE ham), `avans` — KEEP so'zi. */
export function ortiqchaMatni(zanjir: ObyektOrtiqchasi | null | undefined, nom: (obyektId: string) => string, avans: string, ajratgich = " → "): string {
  return zanjirQadamlari(zanjir)
    .map((qadam) => (qadam.mode === "KEEP" ? avans : nom(qadam.obyektId)))
    .join(ajratgich);
}

/** Qatorning obyekt kaliti: uuid, "NONE" (obyektsiz qarz) yoki "" (javobda obyekt ma'lumoti yo'q — masalan, hujjat tafsiloti). */
export const qatorObyektKaliti = (qator: Pick<QarzTaqsimotQatori, "obyektId">) =>
  qator.obyektId === undefined ? "" : qator.obyektId ?? OBYEKTSIZ;

/**
 * Yopilgan qarzlarni obyektlar bo'yicha guruhlash (kelish tartibida). Guruhlash kerak emas bo'lsa (bitta obyekt, avans yo'q yoki obyekt
 * ma'lumoti kelmagan) null — ro'yxat avvalgidek tekis ko'rsatiladi.
 */
export function obyektBoyichaGuruhlash<T extends Pick<QarzTaqsimotQatori, "obyektId">>(
  qatorlar: readonly T[],
  avanslar: readonly Pick<ObyektAvansigaTushgan, "obyektId">[] = [],
): { kalit: string; qatorlar: T[] }[] | null {
  if (!qatorlar.length || qatorlar.some((qator) => qatorObyektKaliti(qator) === "")) return null;
  const guruhlar: { kalit: string; qatorlar: T[] }[] = [];
  for (const qator of qatorlar) {
    const kalit = qatorObyektKaliti(qator);
    const guruh = guruhlar.find((item) => item.kalit === kalit);
    if (guruh) guruh.qatorlar.push(qator);
    else guruhlar.push({ kalit, qatorlar: [qator] });
  }
  return guruhlar.length > 1 || avanslar.length > 0 ? guruhlar : null;
}
