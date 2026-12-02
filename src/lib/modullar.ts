// Mahsulot modullari (tarif): Kassa (POS), Ombor (WMS), ERP, CRM.
// GET /auth/me → workspace.modules — do'konda yoqilgan modullar (doim POS, WMS, ERP, CRM tartibida). Platforma xodimida (workspace: null)
// yoki eski javobda (modules yo'q) cheklov yo'q — menyu avvalgidek chiziladi. Yoqilmagan modulning har qanday yo'li backendda
// 403 errors.tenant.module_disabled qaytaradi ({ module: "WMS" }). Yo'llar nomi o'zgarmagan (/pos, /wms prefikslari yo'q).
// UI'siz va tashqi importlarsiz yozilgan — node:test bilan sinaladi.

export const MODULLAR = ["POS", "WMS", "ERP", "CRM"] as const;
export type Modul = (typeof MODULLAR)[number];

export const MODUL_OCHIQ_KODI = "errors.tenant.module_disabled";
// axios interceptor shu hodisani chiqaradi; profil store'i modulni darrov yashiradi va /auth/me ni qayta o'qiydi.
export const MODUL_OCHIQ_HODISASI = "aisa-module-disabled";

type ModulliProfil = { workspace?: { modules?: unknown } | null } | null | undefined;

export function modulmi(qiymat: unknown): qiymat is Modul {
  return typeof qiymat === "string" && (MODULLAR as readonly string[]).includes(qiymat.toUpperCase());
}

/** Yoqilgan modullar; `null` — cheklov yo'q (platforma xodimi, profil hali yo'q yoki backend modules qaytarmagan). */
export function yoqilganModullar(profil: ModulliProfil): Set<Modul> | null {
  const modullar = profil?.workspace?.modules;
  if (!Array.isArray(modullar)) return null;
  return new Set(modullar.filter(modulmi).map((modul) => modul.toUpperCase() as Modul));
}

export function modulYoqilganmi(profil: ModulliProfil, modul: Modul | null | undefined): boolean {
  if (!modul) return true;
  const yoqilgan = yoqilganModullar(profil);
  return !yoqilgan || yoqilgan.has(modul);
}

function prefiksMos(pathname: string, yol: string) {
  return pathname === yol || pathname.startsWith(`${yol}/`);
}

// Ekran → modul (backend ro'yxati bo'yicha). Bu yerda yo'q sahifalar umumiy: mahsulotlar, ombor qoldig'i va omborlar, mijozlar
// (karta, faoliyatlar, Bugungi ishlar), kassa va smena, qarzlar, zavod bonuslari, barcha hisobotlar, xodimlar, sozlamalar.
const YOL_MODULLARI: Array<[yol: string, modul: Modul]> = [
  // Kassa: sotuv, buyurtmalar, qaytarishlar. Bosh sahifa — sotuv oynasi; "Amalga oshirilganlar" — ombordan chiqarilgan sotuvlar.
  ["/savdo", "POS"],
  ["/ombor/amalga-oshirilganlar", "POS"],
  // Ombor: kirim, ko'chirish, hisobdan chiqarish, inventarizatsiya, yetkazib beruvchiga qaytarish.
  ["/ombor/inventarizatsiya", "WMS"],
  ["/ombor/kirimlar", "WMS"],
  ["/ombor/chiqimlar", "WMS"],
  ["/ombor/yetkazib-beruvchiga-qaytarish", "WMS"],
  ["/ombor/kochirishlar", "WMS"],
  // ERP: ishlab chiqarish.
  ["/ishlab-chiqarish", "ERP"],
  // CRM: savdo agenti (lidlar, CRM chat) va barcha SFA yo'llari.
  ["/savdo-agenti", "CRM"],
  ["/sfa", "CRM"],
];

/** Sahifa qaysi modulga tegishli; `null` — umumiy sahifa (modul o'chsa ham ishlaydi). `?tab=` kabi so'rov qismi hisobga olinmaydi. */
export function yolModuli(yol: string): Modul | null {
  const pathname = (yol.split(/[?#]/)[0] || "/").replace(/(.)\/+$/, "$1");
  if (pathname === "/") return "POS";
  // Savdo agentining "Hisob" sahifasi (parol) faqat /auth ni ishlatadi — CRM o'chiq bo'lsa ham ochiladi.
  if (pathname === "/sfa/hisob") return null;
  return YOL_MODULLARI.find(([prefiks]) => prefiksMos(pathname, prefiks))?.[1] ?? null;
}

type ModulQatori<K extends string> = { module: K; enabled: boolean; validUntil: string | null };

/**
 * Platforma xodimi (PUT /platform/workspaces/:id/modules): faqat o'zgargan modullar yuboriladi — ro'yxatda yo'qlariga backend tegmaydi;
 * sana o'zgarmagan bo'lsa validUntil yuborilmaydi (avvalgisi qoladi), o'chirilgan sana — null.
 */
export function ozgarganModullar<K extends string>(asl: ModulQatori<K>[], joriy: ModulQatori<K>[]) {
  return joriy.flatMap((modul) => {
    const oldingi = asl.find((item) => item.module === modul.module);
    const sanaOzgardi = (oldingi?.validUntil ?? null) !== modul.validUntil;
    if (oldingi && oldingi.enabled === modul.enabled && !sanaOzgardi) return [];
    return [{ module: modul.module, enabled: modul.enabled, ...(sanaOzgardi ? { validUntil: modul.validUntil } : {}) }];
  });
}

/** 403 errors.tenant.module_disabled javobi bo'lsa — `{ modul }` (modul noma'lum bo'lsa null); boshqa javoblarda `null`. */
export function modulOchiqXatosi(status: number | undefined, tana: unknown): { modul: Modul | null } | null {
  if (status !== 403 || !tana || typeof tana !== "object") return null;
  const obyekt = tana as Record<string, unknown>;
  const ichki = obyekt.error && typeof obyekt.error === "object" ? (obyekt.error as Record<string, unknown>) : {};
  const kod = obyekt.code ?? ichki.code;
  if (typeof kod !== "string" || !kod.includes("module_disabled")) return null;
  const modul = obyekt.module ?? ichki.module;
  return { modul: modulmi(modul) ? (modul.toUpperCase() as Modul) : null };
}
