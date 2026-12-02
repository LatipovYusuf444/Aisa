// Serverdan kelgan faylni (Excel eksport, shablon) brauzerda yuklab olish. UI'siz — node:test bilan sinaladi (blobniSaqlash bundan mustasno).

/** Content-Disposition sarlavhasidan fayl nomi (filename* UTF-8 ustun); bo'lmasa bo'sh qator. */
export function dispositionFaylNomi(disposition: string): string {
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const oddiy = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  const qiymat = utf8 ?? oddiy;
  if (!qiymat) return "";
  try {
    return decodeURIComponent(qiymat).split(/[\\/]/).pop()?.trim() ?? "";
  } catch {
    return qiymat.split(/[\\/]/).pop()?.trim() ?? "";
  }
}

/** Bugungi kun (qurilma vaqtida) — YYYY-MM-DD; server fayl nomi kelmasa zaxira nom uchun. */
export function bugunFaylSanasi(sana = new Date()): string {
  return `${sana.getFullYear()}-${String(sana.getMonth() + 1).padStart(2, "0")}-${String(sana.getDate()).padStart(2, "0")}`;
}

/** Blob'ni fayl sifatida saqlaydi (<a download>). Android ilovasi blob manzilni ushlab o'zi saqlaydi (native/fayllar). */
export function blobniSaqlash(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const havola = document.createElement("a");
  havola.href = url;
  havola.download = nom;
  document.body.appendChild(havola);
  havola.click();
  havola.remove();
  // Android ilovasi blob manzilni keyinroq o'qiydi — darrov bekor qilinmaydi.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
