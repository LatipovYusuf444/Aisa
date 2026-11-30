// Profil/xodim rasmlarini tanlash va yuklashga tayyorlash yordamchilari.

export const RASM_TURLARI = ["image/jpeg", "image/png", "image/webp"];
export const RASM_MAX_HAJM = 5 * 1024 * 1024;

// Fayl yaroqsiz bo'lsa i18n kaliti qaytariladi, yaroqli bo'lsa null.
export function rasmniTekshirish(file: File): "avatar.errors.type" | "avatar.errors.size" | null {
  if (!RASM_TURLARI.includes(file.type)) return "avatar.errors.type";
  if (file.size > RASM_MAX_HAJM) return "avatar.errors.size";
  return null;
}

function rasmniOchish(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi"));
    element.src = url;
  });
}

export async function savdoNuqtasiRasminiTayyorlash(file: File) {
  if (!RASM_TURLARI.includes(file.type) || !file.size) throw new Error("JPEG, PNG yoki WebP rasm tanlang.");
  const url = URL.createObjectURL(file);
  try {
    const image = await rasmniOchish(url);
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Rasmni qayta ishlab bo'lmadi.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!jpeg?.size || jpeg.size > RASM_MAX_HAJM) throw new Error("Tayyor rasm 5 MB dan oshmasligi kerak.");
    return new File([jpeg], `${file.name.replace(/\.[^.]+$/, "") || "savdo-nuqtasi"}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Rasmni markazdan kvadrat qilib qirqadi va kichraytiradi (yuklash tez va yengil bo'lishi uchun).
export async function rasmniTayyorlash(file: File, olcham = 320): Promise<{ blob: Blob; dataUrl: string }> {
  const manba = URL.createObjectURL(file);
  try {
    const rasm = await rasmniOchish(manba);
    const tomon = Math.min(rasm.naturalWidth, rasm.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = olcham;
    canvas.height = olcham;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Rasmni qayta ishlab bo'lmadi");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, olcham, olcham);
    context.drawImage(
      rasm,
      (rasm.naturalWidth - tomon) / 2,
      (rasm.naturalHeight - tomon) / 2,
      tomon,
      tomon,
      0,
      0,
      olcham,
      olcham
    );
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((natija) => (natija ? resolve(natija) : reject(new Error("Rasmni qayta ishlab bo'lmadi"))), "image/jpeg", 0.86)
    );
    return { blob, dataUrl: canvas.toDataURL("image/jpeg", 0.86) };
  } finally {
    URL.revokeObjectURL(manba);
  }
}
