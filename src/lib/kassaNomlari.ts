// Kassa uchoti jadvali uchun: tushum/chiqim raqamlari (K1, K2, ...) va sotuv to'lovining tushunarli nomi (qaysi sotuv, qaysi mahsulotlar).
// UI'siz yozilgan — alohida sinash mumkin.
import { toshkentKuni } from "./hujjatSanasi.ts";

export type RaqamlanadiganQator = {
  id: string;
  kanal: string;
  yonalish: string;
  /** Amaliyot sanasi (ISO yoki YYYY-MM-DD). */
  sana: string;
  /** Yozuv kiritilgan vaqt (ISO); bo'lmasa sana vaqti ishlatiladi. */
  kiritilgan?: string;
};

const vaqtQiymati = (qiymat?: string | null) => {
  const vaqt = qiymat ? Date.parse(qiymat) : NaN;
  return Number.isFinite(vaqt) ? vaqt : 0;
};

/** Eskisi birinchi: avval Toshkent kuni, keyin kiritilgan vaqt, oxirida id (tartib har safar bir xil chiqishi uchun). */
export function kassaTartibi(a: RaqamlanadiganQator, b: RaqamlanadiganQator): number {
  const kunA = toshkentKuni(a.sana);
  const kunB = toshkentKuni(b.sana);
  if (kunA !== kunB) return kunA < kunB ? -1 : 1;
  return vaqtQiymati(a.kiritilgan ?? a.sana) - vaqtQiymati(b.kiritilgan ?? b.sana) || a.id.localeCompare(b.id);
}

/**
 * Har bir bo'limda (to'lov turi + tushum/chiqim) eng eski amaliyot K1, keyingisi K2 va hokazo. Raqam qidiruv yoki tanlangan bo'limga bog'liq emas:
 * ro'yxatning o'zi o'zgarmasa, har bir amaliyot doim bir xil raqam oladi (bekor qilingan va qoralamalar ham hisobga kiradi).
 */
export function kassaRaqamlari(qatorlar: readonly RaqamlanadiganQator[]): Map<string, string> {
  const bolimlar = new Map<string, RaqamlanadiganQator[]>();
  for (const qator of qatorlar) {
    const kalit = `${qator.kanal}:${qator.yonalish}`;
    const bolim = bolimlar.get(kalit);
    if (bolim) bolim.push(qator);
    else bolimlar.set(kalit, [qator]);
  }
  const raqamlar = new Map<string, string>();
  for (const bolim of bolimlar.values()) {
    [...bolim].sort(kassaTartibi).forEach((qator, indeks) => raqamlar.set(qator.id, `K${indeks + 1}`));
  }
  return raqamlar;
}

/** Sotuv qatori: mahsulot nomi `modification.product.name`da (variant nomi — zaxira). */
export type SotuvQatoriNomi = { modification?: { name?: string | null; product?: { name?: string | null } | null } | null };

/** Sotuvdagi mahsulot nomlari, kelish tartibida, takrorlarsiz (bir mahsulotning bir nechta varianti bitta bo'lib chiqadi). */
export function sotuvMahsulotNomlari(qatorlar: readonly SotuvQatoriNomi[] | null | undefined): string[] {
  const nomlar: string[] = [];
  for (const qator of qatorlar ?? []) {
    const nom = (qator.modification?.product?.name ?? qator.modification?.name ?? "").trim();
    if (nom && !nomlar.includes(nom)) nomlar.push(nom);
  }
  return nomlar;
}

/**
 * Jadval katagiga sig'adigan miqdorda nom: birinchi `chegara` ta ko'rsatiladi, qolgani `yana` sonida. `jami` — sotuvdagi hamma qatorlar
 * soni (backend `productCount`; `productNames` faqat birinchi 3 tasi): berilsa "+N" = jami − ko'rsatilgan.
 */
export function mahsulotlarQisqacha(nomlar: readonly string[], chegara = 3, jami?: number): { korinadi: string[]; yana: number } {
  const korinadi = nomlar.slice(0, chegara);
  return { korinadi, yana: Math.max((jami ?? nomlar.length) - korinadi.length, 0) };
}

/** Kassa qatoridagi sotuv: raqam, birinchi 3 tagacha qator nomi va hamma qatorlar soni. */
export type KassaSotuvi = { raqam: string; mahsulotlar: string[]; mahsulotSoni?: number; isOpeningDebt?: boolean };

/** Backend GET /finance/transactions qatoridagi `sale` (04.12). Sotuvga bog'lanmagan yoki o'chirilgan sotuvda null. */
export type FinanceSotuvi = { id?: string | null; docNumber?: string | null; isOpeningDebt?: boolean | null; productNames?: readonly unknown[] | null; productCount?: number | string | null };

/**
 * `sale` → jadval uchun sotuv ma'lumoti (har qator uchun GET /sales/:id endi kerak emas). productNames — tayyor matn ("Mahsulot (variant)"),
 * sotuv qatorlari tartibida; productCount — hamma qatorlar soni (boshlang'ich qarzda 0).
 */
export function kassaSotuviniOqish(sale: FinanceSotuvi | null | undefined): KassaSotuvi | undefined {
  if (!sale || typeof sale !== "object") return undefined;
  const mahsulotlar = (Array.isArray(sale.productNames) ? sale.productNames : [])
    .map((nom) => (typeof nom === "string" ? nom.trim() : ""))
    .filter(Boolean);
  const soni = Number(sale.productCount);
  return {
    raqam: typeof sale.docNumber === "string" ? sale.docNumber.trim() : "",
    mahsulotlar,
    mahsulotSoni: Number.isFinite(soni) && soni >= 0 ? soni : mahsulotlar.length,
    isOpeningDebt: sale.isOpeningDebt === true,
  };
}

/** Sotuv hujjat raqami: backend `number`, `documentNumber` yoki `docNumber`dan birini qaytaradi (SOT-000014). */
export function sotuvHujjatRaqami(sotuv: { number?: string | null; documentNumber?: string | null; docNumber?: string | null } | null | undefined): string {
  return [sotuv?.documentNumber, sotuv?.docNumber, sotuv?.number].find((qiymat) => typeof qiymat === "string" && qiymat.trim())?.trim() ?? "";
}
