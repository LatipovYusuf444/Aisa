// Inventarizatsiya: qoldiqni Excel'dan yuklash (backend 02.12).
//   Shablon: GET /inventory/stock-takes/import/template?warehouseId=&withStock=true|false → .xlsx (Content-Disposition).
//   Yuklash: POST /inventory/stock-takes/:id/import?dryRun=&zeroMissing= (multipart, maydon `file`) → har doim 200 + hisobot.
// Qoralama (DRAFT) hujjatgagina yuklanadi; qoldiq faqat hujjat odatdagidek tasdiqlangach (POST .../confirm) o'zgaradi.
// UI'siz va tashqi importlarsiz yozilgan — node:test bilan sinaladi.

export const IMPORT_MAX_BAYT = 8 * 1024 * 1024;
export const IMPORT_MAX_QATOR = 20_000;

export const ZERO_MISSING_KODI = "errors.inventory.stock_take_import_zero_missing";
export const ZERO_UNRESOLVED_KODI = "errors.inventory.stock_take_import_zero_unresolved";
export const ZERO_REFUSED_KODI = "errors.inventory.stock_take_import_zero_refused";

export type ImportHolati = "matched" | "notFound" | "ambiguous" | "error";

export type ImportQatori = {
  row: number;
  status: ImportHolati;
  productId: string | null;
  modificationId: string | null;
  name: string | null;
  unit: string | null;
  // Matn ko'rinishidagi sonlar, asosiy birlikda; faqat matched qatorda.
  systemQty: string | null;
  actualQty: string | null;
  diff: string | null;
  // Fayl asosiy bo'lmagan birlikda bo'lsa (Karobka, 10); actualQty unga koeffitsient qo'llangan.
  entered: { unit: string; quantity: string } | null;
  message: string | null;
  code: string | null;
};

export type ImportOgohlantirishi = { code: string; message: string; count: number | null };

export type ImportHisoboti = {
  dryRun: boolean;
  total: number;
  matched: number;
  notFound: number;
  ambiguous: number;
  errors: number;
  summary: { surplus: number; shortage: number; unchanged: number };
  zeroed: number;
  imported: number;
  warnings: ImportOgohlantirishi[];
  rows: ImportQatori[];
};

type Obyekt = Record<string, unknown>;

function obyektmi(qiymat: unknown): qiymat is Obyekt {
  return Boolean(qiymat) && typeof qiymat === "object" && !Array.isArray(qiymat);
}

function son(qiymat: unknown): number {
  const raqam = Number(qiymat);
  return Number.isFinite(raqam) ? raqam : 0;
}

function matnYokiNull(qiymat: unknown): string | null {
  if (typeof qiymat === "string") return qiymat.trim() ? qiymat : null;
  if (typeof qiymat === "number" && Number.isFinite(qiymat)) return String(qiymat);
  return null;
}

const HOLATLAR: readonly ImportHolati[] = ["matched", "notFound", "ambiguous", "error"];

function holat(qiymat: unknown): ImportHolati {
  const matn = String(qiymat ?? "");
  if ((HOLATLAR as readonly string[]).includes(matn)) return matn as ImportHolati;
  const kichik = matn.toLowerCase().replace(/[_\s-]/g, "");
  if (kichik === "notfound") return "notFound";
  if (kichik === "matched") return "matched";
  if (kichik === "ambiguous") return "ambiguous";
  return "error";
}

function qator(raw: unknown): ImportQatori | null {
  if (!obyektmi(raw)) return null;
  const entered = obyektmi(raw.entered) && raw.entered.quantity != null
    ? { unit: String(raw.entered.unit ?? ""), quantity: String(raw.entered.quantity) }
    : null;
  return {
    row: son(raw.row),
    status: holat(raw.status),
    productId: matnYokiNull(raw.productId),
    modificationId: matnYokiNull(raw.modificationId),
    name: matnYokiNull(raw.name),
    unit: matnYokiNull(raw.unit),
    systemQty: matnYokiNull(raw.systemQty),
    actualQty: matnYokiNull(raw.actualQty),
    diff: matnYokiNull(raw.diff),
    entered,
    message: matnYokiNull(raw.message),
    code: matnYokiNull(raw.code),
  };
}

