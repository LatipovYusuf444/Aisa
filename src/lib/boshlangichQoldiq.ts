// Inventarizatsiya: "Boshlang'ich qoldiq" belgisi (backend 02.12, isOpening). Yangi mijozning qoldig'i shu belgili hujjat orqali kiritiladi
// (odatda Excel'dan yuklash bilan). Tasdiqlanganda har bir ortiqcha ombor kirimi sifatida "boshlang'ich qoldiq" turida yoziladi;
// kamomadli qator bo'lsa tasdiq rad etiladi (400 errors.inventory.opening_stock_take_shortage). Hujjat bir marta tasdiqlangach belgi
// o'zgarmaydi (400 errors.inventory.stock_take_opening_locked). Revise (POST .../revise) tanasida isOpening yuborilmaydi.
// UI'siz va tashqi importlarsiz — node:test bilan sinaladi.

export const OPENING_KAMOMAD_KODI = "errors.inventory.opening_stock_take_shortage";
export const OPENING_QULF_KODI = "errors.inventory.stock_take_opening_locked";

/** Hujjat "Boshlang'ich qoldiq" belgilimi (maydon kelmasa — yo'q). */
export function boshlangichQoldiqmi(hujjat: { isOpening?: unknown } | null | undefined): boolean {
  return hujjat?.isOpening === true;
}

/**
 * So'rov tanasiga qo'shiladigan qism. Yaratishda (POST) faqat belgi qo'yilgan bo'lsa yuboriladi (berilmasa backend false deb oladi);
 * qoralamani saqlashda (PATCH) faqat qiymat o'zgargan bo'lsa — keraksiz yuborish eski backendni ham, qulflangan hujjatni ham bezovta qilmaydi.
 * null hech qachon yuborilmaydi (backend 400).
 */
export function isOpeningMaydoni(yangi: boolean, eski?: { isOpening?: unknown } | null): { isOpening?: boolean } {
  if (eski === undefined) return yangi ? { isOpening: true } : {};
  return yangi !== boshlangichQoldiqmi(eski) ? { isOpening: yangi } : {};
}
