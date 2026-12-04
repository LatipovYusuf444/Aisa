// "Yengil rejim" — zaif kompyuterlar uchun (04.12.2026: mijozning i5-2400 + Intel HD 2000 kompyuterida Performance yozuvida Rendering
// 41,6 s; sabab `backdrop-filter: blur` — GPU bloklangan Chrome uni protsessorda hisoblaydi va har scroll/harfda qayta xiralashtiradi).
// Yengil rejimda `html.yengil-rejim` klassi qo'yiladi va index.css barcha backdrop-filter'ni o'chiradi (animatsiyalarga tegilmaydi —
// aylanuvchi yuklanish belgilari ishlayversin). Qo'lda: localStorage "yepost:yengil-rejim" = "1" (yoqish) / "0" (o'chirish).
// `@/` importlarisiz — testlarda to'g'ridan-to'g'ri ishlaydi.

export const YENGIL_REJIM_KALITI = "yepost:yengil-rejim";
export const YENGIL_REJIM_KLASSI = "yengil-rejim";

export type QurilmaBelgilari = {
  /** navigator.hardwareConcurrency (mantiqiy yadrolar). */
  yadrolar?: number;
  /** navigator.deviceMemory (GB, faqat Chromium). */
  xotira?: number;
  /** WebGL renderer nomi; `null` — WebGL umuman yo'q (GPU tezlatish o'chiq). `undefined` — aniqlanmadi. */
  grafika?: string | null;
  /** localStorage dagi qo'lda tanlov. */
  saqlangan?: string | null;
};

// Dasturiy (protsessorda) chizish belgilari: Chrome GPU'ni bloklaganda shular chiqadi.
const DASTURIY_GRAFIKA = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i;

/** Yengil rejim kerakmi: qo'lda tanlov ustun; aks holda dasturiy grafika, ≤ 4 yadro yoki ≤ 4 GB xotira. */
export function yengilRejimKerakmi({ yadrolar, xotira, grafika, saqlangan }: QurilmaBelgilari): boolean {
  if (saqlangan === "1") return true;
  if (saqlangan === "0") return false;
  if (grafika === null) return true;
  if (typeof grafika === "string" && DASTURIY_GRAFIKA.test(grafika)) return true;
  if (typeof yadrolar === "number" && yadrolar > 0 && yadrolar <= 4) return true;
  if (typeof xotira === "number" && xotira > 0 && xotira <= 4) return true;
  return false;
}

function grafikaNomi(): string | null | undefined {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return null;
    const kengaytma = gl.getExtension("WEBGL_debug_renderer_info");
    const nom = String(gl.getParameter(kengaytma ? kengaytma.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
    // Kontekst darhol bo'shatiladi (brauzerda WebGL kontekstlari soni cheklangan; 3D sahifa o'zinikini oladi).
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return nom;
  } catch {
    return undefined;
  }
}

function saqlanganTanlov(): string | null {
  try {
    return window.localStorage.getItem(YENGIL_REJIM_KALITI);
  } catch {
    return null;
  }
}

/** Ilova boshida bir marta (main.tsx): kerak bo'lsa `<html>` ga `yengil-rejim` klassini qo'yadi. */
export function yengilRejimniOrnatish(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  const saqlangan = saqlanganTanlov();
  const nav = navigator as Navigator & { deviceMemory?: number };
  const asosiy: QurilmaBelgilari = { saqlangan, yadrolar: nav.hardwareConcurrency, xotira: nav.deviceMemory };
  let kerak = yengilRejimKerakmi(asosiy);
  // WebGL kontekst faqat qo'lda tanlov yo'q va yadro/xotira bo'yicha hal bo'lmaganda ochiladi.
  if (!kerak && saqlangan !== "0") kerak = yengilRejimKerakmi({ ...asosiy, grafika: grafikaNomi() });
  document.documentElement.classList.toggle(YENGIL_REJIM_KLASSI, kerak);
  return kerak;
}