/** Javobni (yoki 400 zero_refused tanasini, { data } konvertini) hisobotga aylantiradi; hisobot bo'lmasa — null. */
export function importHisobotiniOqish(javob: unknown): ImportHisoboti | null {
  const ichki = obyektmi(javob) && obyektmi(javob.data) && ("rows" in javob.data || "total" in javob.data) ? javob.data : javob;
  if (!obyektmi(ichki) || !("total" in ichki || Array.isArray(ichki.rows))) return null;
  const rows = (Array.isArray(ichki.rows) ? ichki.rows : []).map(qator).filter((item): item is ImportQatori => item !== null);
  const summary = obyektmi(ichki.summary) ? ichki.summary : {};
  const warnings = (Array.isArray(ichki.warnings) ? ichki.warnings : []).flatMap((item): ImportOgohlantirishi[] =>
    obyektmi(item) && typeof item.code === "string"
      ? [{ code: item.code, message: typeof item.message === "string" ? item.message : "", count: item.count == null ? null : son(item.count) }]
      : []
  );
  const sanoq = (holati: ImportHolati) => rows.filter((item) => item.status === holati).length;
  return {
    dryRun: ichki.dryRun !== false,
    total: "total" in ichki ? son(ichki.total) : rows.length,
    matched: "matched" in ichki ? son(ichki.matched) : sanoq("matched"),
    notFound: "notFound" in ichki ? son(ichki.notFound) : sanoq("notFound"),
    ambiguous: "ambiguous" in ichki ? son(ichki.ambiguous) : sanoq("ambiguous"),
    errors: "errors" in ichki && typeof ichki.errors !== "object" ? son(ichki.errors) : sanoq("error"),
    summary: { surplus: son(summary.surplus), shortage: son(summary.shortage), unchanged: son(summary.unchanged) },
    zeroed: son(ichki.zeroed),
    imported: son(ichki.imported),
    warnings,
    rows: rows.sort((a, b) => a.row - b.row),
  };
}

/** Yozilmaydigan qatorlar (topilmagan, noaniq, xatoli) — fayl tartibida. */
export function muammoliQatorlar(hisobot: ImportHisoboti): ImportQatori[] {
  return hisobot.rows.filter((item) => item.status !== "matched");
}

/** zeroMissing bilan haqiqiy yuklash rad etiladigan holat (mahsuloti aniqlanmagan qatorlar soni) — dry-run ogohlantirishidan. */
export function aniqlanmaganQatorlarSoni(hisobot: ImportHisoboti): number {
  const ogohlantirish = hisobot.warnings.find((item) => item.code === ZERO_UNRESOLVED_KODI);
  if (ogohlantirish) return ogohlantirish.count ?? 0;
  return hisobot.rows.filter((item) => item.status !== "matched" && !item.modificationId).length;
}

/** Faylni yuborishdan oldin brauzerda tekshirish: faqat .xlsx va 8 MB gacha. Xato kaliti yoki null. */
export function importFayliXatosi(fayl: { name: string; size: number }): "onlyXlsx" | "tooLarge" | null {
  if (!fayl.name.toLocaleLowerCase().endsWith(".xlsx")) return "onlyXlsx";
  if (fayl.size > IMPORT_MAX_BAYT) return "tooLarge";
  return null;
}

// Fayl nomi umumiy yordamchida (Excel eksportlar ham ishlatadi).
export { dispositionFaylNomi } from "./faylSaqlash.ts";

/** Matnli sonni ko'rsatish uchun songa aylantiradi (null — "—"). */
export function sonQiymati(matn: string | null): number | null {
  if (matn == null) return null;
  const raqam = Number(matn);
  return Number.isFinite(raqam) ? raqam : null;
}
