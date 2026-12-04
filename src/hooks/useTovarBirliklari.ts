import { useEffect, useReducer, useRef } from "react";
import { mahsulotBirliklariApi, modifikatsiyalarApi } from "@/api/catalogApi";
import type { TovarBirligi } from "@/lib/kopBirlik";
import type { MahsulotModifikatsiyasi } from "@/types/catalog";

/** Mahsulot birliklari saqlanganda (Mahsulotlar → birliklar) yuboriladigan hodisa: kesh shu tovar uchun tozalanadi. */
export const TOVAR_BIRLIKLARI_HODISASI = "tovar-birliklari:ozgardi";

// Tovar birliklari keshi (GET /catalog/products/:id/units).
//
// 04.12.2026: 3-dekabr 12:55 da bir do'kondan bir daqiqada shu yo'lga 212 ta bir vaqtdagi so'rov keldi (har biri ~1,3 s). Sabab —
// Inventarizatsiya qoralama/tahrir ochilganda ombordagi har tovar uchun cheklovsiz so'rov, 60 s dan keyin esa har skanerda (qatorlar
// ro'yxati o'zgarganda) HAMMA tovar uchun qayta so'rov. Endi:
//  - hook ro'yxat o'zgarganda faqat hali yuklanmagan tovarni so'raydi (eskirgani qayta so'ralmaydi);
//  - savdo katalogi keshda yangi bo'lsa (GET /catalog/modifications/search — har variantga hal qilingan `units`) birliklar undan olinadi,
//    katalog yuklatilmaydi;
//  - qolganlari alohida so'rov, bir paytda ko'pi bilan PARALLEL_CHEGARA ta;
//  - saqlashdan oldingi tekshiruv (`tovarBirliklariniYangilash`) — doim serverdan, cheklangan.
const MUDDAT = 60_000;
// Oyna (hook) ochilganda shundan eski yozuv bir marta fonda yangilanadi (boshqa qurilmada o'zgargan koeffitsient ko'rinsin);
// ro'yxat o'zgarganda (skaner) qayta so'ralmaydi.
const ESKIRISH = 5 * 60_000;
const PARALLEL_CHEGARA = 4;
// `xato` — so'rov muvaffaqiyatsiz: MUDDAT o'tgach hook qayta urinadi.
const sorovlar = new Map<string, { vaqt: number; sorov: Promise<TovarBirligi[]>; xato?: boolean }>();
const natijalar = new Map<string, TovarBirligi[]>();
// Tovar birliklari saqlanganda (hodisa) avlod oshadi: o'sha paytda ketayotgan eski javob natijaga yozilmaydi.
const avlodlar = new Map<string, number>();
let umumiyAvlod = 0;
const tinglovchilar = new Set<() => void>();

function xabarBerish() {
  for (const tinglovchi of tinglovchilar) tinglovchi();
}

// ── Bir paytdagi so'rovlar chegarasi ── `ustuvor` (saqlashdan oldingi tekshiruv, yangi qatorga birlik qo'yish) navbat boshiga qo'yiladi:
// fondagi ko'p sonli hook so'rovlari orqasida kutib qolmaydi.
let faolSorovlar = 0;
const navbat: Array<() => void> = [];
function cheklanganSorov<T>(ish: () => Promise<T>, ustuvor = false): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const boshlash = () => {
      faolSorovlar += 1;
      let natija: Promise<T>;
      try { natija = ish(); } catch (xato) { natija = Promise.reject(xato); }
      natija.then(resolve, reject).finally(() => {
        faolSorovlar -= 1;
        navbat.shift()?.();
      });
    };
    if (faolSorovlar < PARALLEL_CHEGARA) boshlash();
    else if (ustuvor) navbat.unshift(boshlash);
    else navbat.push(boshlash);
  });
}

const tartib = (a: TovarBirligi, b: TovarBirligi) => Number(b.asosiy) - Number(a.asosiy) || a.koeff - b.koeff;

