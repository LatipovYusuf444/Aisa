// Savdo uchun qo'lda kurs (backend 2026-12-04, 2a2d7aa5 / 599d1746): POST /sales va PATCH /sales/:id da ixtiyoriy `exchangeRate`
// (1 $ necha so'm, 2 xonagacha, 1 000 – 1 000 000). Faqat ADMIN/DIRECTOR (boshqasiga 403 errors.sales.rate_not_allowed); savdoda dollar
// bo'lmasa 400 errors.sales.rate_needs_dollars. Berilsa tasdiqlashda kunlik kurs o'rniga shu olinadi, keyingi to'lov/bekor/qaytarish ham.
// PATCH da null — qo'lda kursni olib tashlash. ✏️ bosilmagan bo'lsa maydon umuman yuborilmaydi. Javobda exchangeRate ("12850" | null)
// va exchangeRateManual. Qo'lda kurs bugungi kursdan 5% dan ko'p farq qilsa javob warnings ida { code: "rate_deviation", deviationPct }.
// `@/` importlarisiz — testlarda to'g'ridan-to'g'ri ishlaydi.

export const QOL_KURS_MIN = 1000;
export const QOL_KURS_MAX = 1_000_000;
/** Backend shu foizdan KO'P farqda ogohlantiradi (aniq 5% — yo'q). */
export const KURS_FARQI_CHEGARASI = 5;

type ManbaSotuv = { exchangeRate?: string | number | null; exchangeRateManual?: boolean | null };

/** Saqlangan savdoning qo'lda kursi (exchangeRateManual = true bo'lsa), aks holda null. */
export function qolKursniOqish(sotuv: ManbaSotuv | null | undefined): number | null {
  if (!sotuv?.exchangeRateManual) return null;
  const kurs = Number(sotuv.exchangeRate);
  return Number.isFinite(kurs) && kurs > 0 ? kurs : null;
}

export type QolKursXatosi = "bosh" | "kam" | "kop" | "kasr";

/** Maydondagi matn ("12 850", "12850,5") → kurs yoki xato turi (backend chegaralari bilan bir xil). */
export function qolKursniTekshirish(matn: string): { kurs: number } | { xato: QolKursXatosi } {
  // \s NBSP (U+00A0) ni ham qamraydi: "12 850" nusxalab qo'yilsa ham o'qiladi.
  const toza = matn.replace(/\s/g, "").replace(",", ".");
  if (!toza) return { xato: "bosh" };
  const kurs = Number(toza);
  if (!Number.isFinite(kurs) || kurs <= 0) return { xato: "bosh" };
  if (!/^\d+(\.\d{1,2})?$/.test(toza)) return { xato: "kasr" };
  if (kurs < QOL_KURS_MIN) return { xato: "kam" };
  if (kurs > QOL_KURS_MAX) return { xato: "kop" };
  return { kurs };
}

/**
 * So'rovga qo'shiladigan maydon:
 *  - ruxsat yo'q (kassir, omborchi) — hech qachon yuborilmaydi;
 *  - savdoda dollar bor va kurs asl (saqlangan) qo'lda kursdan farq qiladi — `exchangeRate: kurs`;
 *  - qo'lda kurs olib tashlandi yoki savdo so'mga o'tdi, asl qoralamada esa qo'lda kurs bor edi — `exchangeRate: null`;
 *  - qolgan hollarda (o'zgarmagan, ✏️ bosilmagan) — maydon yo'q.
 */
export function qolKursMaydoni(p: { ruxsat: boolean; dollarBor: boolean; qolKurs: number | null; aslQolKurs: number | null }): { exchangeRate?: number | null } {
  if (!p.ruxsat) return {};
  const joriy = p.dollarBor ? p.qolKurs : null;
  if (joriy != null && joriy > 0) return joriy === p.aslQolKurs ? {} : { exchangeRate: joriy };
  return p.aslQolKurs != null ? { exchangeRate: null } : {};
}

/** Qo'lda kursning kunlik kursdan farqi, % (ishorali, 2 xona); kunlik kurs yo'q bo'lsa null. */
export function kursFarqiFoizi(qolKurs: number | null | undefined, kunlik: number | null | undefined): number | null {
  if (!(qolKurs && qolKurs > 0) || !(kunlik && kunlik > 0)) return null;
  return Math.round(((qolKurs - kunlik) / kunlik) * 10000) / 100;
}

/** Backend qoidasi: |farq| > 5% bo'lsa ogohlantirish. */
export function kursFarqiKattami(foiz: number | null): foiz is number {
  return foiz != null && Math.abs(foiz) > KURS_FARQI_CHEGARASI;
}

type Yozuv = Record<string, unknown>;
const yozuv = (qiymat: unknown): Yozuv => (qiymat && typeof qiymat === "object" && !Array.isArray(qiymat) ? (qiymat as Yozuv) : {});

/**
 * Javobdagi rate_deviation foizlari: POST /sales, PATCH /sales/:id, POST /sales/:id/confirm (warnings — konvert ichida yoki tashqarisida).
 * Confirm warnings ida minusga tushgan qatorlar ham bor (code: NEGATIVE_STOCK yoki code'siz) — faqat rate_deviation olinadi.
 */
export function kursFarqiOgohlantirishlari(raw: unknown, url: string, method?: string): number[] {
  const usul = (method ?? "").toLowerCase();
  const yol = url.split("?")[0].replace(/\/+$/, "");
  const mos = (usul === "post" && /\/sales$/.test(yol))
    || (usul === "patch" && /\/sales\/[^/]+$/.test(yol))
    || (usul === "post" && /\/sales\/[^/]+\/confirm$/.test(yol));
  if (!mos) return [];
  const tashqi = yozuv(raw);
  const ichki = yozuv(tashqi.data);
  const royxat = [...(Array.isArray(tashqi.warnings) ? tashqi.warnings : []), ...(Array.isArray(ichki.warnings) ? ichki.warnings : [])];
  const natija: number[] = [];
  for (const element of royxat) {
    const w = yozuv(element);
    const foiz = Number(w.deviationPct);
    if (w.code === "rate_deviation" && Number.isFinite(foiz) && !natija.includes(foiz)) natija.push(foiz);
  }
  return natija;
}

/** "Kurs bugungidan 5,83% yuqori" / "Курс выше сегодняшнего на 5,83%". */
export function kursFarqiMatni(foiz: number, til = "uz"): string {
  const qiymat = Math.abs(foiz).toLocaleString(til === "ru" ? "ru-RU" : "uz-UZ", { maximumFractionDigits: 2 });
  if (til === "ru") return foiz >= 0 ? `Курс продажи выше сегодняшнего на ${qiymat}%` : `Курс продажи ниже сегодняшнего на ${qiymat}%`;
  if (til === "en") return foiz >= 0 ? `The sale rate is ${qiymat}% above today's rate` : `The sale rate is ${qiymat}% below today's rate`;
  return foiz >= 0 ? `Savdo kursi bugungidan ${qiymat}% yuqori` : `Savdo kursi bugungidan ${qiymat}% past`;
}
