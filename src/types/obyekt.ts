// Mijoz obyekti (qurilish joyi) va obyekt avansi — backend 30.11: docs/frontend/changes/2026-11-30-customer-obyekt.md va
// 2026-11-30-obyekt-advance.md. Qarz obyektlar bo'yicha alohida yuritiladi; mijoz, uning hisobi va kredit limiti bitta.
// Obyekt avansi — shu obyektga ajratilgan pul: faqat shu obyektning qarzlarini yopadi. Mijozning umumiy hisobi alohida.
// UI'siz: lib/ va testlar to'g'ridan-to'g'ri import qiladi.

export type ObyektValyutasi = "UZS" | "USD";

/** To'lov/qarz filtri uchun: obyektga tegishli bo'lmagan (eski) qarzlar. Ro'yxatda "Obyektsiz" deb ko'rsatiladi. */
export const OBYEKTSIZ = "NONE";

/** Obyekt id (uuid) yoki "NONE" (obyektsiz qarzlar). */
export type ObyektTanlovi = string;

/** Pul miqdori o'z valyutasida (`amount` — backend Decimal satri, masalan "5000000.00"). Hech qachon o'zimiz o'girmaymiz. */
export type ObyektPuli = { amount: string; currency: ObyektValyutasi };

export type ObyektQisqa = { id: string; name: string };

/**
 * GET /partners/customers/:customerId/obyekts qatori (nomi bo'yicha tartiblangan). `debt` va `advance` faqat GET ro'yxatda keladi:
 * POST/PATCH/archive/restore/DELETE javobi xom qator — o'zgarishdan keyin ro'yxat qayta olinadi.
 */
export type MijozObyekti = {
  id: string;
  customerId: string;
  name: string;
  address?: string | null;
  note?: string | null;
  isArchived: boolean;
  archivedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** Ochiq qarz valyutalar bo'yicha; qarz yo'q bo'lsa []. */
  debt?: ObyektPuli[];
  /** Obyekt avansi (doim keladi; 0 bo'lsa { amount: "0.00", currency: "UZS" }). */
  advance?: ObyektPuli | null;
};

/** POST: `name` majburiy (1..120), address/note 300 gacha. PATCH: faqat o'zgargan maydonlar (null yuborilmaydi). */
export type ObyektMalumoti = { name: string; address?: string; note?: string };

/**
 * Mijoz to'lovi obyekt qarzidan oshganda ortiqcha pul: KEEP — shu obyekt avansi; MOVE — boshqa obyekt ("NONE" — obyektsiz eski
 * qarzlar) qarzlarini eng eskisidan yopadi, yana qolsa `then`. Zanjirda ko'pi bilan 4 MOVE, obyekt takrorlanmaydi va to'lov obyektiga
 * qaytmaydi; "NONE" va arxivdagi obyektda KEEP bo'lmaydi.
 */
export type ObyektOrtiqchasi =
  | { mode: "KEEP" }
  | { mode: "MOVE"; obyektId: ObyektTanlovi; then?: ObyektOrtiqchasi };

export const OBYEKT_ZANJIRI_MAKS_MOVE = 4;

/** allocation.toObyekt[] va GET /finance/cash-operations/:id `advances[]`: avansga tushgan pul (avans valyutasida). */
export type ObyektAvansigaTushgan = { obyektId: string; obyektName: string; amount: string; currency: ObyektValyutasi };

/** GET /partners/customers/:id/debts → byObyekt[] (obyektId null — "Obyektsiz"; obyekti yo'q mijozda []). */
export type ObyektQarzi = {
  obyektId: string | null;
  name: string | null;
  isArchived: boolean;
  debtTotals: Partial<Record<ObyektValyutasi, string | number>>;
  /** Obyektsiz qatorda null. */
  advance?: ObyektPuli | null;
};

/** GET /crm/customers/:id/card → stats.byObyekt[] (yig'indisi stats.byCurrency ga teng). */
export type ObyektStatistikasi = {
  obyektId: string | null;
  name: string | null;
  isArchived: boolean;
  byCurrency: Partial<Record<ObyektValyutasi, { salesTotal: string; currentDebt: string }>>;
  advance?: ObyektPuli | null;
};

/** 400 errors.obyekt.payment_exceeds_debt parametrlari (javob ildizida): `debt` — butun zanjir ko'pi bilan qabul qiladigan summa, to'lov valyutasida. */
export type ObyektQarzdanOshdi = { debt: number; currency: ObyektValyutasi; obyektId: string | null; obyektName: string };

/** Avans ko'rsatiladimi: summasi musbat bo'lsa. */
export function avansBormi(avans: ObyektPuli | null | undefined): avans is ObyektPuli {
  return Boolean(avans) && Number(avans?.amount) > 0;
}

/** Ortiqcha pul zanjiridagi MOVE qadamlar (tartib bilan) va oxirgi qadam. */
export function ortiqchaQadamlari(ortiqcha: ObyektOrtiqchasi | null | undefined): ObyektOrtiqchasi[] {
  const qadamlar: ObyektOrtiqchasi[] = [];
  let joriy = ortiqcha ?? undefined;
  while (joriy && qadamlar.length < 10) {
    qadamlar.push(joriy);
    joriy = joriy.mode === "MOVE" ? joriy.then : undefined;
  }
  return qadamlar;
}

/**
 * Zanjirni frontendda tekshirish (backend excess_invalid / advance_needs_obyekt qoidalari): `""` — to'g'ri, aks holda sabab kodi.
 * `tolovObyekti` — to'lov obyekti (uuid yoki "NONE"), `arxivdagilar` — arxivdagi obyekt id'lari.
 */
export function ortiqchaXatosi(
  ortiqcha: ObyektOrtiqchasi,
  tolovObyekti: ObyektTanlovi,
  arxivdagilar: ReadonlySet<string> = new Set(),
): "" | "incomplete" | "repeat" | "tooLong" | "keepNone" | "keepArchived" {
  const qadamlar = ortiqchaQadamlari(ortiqcha);
  const korilgan = new Set<string>([tolovObyekti]);
  let joriyObyekt = tolovObyekti;
  let moveSoni = 0;
  for (const qadam of qadamlar) {
    if (qadam.mode === "KEEP") {
      if (joriyObyekt === OBYEKTSIZ) return "keepNone";
      if (arxivdagilar.has(joriyObyekt)) return "keepArchived";
      return "";
    }
    moveSoni += 1;
    if (moveSoni > OBYEKT_ZANJIRI_MAKS_MOVE) return "tooLong";
    if (!qadam.obyektId || korilgan.has(qadam.obyektId)) return "repeat";
    korilgan.add(qadam.obyektId);
    joriyObyekt = qadam.obyektId;
  }
  // Oxirgi MOVE dan keyin `then` yo'q: backend pul qolsa rad etadi — preview aniqlaydi, shuning uchun bu yerda xato emas.
  return qadamlar.length ? "" : "incomplete";
}