/**
 * Katalog variantlarining birliklaridan tovar darajasidagi ro'yxat — FAQAT hech bir variantida variantga xos qator (`modificationId`)
 * bo'lmagan tovarlar uchun: unda har variantning hal qilingan ro'yxati umumiy qatorlarning o'zi, ya'ni GET /products/:id/units bilan
 * aynan bir xil. Variantga xos qatorli tovar xaritaga kirmaydi (alohida so'raladi): bir nechta variant ro'yxatini birlashtirish o'chirilgan
 * variantning umumiy qatorini yo'qotishi mumkin. `samarali` (variant narxidan hisoblangan narx) olib tashlanadi — /units ko'p variantli
 * tovarda uni bermaydi.
 */
export function katalogdanTovarBirliklari(modifikatsiyalar: readonly Pick<MahsulotModifikatsiyasi, "productId" | "birliklar">[]) {
  const tovarlar = new Map<string, TovarBirligi[]>();
  const variantli = new Set<string>();
  for (const mod of modifikatsiyalar) {
    if (!mod.productId || !mod.birliklar?.length) continue;
    if (mod.birliklar.some((birlik) => birlik.modificationId)) variantli.add(mod.productId);
    if (tovarlar.has(mod.productId)) continue;
    tovarlar.set(mod.productId, mod.birliklar.map((birlik) => {
      const nusxa = { ...birlik };
      delete nusxa.samarali;
      return nusxa;
    }).sort(tartib));
  }
  for (const productId of variantli) tovarlar.delete(productId);
  return tovarlar;
}

// Katalog massivi o'zgarmaguncha (kesh yangilanmaguncha) tovar xaritasi qayta qurilmaydi.
const xaritalar = new WeakMap<object, Map<string, TovarBirligi[]>>();
function keshdagiKatalogXaritasi(): Map<string, TovarBirligi[]> | null {
  try {
    const katalog = modifikatsiyalarApi.keshdagiKatalog();
    if (!katalog) return null;
    const tayyor = xaritalar.get(katalog);
    if (tayyor) return tayyor;
    const xarita = katalogdanTovarBirliklari(katalog);
    xaritalar.set(katalog, xarita);
    return xarita;
  } catch {
    return null;
  }
}

function yozish(productId: string, manba: Promise<TovarBirligi[]>) {
  const avlod = avlodlar.get(productId) ?? 0;
  const boshlangichUmumiy = umumiyAvlod;
  const eskirdi = () => (avlodlar.get(productId) ?? 0) !== avlod || umumiyAvlod !== boshlangichUmumiy;
  const sorov = manba.then((royxat) => {
    if (eskirdi()) return natijalar.get(productId) ?? royxat;
    natijalar.set(productId, royxat);
    xabarBerish();
    return royxat;
  }).catch(() => {
    // Xato: avval olingan ro'yxat (bo'lsa) qoladi. Yozuv `xato` deb belgilanadi — hook uni har renderda emas, MUDDAT o'tgach qayta so'raydi.
    const yozuv = sorovlar.get(productId);
    if (yozuv?.sorov === sorov) yozuv.xato = true;
    return natijalar.get(productId) ?? [];
  });
  sorovlar.set(productId, { vaqt: Date.now(), sorov });
  return sorov;
}

function serverdan(productId: string, ustuvor = false) {
  return yozish(productId, cheklanganSorov(() => mahsulotBirliklariApi.olish(productId), ustuvor));
}

/** Keshdagi (yangi) yoki serverdan: avval yangi savdo katalogidan, bo'lmasa alohida cheklangan so'rov. */
function yuklash(productId: string, ustuvor = false) {
  const bor = sorovlar.get(productId);
  if (bor && Date.now() - bor.vaqt < MUDDAT) return bor.sorov;
  const katalogdagi = keshdagiKatalogXaritasi()?.get(productId);
  return katalogdagi ? yozish(productId, Promise.resolve(katalogdagi)) : serverdan(productId, ustuvor);
}

/** Bitta tovar birliklari (keshdan yoki serverdan): yangi qo'shilgan qatorga "Umumiy birlik"ni qo'yish uchun. Xatoda — bo'sh ro'yxat. */
export function tovarBirliklariniOlish(productId: string) {
  return productId ? yuklash(productId, true) : Promise.resolve([] as TovarBirligi[]);
}

/** Keshni tozalash (berilmasa — hammasi). Shu paytda ketayotgan javoblar natijaga yozilmaydi. */
export function tovarBirliklariKeshiniTozalash(productId?: string) {
  if (productId) {
    sorovlar.delete(productId);
    natijalar.delete(productId);
    avlodlar.set(productId, (avlodlar.get(productId) ?? 0) + 1);
  } else {
    sorovlar.clear();
    natijalar.clear();
    umumiyAvlod += 1;
  }
  xabarBerish();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener(TOVAR_BIRLIKLARI_HODISASI, (event) => {
    const productId = (event as CustomEvent<string | undefined>).detail;
    tovarBirliklariKeshiniTozalash(productId || undefined);
  });
}

/**
 * Saqlashdan oldin birliklarni serverdan qayta olish (keshsiz, katalogsiz): ekrandagi jami backend hisoblaydigan jami bilan bir xil bo'lishi
 * uchun. So'rovlar bir paytda ko'pi bilan PARALLEL_CHEGARA ta. Natija: productId → birliklar; olinmaganlar — oxirgi ma'lum ro'yxat yoki bo'sh.
 */
export async function tovarBirliklariniYangilash(productIds: readonly string[]) {
  const royxat = [...new Set(productIds.filter(Boolean))];
  const javoblar = await Promise.all(royxat.map((productId) => serverdan(productId, true)));
  return Object.fromEntries(royxat.map((productId, index) => [productId, javoblar[index]])) as Record<string, TovarBirligi[]>;
}

/**
 * Berilgan tovarlarning birliklari (productId → birliklar); yuklanmaganlari hali yo'q. Yangilanganda komponent qayta chiziladi.
 * Ro'yxat o'zgarganda (qator qo'shildi, skaner) faqat hali yuklanmagan tovar so'raladi — avval yuklanganlari qayta so'ralmaydi.
 */
export function useTovarBirliklari(productIds: readonly string[]) {
  const [, yangilash] = useReducer((son: number) => son + 1, 0);
  const kalit = [...new Set(productIds.filter(Boolean))].sort().join(",");
  // Shu oyna (hook nusxasi) eskirganini allaqachon tekshirgan tovarlar: har tovar bir oyna davomida ko'pi bilan bir marta yangilanadi.
  const tekshirilgan = useRef(new Set<string>());
  useEffect(() => {
    tinglovchilar.add(yangilash);
    return () => { tinglovchilar.delete(yangilash); };
  }, []);
  useEffect(() => {
    const hozir = Date.now();
    for (const productId of kalit.split(",").filter(Boolean)) {
      const bor = sorovlar.get(productId);
      const yoshi = bor ? hozir - bor.vaqt : Infinity;
      const birinchiMarta = !tekshirilgan.current.has(productId);
      tekshirilgan.current.add(productId);
      // Yuklanmagan; xato bergan va MUDDAT o'tgan; yoki shu oyna ochilganda ESKIRISH dan eski — so'raladi. Qolganlari (skaner) — yo'q.
      const kerak = (!natijalar.has(productId) && (!bor || (bor.xato && yoshi > MUDDAT)))
        || (birinchiMarta && natijalar.has(productId) && yoshi > ESKIRISH);
      if (kerak) void yuklash(productId);
    }
  });
  const natija: Record<string, TovarBirligi[]> = {};
  for (const productId of kalit.split(",").filter(Boolean)) {
    const royxat = natijalar.get(productId);
    if (royxat) natija[productId] = royxat;
  }
  return natija;
}
