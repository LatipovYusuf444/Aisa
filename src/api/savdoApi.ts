import apiClient from "./axios";
import { idempotentPost } from "./idempotentSorov";
import { bekorQilishSababi } from "../lib/bekorQilishSababi.ts";
import { shubhaliValyutaBilanBajarish } from "./valyutaShubhasi";
import axios from "axios";
import { modifikatsiyalarApi } from "./catalogApi";
// Savdo store katalog fonda yangilanganda qoldiqlarni qayta yig'adi.
export { katalogYangilanishigaObuna } from "./catalogApi";
import { ogohlantirishBilanBajarish } from "./hujjatOgohlantirishi";
import { stockBalanceReportAll } from "./reportsApi";
import { apiData, apiList, ruxsatsizBulsaBosh, sahifaJavobi, type ApiEnvelope, type ApiListEnvelope, type SahifaliRoyxat } from "./response";
import type {
  MijozTanlovi,
  OmborTanlovi,
  OxirgiKirimNarxi,
  Qaytarish,
  QaytarishOldindanJavobi,
  QaytarishOldindanSorovi,
  QaytarishVoqeasi,
  QaytarishYaratishMalumoti,
  QaytariladiganQator,
  QoldiqTanlovi,
  Sotuv,
  TolovQoshishMalumoti,
  SotuvYaratishMalumoti,
  XodimTanlovi,
  YetkazishMalumoti,
  YetkazishPayload,
  SaleAuditLog,
  TaxtaFiltri,
  TaxtaKartochkasi,
  TaxtaUstunKaliti,
  TaxtaUstuni,
} from "@/types/savdo";
import { taxtaParametrlari } from "../lib/sotuvTaxtasi.ts";
import { tolovNatijasi, type TolovNatijasi } from "../lib/tolovOrtiqchasi.ts";
import type { Mahsulot, MahsulotModifikatsiyasi } from "@/types/catalog";
import { katalogNarxiniQoldiqqaMoslash, katalogOmborQoldiqlari, katalogQidiruvQatoriniMoslash, katalogQidiruvQoldigi } from "./catalogSearch";
import { parallelBajarish } from "../lib/parallelBajarish.ts";
import { malumotnomaniOlish } from "../lib/malumotnomaKeshi.ts";
import { mijozlarRoyxati } from "./mijozlarRoyxati.ts";

type RoyxatJavobi<T> = T[] | { value?: T[]; items?: T[]; results?: T[]; data?: T[] };

function royxatniAjratish<T>(data: RoyxatJavobi<T>): T[] {
  return apiList(data as T[] | ApiListEnvelope<T>);
}

// Savdo/index.tsx, Savatcha.tsx, Tarix.tsx va BekorQilinganlar.tsx:
// barcha sotuvlarni backenddan oladi.
export async function sotuvlarRoyxatiniOlish(filtr: { openingDebt?: boolean } = {}) {
  const response = await apiClient.get<RoyxatJavobi<Sotuv> | ApiListEnvelope<Sotuv>>("/sales", {
    params: filtr.openingDebt === undefined ? undefined : { openingDebt: filtr.openingDebt },
  });
  const first = sahifaJavobi<Sotuv>(response.data, 1, 100);
  const legacy = royxatniAjratish(response.data);
  if (first.items.length === 0 && Array.isArray(legacy)) first.items = legacy;
  if (first.items.length >= first.total) return first.items;
  // Eski backend ro'yxatni qisqartirsa ham statistika birinchi sahifaga bog'lanib qolmaydi.
  const all = new Map(first.items.map((sale) => [sale.id, sale]));
  let expected = first.total;
  for (let page = 1; all.size < expected; page++) {
    const next = await sotuvlarSahifasiniOlish({ ...filtr, page, pageSize: 100 });
    const oldSize = all.size;
    next.items.forEach((sale) => all.set(sale.id, sale));
    expected = Math.max(expected, next.total);
    if (!next.items.length || (page > 1 && all.size === oldSize)) throw new Error("Sotuvlar ro'yxati to'liq olinmadi");
  }
  return [...all.values()];
}

// GET /sales — filtr va sahifalash. page/pageSize berilmasa backend avvalgidek hammasini qaytaradi.
// dateFrom/dateTo — YYYY-MM-DD (ikkala chet ham kiradi), search — hujjat raqami, mijoz ismi/familiyasi/telefoni.
export type SotuvlarFiltri = {
  openingDebt?: boolean;
  dateFrom?: string;
  dateTo?: string;
  status?: "CONFIRMED" | "DRAFT" | "CANCELLED";
  search?: string;
  // true — faqat qaytarsa bo'ladigan sotuvlar: tasdiqlangan va kamida bitta qatori hali to'liq qaytarilmagan (qisman qaytarilganlar qoladi).
  returnable?: boolean;
  // Faqat shu valyutadagi savdolar (04.12): sahifa ham, javobdagi summary (jami) ham shu filtr bilan. Boshqa qiymat — 400.
  currency?: "UZS" | "USD";
  page?: number;
  pageSize?: number;
};

export async function sotuvlarSahifasiniOlish(filtr: SotuvlarFiltri = {}): Promise<SahifaliRoyxat<Sotuv>> {
  const params: Record<string, string | number> = {};
  if (filtr.openingDebt !== undefined) params.openingDebt = String(filtr.openingDebt);
  if (filtr.dateFrom) params.dateFrom = filtr.dateFrom;
  if (filtr.dateTo) params.dateTo = filtr.dateTo;
  if (filtr.status) params.status = filtr.status;
  if (filtr.search?.trim()) params.search = filtr.search.trim();
  if (filtr.returnable) params.returnable = "true";
  if (filtr.currency === "UZS" || filtr.currency === "USD") params.currency = filtr.currency;
  if (filtr.page) params.page = filtr.page;
  if (filtr.pageSize) params.pageSize = Math.min(filtr.pageSize, 100);
  const response = await apiClient.get<unknown>("/sales", { params });
  return sahifaJavobi<Sotuv>(response.data, filtr.page ?? 1, filtr.pageSize ?? 20);
}

// Qaytarish wizard (1-bosqich): faqat qaytarsa bo'ladigan sotuvlar (GET /sales?returnable=true).
export async function qaytariladiganSotuvlarniOlish(): Promise<Sotuv[]> {
  return (await sotuvlarSahifasiniOlish({ returnable: true })).items.filter((sotuv) => !sotuv.isOpeningDebt);
}

// GET /sales/summary — Savdo sahifasi kartalari uchun. Summalar faqat tasdiqlangan sotuvlar bo'yicha (backend satr qaytaradi).
export type SotuvlarXulosaDavri = {
  confirmedCount: number;
  draftCount: number;
  cancelledCount: number;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  averageCheck: number;
};

export type SotuvlarXulosasi = {
  current: SotuvlarXulosaDavri;
  // dateFrom yoki dateTo berilmasa backend null qaytaradi.
  previous: SotuvlarXulosaDavri | null;
  // dateTo (yoki bugun) bilan tugaydigan 7 kun.
  daily: Array<{ date: string; count: number; amount: number }>;
};

function xulosaSoni(qiymat: unknown) {
  const son = Number(qiymat);
  return Number.isFinite(son) ? son : 0;
}

function xulosaDavri(raw: unknown): SotuvlarXulosaDavri {
  const obyekt = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    confirmedCount: xulosaSoni(obyekt.confirmedCount),
    draftCount: xulosaSoni(obyekt.draftCount),
    cancelledCount: xulosaSoni(obyekt.cancelledCount),
    totalAmount: xulosaSoni(obyekt.totalAmount),
    paidAmount: xulosaSoni(obyekt.paidAmount),
    debtAmount: xulosaSoni(obyekt.debtAmount),
    averageCheck: xulosaSoni(obyekt.averageCheck),
  };
}

export async function sotuvlarXulosasiniOlish(filtr: { dateFrom?: string; dateTo?: string } = {}): Promise<SotuvlarXulosasi> {
  const params: Record<string, string> = {};
  if (filtr.dateFrom) params.dateFrom = filtr.dateFrom;
  if (filtr.dateTo) params.dateTo = filtr.dateTo;
  const response = await apiClient.get<unknown>("/sales/summary", { params });
  const asosiy = apiData(response.data as ApiEnvelope<Record<string, unknown>>) as Record<string, unknown>;
  const kunlik = Array.isArray(asosiy?.daily) ? (asosiy.daily as Array<Record<string, unknown>>) : [];
  return {
    current: xulosaDavri(asosiy?.current),
    previous: asosiy?.previous ? xulosaDavri(asosiy.previous) : null,
    daily: kunlik.map((element) => ({
      date: String(element.date ?? ""),
      count: xulosaSoni(element.count),
      amount: xulosaSoni(element.amount),
    })),
  };
}

// Savdo/index.tsx: tanlangan sotuvning mahsulotlari va to'lovlarini oladi.
export async function sotuvTafsilotiniOlish(sotuvId: string) {
  const response = await apiClient.get<Sotuv | ApiEnvelope<Sotuv>>(`/sales/${sotuvId}`);
  return apiData(response.data);
}

// Kassa uchoti: sotuv to'lovi qatoriga mahsulot nomlarini qo'shish uchun. Fon rejimi: xato bo'lsa toast chiqmaydi, jadval nomsiz ko'rinaveradi.
export async function sotuvTafsilotiniFondaOlish(sotuvId: string) {
  const response = await apiClient.get<Sotuv | ApiEnvelope<Sotuv>>(`/sales/${sotuvId}`, { xatoniYashirish: true });
  return apiData(response.data);
}

// ---- Savdo Kanban: GET /sales/board (ustunlar, har birida 20 tagacha kartochka) va GET /sales/board/:column?cursor=… ----
// Ustunlar tartibi doim: draft, shipped, partial, closed, cancelled (cancelled yig'ilgan: items bo'sh, count/totals bor).
export async function sotuvTaxtasiniOlish(filtr: TaxtaFiltri = {}, signal?: AbortSignal): Promise<TaxtaUstuni[]> {
  const response = await apiClient.get<{ columns?: TaxtaUstuni[] } | ApiEnvelope<{ columns?: TaxtaUstuni[] }>>("/sales/board", {
    params: taxtaParametrlari(filtr),
    signal,
    xatoniYashirish: true,
  });
  const malumot = apiData(response.data) as { columns?: TaxtaUstuni[] } | null;
  return (malumot?.columns ?? []).map((ustun) => ({
    ...ustun,
    count: Number(ustun.count) || 0,
    totals: Array.isArray(ustun.totals) ? ustun.totals : [],
    items: Array.isArray(ustun.items) ? ustun.items : [],
    nextCursor: ustun.nextCursor ?? null,
  }));
}

// Ustun ichida keyingi sahifa (yoki yig'ilgan "cancelled" ni ochish: kursorsiz). Kursor o'zgartirilmaydi; filtrlar taxta bilan bir xil.
export async function taxtaUstuniniOlish(ustun: TaxtaUstunKaliti | string, filtr: TaxtaFiltri = {}, cursor?: string | null, signal?: AbortSignal) {
  const response = await apiClient.get<{ items?: TaxtaKartochkasi[]; nextCursor?: string | null } | ApiEnvelope<{ items?: TaxtaKartochkasi[]; nextCursor?: string | null }>>(
    `/sales/board/${encodeURIComponent(ustun)}`,
    { params: { ...taxtaParametrlari(filtr), ...(cursor ? { cursor } : {}) }, signal, xatoniYashirish: true }
  );
  const malumot = apiData(response.data) as { items?: TaxtaKartochkasi[]; nextCursor?: string | null } | null;
  return { items: Array.isArray(malumot?.items) ? malumot.items : [], nextCursor: malumot?.nextCursor ?? null };
}

// Savdo/index.tsx: yangi sotuvni qoralama holatida yaratadi.
export async function sotuvYaratish(malumot: SotuvYaratishMalumoti) {
  const response = await idempotentPost<Sotuv | ApiEnvelope<Sotuv>>("/sales", malumot);
  return apiData(response.data);
}

// Savatcha.tsx: faqat DRAFT holatidagi sotuvni tahrirlaydi.
export async function sotuvniYangilash(
  sotuvId: string,
  malumot: Partial<SotuvYaratishMalumoti>
) {
  const response = await apiClient.patch<Sotuv | ApiEnvelope<Sotuv>>(`/sales/${sotuvId}`, malumot);
  return apiData(response.data);
}

// Savatcha.tsx va Savdo/index.tsx: qoralama sotuvni tasdiqlaydi.
export async function sotuvniTasdiqlash(sotuvId: string) {
  // Sana tasdiqlangan inventarizatsiyadan oldin bo'lsa backend 409 ogohlantirish qaytaradi: "ha" bo'lsa confirmWarnings bilan qayta yuboriladi.
  const response = await ogohlantirishBilanBajarish((tana) =>
    idempotentPost<Sotuv | ApiEnvelope<Sotuv>>(`/sales/${sotuvId}/confirm`, tana)
  );
  return apiData(response.data);
}

// Savdo/index.tsx: sotuvni bekor qiladi va ombor qoldig'ini tiklaydi.
// `reason` — bekor qilish sababi (backend saqlaydi, javobda `cancelReason`; ko'pi bilan 500 belgi). Bo'sh bo'lsa tana yuborilmaydi (avvalgidek).
export async function sotuvniBekorQilish(sotuvId: string, reason?: string) {
  const sabab = bekorQilishSababi(reason);
  const response = await apiClient.post<Sotuv | ApiEnvelope<Sotuv>>(`/sales/${sotuvId}/cancel`, sabab ? { reason: sabab } : undefined);
  return apiData(response.data);
}

// Qoralama (DRAFT) yoki bekor qilingan sotuvni butunlay o'chiradi.
export async function sotuvniOchirish(sotuvId: string) {
  await apiClient.delete(`/sales/${sotuvId}`);
}

// Tasdiqlangan sotuvdagi qarzdorlikka yangi to'lov qo'shadi.
// Saqlangandan keyin sotuvning yangilangan holati (to'lovlar, qarz, qaytim) alohida GET orqali qayta olinadi.
// POST /sales/:id/payments — currency berilsa to'lov shu valyutada (boshqa valyutadagi to'lov bugungi kurs bilan hisoblanadi).
// Qarzdan ortiq naqd to'lovda javobda `change` (so'mdagi qaytim) va `keepExcess` bilan `keptAmount` (hisobga o'tgan pul) keladi.
export async function sotuvgaTolovQoshish(
  sotuvId: string,
  tolov: TolovQoshishMalumoti
): Promise<{ sotuv: Sotuv | null } & TolovNatijasi> {
  // Dollar savdoga juda kichik so'm summasi (400 suspicious_currency): kassirdan "Valyuta to'g'rimi?" so'raladi, "ha" bo'lsa `force: true` bilan qayta yuboriladi.
  const javob = await shubhaliValyutaBilanBajarish((tana) => idempotentPost<unknown>(`/sales/${sotuvId}/payments`, { ...tolov, ...tana }));
  const natija = tolovNatijasi(javob.data);
  // To'lov saqlandi: keyingi GET xato bersa ham natija qaytadi (aks holda kassir "saqlanmadi" deb qayta to'laydi). `sotuv: null` — yangi holatni keyin olish kerak.
  const sotuv = await sotuvTafsilotiniFondaOlish(sotuvId).catch(() => null);
  return { sotuv, ...natija };
}

export async function yetkazishniOlish(sotuvId: string) {
  try {
    const response = await apiClient.get<YetkazishMalumoti | ApiEnvelope<YetkazishMalumoti>>(
      `/sales/${sotuvId}/delivery`
    );
    return apiData(response.data);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export async function sotuvTarixiniOlish(sotuvId:string){
  const response=await apiClient.get<{data?:SaleAuditLog[];total?:number}>(`/sales/${sotuvId}/history`);
  return response.data.data??[];
}

export async function yetkazishYaratish(sotuvId: string, payload: YetkazishPayload) {
  const response = await apiClient.post<YetkazishMalumoti | ApiEnvelope<YetkazishMalumoti>>(
    `/sales/${sotuvId}/delivery`, payload
  );
  return apiData(response.data);
}

export async function yetkazishniYangilash(sotuvId: string, payload: YetkazishPayload) {
  const response = await apiClient.patch<YetkazishMalumoti | ApiEnvelope<YetkazishMalumoti>>(
    `/sales/${sotuvId}/delivery`, payload
  );
  return apiData(response.data);
}

export async function yetkazishniJonatish(sotuvId: string) {
  const response = await apiClient.post<YetkazishMalumoti | ApiEnvelope<YetkazishMalumoti>>(
    `/sales/${sotuvId}/delivery/dispatch`
  );
  return apiData(response.data);
}

export async function yetkazishniYakunlash(sotuvId: string) {
  const response = await apiClient.post<YetkazishMalumoti | ApiEnvelope<YetkazishMalumoti>>(
    `/sales/${sotuvId}/delivery/complete`
  );
  return apiData(response.data);
}

export async function yetkazishniBekorQilish(sotuvId: string) {
  const response = await apiClient.post<YetkazishMalumoti | ApiEnvelope<YetkazishMalumoti>>(
    `/sales/${sotuvId}/delivery/cancel`
  );
  return apiData(response.data);
}

// Qaytarish.tsx: barcha qaytarish hujjatlarini oladi.
export async function qaytarishlarRoyxatiniOlish() {
  const response = await apiClient.get<RoyxatJavobi<Qaytarish> | ApiListEnvelope<Qaytarish>>("/returns");
  return royxatniAjratish(response.data);
}

// Qaytarish.tsx: tanlangan qaytarishning to'liq tafsilotlarini ID orqali oladi.
export async function qaytarishTafsilotiniOlish(qaytarishId: string) {
  const response = await apiClient.get<Qaytarish | ApiEnvelope<Qaytarish>>(`/returns/${qaytarishId}`);
  return apiData(response.data);
}

// Qaytarish wizard (2-bosqich): sotuv qatorlari bo'yicha sotilgan / avval qaytarilgan / qolgan miqdorni backend beradi.
export async function qaytariladiganQatorlarniOlish(sotuvId: string, signal?: AbortSignal) {
  const response = await apiClient.get<RoyxatJavobi<QaytariladiganQator> | ApiListEnvelope<QaytariladiganQator>>(
    `/sales/${sotuvId}/returnable-items`,
    { signal }
  );
  return royxatniAjratish(response.data);
}

// Qaytarish wizard (4-bosqich): tasdiqlashdan oldin backend hisob-kitobi (hech narsa saqlanmaydi, qoldiq/qarz/kassa o'zgarmaydi).
export async function qaytarishniOldindanKorish(malumot: QaytarishOldindanSorovi, signal?: AbortSignal) {
  const response = await apiClient.post<QaytarishOldindanJavobi | ApiEnvelope<QaytarishOldindanJavobi>>(
    "/returns/preview",
    malumot,
    { signal }
  );
  return apiData(response.data);
}

// Qaytarish tafsiloti: hujjat voqealari tarixi.
export async function qaytarishVaqtChiziginiOlish(qaytarishId: string, signal?: AbortSignal) {
  const response = await apiClient.get<RoyxatJavobi<QaytarishVoqeasi> | ApiListEnvelope<QaytarishVoqeasi>>(
    `/returns/${qaytarishId}/timeline`,
    { signal }
  );
  return royxatniAjratish(response.data);
}

// Qaytarish.tsx: yangi qaytarish hujjatini qoralama holatida yaratadi.
export async function qaytarishYaratish(malumot: QaytarishYaratishMalumoti) {
  const response = await apiClient.post<Qaytarish | ApiEnvelope<Qaytarish>>("/returns", malumot);
  return apiData(response.data);
}

// Qaytarish.tsx: faqat DRAFT holatidagi qaytarish hujjatini tahrirlaydi.
export async function qaytarishniYangilash(
  qaytarishId: string,
  malumot: Partial<QaytarishYaratishMalumoti>
) {
  const response = await apiClient.patch<Qaytarish>(
    `/returns/${qaytarishId}`,
    malumot
  );
  return apiData(response.data);
}

// Qaytarish.tsx: qaytarishni tasdiqlaydi va mahsulotni omborga qaytaradi.
export async function qaytarishniTasdiqlash(qaytarishId: string) {
  const response = await ogohlantirishBilanBajarish((tana) =>
    apiClient.post<Qaytarish | ApiEnvelope<Qaytarish>>(`/returns/${qaytarishId}/confirm`, tana)
  );
  return apiData(response.data);
}

// Bekor qilingan sotuvni qoralamaga (DRAFT) qaytaradi; qoldiq, kassa va qarz o'zgarmaydi.
export async function sotuvniTiklash(sotuvId: string) {
  const response = await apiClient.post<Sotuv | ApiEnvelope<Sotuv>>(`/sales/${sotuvId}/restore`);
  return apiData(response.data);
}

// Bekor qilingan qaytarishni qoralamaga (DRAFT) qaytaradi.
export async function qaytarishniTiklash(qaytarishId: string) {
  const response = await apiClient.post<Qaytarish | ApiEnvelope<Qaytarish>>(`/returns/${qaytarishId}/restore`);
  return apiData(response.data);
}

// Qaytarish.tsx: qaytarish hujjatini bekor qiladi.
export async function qaytarishniBekorQilish(qaytarishId: string) {
  const response = await apiClient.post<Qaytarish | ApiEnvelope<Qaytarish>>(`/returns/${qaytarishId}/cancel`);
  return apiData(response.data);
}

// Qaytarish.tsx: faqat qoralama (DRAFT) qaytarishni o'chiradi.
export async function qaytarishniOchirish(qaytarishId: string) {
  await apiClient.delete(`/returns/${qaytarishId}`);
}

// Savdo/index.tsx: yangi sotuv formasidagi ombor tanlovi uchun.
export function omborlarRoyxatiniOlish() {
  return malumotnomaniOlish("omborlar", "savdo", async () => {
    const response = await apiClient.get<RoyxatJavobi<OmborTanlovi> | ApiListEnvelope<OmborTanlovi>>("/organization/warehouses");
    return royxatniAjratish(response.data);
  });
}

// Savdo/index.tsx: sotuvga biriktiriladigan jismoniy mijozlar uchun.
// Bosh sahifa va savdo store bir vaqtda so'raydi — bitta so'rovga birlashadi (mijozlarRoyxati.ts).
export function mijozlarRoyxatiniOlish() {
  return mijozlarRoyxati<MijozTanlovi>();
}

// Qarzli ro'yxat faqat qo'lda sotuv kiritish oynasida kerak.
export async function mijozlarniQarzBilanOlish(signal?: AbortSignal) {
  const { data } = await apiClient.get<MijozTanlovi[] | ApiListEnvelope<MijozTanlovi>>("/partners/customers", {
    params: { withDebt: true }, signal, xatoniYashirish: true,
  });
  return apiList(data);
}

const KIRIM_NARXI_LIMITI = 200;

export async function oxirgiKirimNarxlariniOlish(ids: readonly string[], signal?: AbortSignal) {
  const variantlar = [...new Set(ids.filter(Boolean))];
  const sorovlar: Promise<OxirgiKirimNarxi[]>[] = [];
  for (let bosh = 0; bosh < variantlar.length; bosh += KIRIM_NARXI_LIMITI) {
    const params = { ids: variantlar.slice(bosh, bosh + KIRIM_NARXI_LIMITI).join(",") };
    sorovlar.push(apiClient.get<OxirgiKirimNarxi[] | ApiListEnvelope<OxirgiKirimNarxi>>("/catalog/modifications/last-purchase", {
      params, signal, xatoniYashirish: true,
    }).then(({ data }) => apiList(data)));
  }
  return (await Promise.all(sorovlar)).flat();
}

// Savdo/index.tsx: sotuvga biriktiriladigan mijoz kompaniyalari uchun.
export async function mijozKompaniyalariRoyxatiniOlish() {
  const response = await apiClient.get<RoyxatJavobi<MijozTanlovi> | ApiListEnvelope<MijozTanlovi>>("/partners/client-companies");
  return royxatniAjratish(response.data);
}

// Savdo/index.tsx: sotuv uchun mas'ul xodim tanlovi.
// KASSIR/OMBORCHI uchun /accounts/users 403 qaytaradi — bo'sh ro'yxat
// sifatida qabul qilinadi, sahifa yiqilib qolmasligi uchun.
export function xodimlarRoyxatiniOlish() {
  return malumotnomaniOlish("foydalanuvchilar", "savdo", () => ruxsatsizBulsaBosh(async () => {
    const response = await apiClient.get<RoyxatJavobi<XodimTanlovi> | ApiListEnvelope<XodimTanlovi>>("/accounts/users");
    return royxatniAjratish(response.data);
  }));
}

// Savdo/index.tsx: ombordagi mavjud modifikatsiya, qoldiq va narxlarni oladi.
// Backend qatorida variant ID'si turlicha nomlanishi mumkin; hammasi `modificationId` ga keltiriladi.
function qoldiqIdsiniTiklash(qator: QoldiqTanlovi): QoldiqTanlovi {
  const xom = qator as QoldiqTanlovi & { variantId?: string; productVariantId?: string; modification_id?: string };
  const id = xom.modificationId || xom.modification?.id || xom.variantId || xom.productVariantId || xom.modification_id || "";
  if (!id && import.meta.env.DEV) {
    console.warn("Ombor qoldig'i yozuvida variant ID topilmadi:", qator);
  }
  return id ? { ...qator, modificationId: id } : qator;
}

// Hisobot endpointi (`/reports/stock-balance`) har qatorda mahsulot va variant nomi, ombor, shtrix kod,
// mavjud miqdor va narxlarni to'liq beradi, qoldig'i 0 bo'lgan yozuvlarni ham qaytara oladi.
// Sotuv ro'yxatlari shu manbaga tayanadi; ruxsat bo'lmasa (masalan kassir) oddiy qoldiq endpointiga o'tiladi.
async function qoldiqlarniHisobotdanOlish(warehouseId?: string): Promise<QoldiqTanlovi[]> {
  const qatorlar = await stockBalanceReportAll(
    {
      warehouseIds: warehouseId || undefined,
      groupByWarehouse: true,
      balanceStatus: "ALL",
      priceType: "RETAIL",
      includeReserved: true,
    },
    500,
    // Bu yordamchi manba: xatoda pastdagi oddiy qoldiq endpointi ishlatiladi.
    // U ham ishlamasa xato avvalgidek foydalanuvchiga ko'rsatiladi.
    { xatoniYashirish: true }
  );

  return qatorlar
    .filter((qator) => qator.modificationId)
    .map((qator) => {
      const mavjud = Number(qator.availableQuantity ?? qator.quantity ?? 0);
      const chakana = Number(qator.retailPrice ?? 0);
      const ulgurji = Number(qator.wholesalePrice ?? 0);
      return {
        narxAniq: false,
        warehouseId: qator.warehouseId ?? undefined,
        productId: qator.productId,
        modificationId: qator.modificationId,
        quantity: Number.isFinite(mavjud) ? mavjud : 0,
        balance: Number.isFinite(mavjud) ? mavjud : 0,
        sellingPrice: chakana,
        price: chakana,
        warehouse: qator.warehouseId ? { id: qator.warehouseId, name: qator.warehouseName ?? undefined } : undefined,
        modification: {
          id: qator.modificationId,
          name: qator.modificationName ?? undefined,
          barcode: qator.barcode ?? undefined,
          product: { id: qator.productId, name: qator.productName },
          price: { retailPrice: chakana, wholesalePrice: ulgurji, sellingPrice: chakana },
        },
      } as QoldiqTanlovi;
    });
}

export async function omborQoldiqlariniOlish(warehouseId?: string) {
  try {
    return await qoldiqlarniHisobotdanOlish(warehouseId);
  } catch {
    // Hisobotga ruxsat yo'q yoki endpoint ishlamadi — oddiy qoldiq ro'yxatiga qaytiladi.
  }
  const response = await apiClient.get<RoyxatJavobi<QoldiqTanlovi> | ApiListEnvelope<QoldiqTanlovi>>("/inventory/stock-balance", {
    params: warehouseId ? { warehouseId } : undefined,
  });
  return royxatniAjratish(response.data).map((item) => ({ ...qoldiqIdsiniTiklash(item), narxAniq: false }));
}

// Modifikatsiya/mahsulot ma'lumotlari sahifalar almashganda qayta-qayta so'ralmasligi uchun
// qisqa muddatga (5 daqiqa) eslab qolinadi; muvaffaqiyatsiz so'rov ham eslanadi.
const KESH_MUDDATI = 5 * 60 * 1000;
type KeshYozuvi<T> = { vaqt: number; qiymat: Promise<T | null> };
const modifikatsiyaKeshi = new Map<string, KeshYozuvi<MahsulotModifikatsiyasi>>();
const mahsulotKeshi = new Map<string, KeshYozuvi<Mahsulot>>();
// Shundan ko'p qatorni to'ldirishda har biri uchun alohida so'rov yuborilmaydi: katalog bir marta o'qiladi.
const YAKKA_QIDIRUV_CHEGARASI = 6;
const TOLDIRISH_PARALLEL_SOROVLAR = 6;

function keshdanOlish<T>(kesh: Map<string, KeshYozuvi<T>>, kalit: string, yuklash: () => Promise<T | null>) {
  const mavjud = kesh.get(kalit);
  if (mavjud && Date.now() - mavjud.vaqt < KESH_MUDDATI) return mavjud.qiymat;
  const qiymat = yuklash().catch(() => null);
  kesh.set(kalit, { vaqt: Date.now(), qiymat });
  return qiymat;
}

function narxBormi(narx?: { retailPrice?: number | string; wholesalePrice?: number | string; sellingPrice?: number | string } | null) {
  return [narx?.retailPrice, narx?.wholesalePrice, narx?.sellingPrice].some((qiymat) => Number(qiymat) > 0);
}

// Qoldiq javobida faqat modificationId kelgan yozuvlarning katalogdagi haqiqiy
// mahsulot nomini tiklaydi. Shu orqali selectda UUID nom o'rnida ko'rinmaydi.
export async function qoldiqNomlariniBoyitish(qoldiqlar: QoldiqTanlovi[]) {
  const tayyor = (qoldiq: QoldiqTanlovi) => Boolean(qoldiq.modification?.product?.name && qoldiq.narxAniq !== false && narxBormi(qoldiq.modification.price));
  // Narxi yo'q yuzlab qator bir vaqtda search=<shtrix-kod> yuborib, serverda navbat hosil qilardi. Katalog 30 s keshda: odatda chaqiruvchi uni allaqachon olgan.
  const toldiriladigan = qoldiqlar.filter((qoldiq) => !tayyor(qoldiq) && (qoldiq.modificationId || qoldiq.modification?.id)).length;
  // To'ldiriladigan narsa yo'q: o'sha massiv qaytadi (6 000+ qatorni bittalab aylanib chiqish va qayta chizish kerak emas).
  if (toldiriladigan === 0) return qoldiqlar;
  let katalog: Map<string, MahsulotModifikatsiyasi> | null = null;
  if (toldiriladigan > YAKKA_QIDIRUV_CHEGARASI) {
    try {
      katalog = new Map((await modifikatsiyalarApi.qidiruv()).map((item) => [item.id, item]));
    } catch {
      return qoldiqlar;
    }
  }

  function mahsulotniOlish(productId: string) {
    return keshdanOlish(mahsulotKeshi, productId, async () => {
      try {
        return apiData((await apiClient.get<Mahsulot | ApiEnvelope<Mahsulot>>(`/catalog/products/${productId}`)).data);
      } catch {
        return null;
      }
    });
  }

  // Faqat tayyor bo'lmagan qatorlar ishlanadi; qolganlari o'z joyida (o'sha obyekt) qoladi.
  const indekslar = qoldiqlar.flatMap((qoldiq, indeks) => (tayyor(qoldiq) ? [] : [indeks]));
  const toldirilganlar = await parallelBajarish(
    indekslar.map((indeks) => qoldiqlar[indeks]),
    TOLDIRISH_PARALLEL_SOROVLAR,
    async (qoldiq) => {

      // ID yo'q bo'lsa so'rov yuborilmaydi (aks holda `/catalog/modifications/undefined` → 400).
      const modificationId = qoldiq.modificationId || qoldiq.modification?.id;
      if (!modificationId) return qoldiq;

      try {
        const modification = katalog?.get(modificationId) ?? await keshdanOlish(modifikatsiyaKeshi, modificationId, async () => {
          const soz = qoldiq.modification?.barcode || qoldiq.modification?.article || qoldiq.modification?.product?.name;
          if (soz && !katalog) {
            try {
              const mos = (await modifikatsiyalarApi.qidiruv(soz)).find((item) => item.id === modificationId);
              if (mos) return mos;
            } catch { /* Detail endpointi keyingi zaxira manba. */ }
          }
          const item = await modifikatsiyalarApi.olish(modificationId);
          return item.id === modificationId ? item : null;
        });
        if (!modification || modification.id !== modificationId) return qoldiq;
        const productId = modification.productId ?? qoldiq.productId;
        const product = modification.product ?? (productId ? await mahsulotniOlish(productId) : null);
        const { modificationPrice, ...narxlar } = katalogNarxiniQoldiqqaMoslash(modification.price);

        return {
          ...qoldiq,
          ...narxlar,
          ...(modification.birliklar?.length ? { birliklar: modification.birliklar } : {}),
          productId: productId ?? qoldiq.productId,
          modification: {
            ...qoldiq.modification,
            id: modification.id,
            name: modification.name ?? qoldiq.modification?.name ?? undefined,
            barcode: modification.barcode ?? qoldiq.modification?.barcode,
            article: modification.article ?? qoldiq.modification?.article,
            product: product
              ? { id: product.id, name: product.name }
              : qoldiq.modification?.product,
            price: modificationPrice,
          },
        } satisfies QoldiqTanlovi;
      } catch {
        return qoldiq;
      }
    }
  );
  const natija = [...qoldiqlar];
  indekslar.forEach((indeks, tartib) => { natija[indeks] = toldirilganlar[tartib]; });
  return natija;
}

// Katalog yozuvini sotuv tanloviga o'giradi: nom, narx (dollar narx ham), birliklar va berilgan qoldiq.
function modifikatsiyaniQoldiqqa(modification: MahsulotModifikatsiyasi, quantity = 0): QoldiqTanlovi {
  const productId = modification.productId ?? modification.product?.id;
  const { modificationPrice, ...narxlar } = katalogNarxiniQoldiqqaMoslash(modification.price);
  return {
    productId,
    modificationId: modification.id,
    quantity,
    balance: quantity,
    ...narxlar,
    ...(modification.birliklar?.length ? { birliklar: modification.birliklar } : {}),
    ...(modification.qidiruvBirligi ? { qidiruvBirligi: modification.qidiruvBirligi } : {}),
    modification: {
      id: modification.id,
      name: modification.name ?? "Asosiy variant",
      barcode: modification.barcode,
      article: modification.article,
      product: {
        id: productId ?? "",
        name: modification.product?.name ?? "",
      },
      price: modificationPrice,
    },
  };
}

// Bosh sahifa qidiruvi: so'z serverga yuboriladi, narx va qoldiq shu javobning o'zida. Savatchaga ombor kerak: 2026-11-07 dan har qatorda
// `stockByWarehouse` (har ombor qoldig'i) keladi, shuning uchun omborlar soniga qaramay BITTA so'rov (warehouseId'siz) ketadi va natija har ombor
// bo'yicha ajratiladi. Backend bu maydonni bermasa (eski versiya) avvalgidek har ombor uchun alohida so'rov yuboriladi.
// Ombor ro'yxati bo'sh bo'lsa — bitta so'rov, qoldiq hamma omborlar yig'indisi.
export async function mahsulotlarniServerdanQidirish({ search, page = 1, pageSize = 20, warehouseIds, categoryId, signal }: {
  search: string;
  page?: number;
  pageSize?: number;
  warehouseIds: string[];
  categoryId?: string;
  signal?: AbortSignal;
}) {
  const sahifa = await modifikatsiyalarApi.qidiruvSahifasi({ search, page, pageSize, ...(categoryId ? { categoryId } : {}), signal });
  const qatorlar = sahifa.items.flatMap((qator) => {
    const modification = katalogQidiruvQatoriniMoslash(qator);
    return modification?.id && modification.product?.isActive !== false
      ? [{ item: modifikatsiyaniQoldiqqa(modification, katalogQidiruvQoldigi(qator)), omborlar: katalogOmborQoldiqlari(qator) }]
      : [];
  });
  if (!warehouseIds.length) return [{ warehouseId: "", jami: sahifa.total, qatorlar: qatorlar.map((qator) => qator.item) }];
  if (qatorlar.every((qator) => qator.omborlar)) {
    return warehouseIds.map((warehouseId) => ({
      warehouseId,
      jami: sahifa.total,
      qatorlar: qatorlar.map(({ item, omborlar }) => {
        const quantity = omborlar?.get(warehouseId) ?? 0;
        return { ...item, quantity, balance: quantity };
      }),
    }));
  }
  return omborlarBoyichaQidirish({ search, page, pageSize, warehouseIds, categoryId, signal });
}

// Zaxira (eski backend, `stockByWarehouse` yo'q): har ombor bo'yicha bitta so'rov. Bir ombor xato bersa qolganlari ko'rsatiladi.
async function omborlarBoyichaQidirish({ search, page, pageSize, warehouseIds, categoryId, signal }: {
  search: string;
  page: number;
  pageSize: number;
  warehouseIds: string[];
  categoryId?: string;
  signal?: AbortSignal;
}) {
  const natijalar = await Promise.allSettled(
    (warehouseIds.length ? warehouseIds : [""]).map(async (warehouseId) => {
      const sahifa = await modifikatsiyalarApi.qidiruvSahifasi({ search, page, pageSize, warehouseId: warehouseId || undefined, ...(categoryId ? { categoryId } : {}), signal });
      const qatorlar = sahifa.items.flatMap((qator) => {
        const modification = katalogQidiruvQatoriniMoslash(qator);
        return modification?.id && modification.product?.isActive !== false ? [modifikatsiyaniQoldiqqa(modification, katalogQidiruvQoldigi(qator))] : [];
      });
      return { warehouseId, jami: sahifa.total, qatorlar };
    })
  );
  const tayyorlar = natijalar.flatMap((natija) => (natija.status === "fulfilled" ? [natija.value] : []));
  if (tayyorlar.length === 0) throw (natijalar[0] as PromiseRejectedResult).reason;
  return tayyorlar;
}

// YangiSotuvModal.tsx: ombor qoldig'ida bo'lmasa ham katalogdagi real mahsulot
// modifikatsiyalarini sotuv tanlovida ko'rsatish uchun ishlatiladi.
// To'liq katalog (/catalog/modifications) KASSIR/OMBORCHI uchun 403 (tannarx
// borligi sababli), shuning uchun ular ham ochiq bo'lgan qidiruv endpointi
// ishlatiladi (qoldiq bilan, tannarxsiz).
// Katalog o'zgarmaguncha (modifikatsiyalar massivi o'sha) qayta o'girilmaydi. Natija umumiy: chaqiruvchilar uni o'zgartirmaydi.
const qoldiqTanlovlari = new WeakMap<MahsulotModifikatsiyasi[], QoldiqTanlovi[]>();
export async function katalogModifikatsiyalariniQoldiqTanlovigaOlish(majbur = false, fon = false): Promise<QoldiqTanlovi[]> {
  const modifications = await modifikatsiyalarApi.qidiruv(undefined, majbur, fon);
  const tayyor = qoldiqTanlovlari.get(modifications);
  if (tayyor) return tayyor;

  const natija = modifications
    .filter((modification) => modification.product?.isActive !== false)
    .filter((modification) => {
      // ID'siz yozuvni sotuvga qo'shib bo'lmaydi va boshqa yozuvlar bilan adashib ketadi.
      const idBor = Boolean(modification.id);
      if (!idBor && import.meta.env.DEV) console.warn("Katalog qidiruvida ID'siz yozuv:", modification);
      return idBor;
    })
    .map((modification) => modifikatsiyaniQoldiqqa(modification));
  qoldiqTanlovlari.set(modifications, natija);
  return natija;
}

/** Savdo sahifasi ochilganda katalog fonda oldindan yuklanadi: birinchi "Yangi sotuv" uni (6 000+ tovar, 65 sahifa) kutmaydi.
 * Kesh yangi bo'lsa so'rov ketmaydi; xato jim (oyna ochilganda odatdagidek qayta uriniladi). Yashirin vkladkada ishlamaydi. */
export function katalogniOldindanIsitish() {
  if (typeof document !== "undefined" && document.hidden) return;
  void katalogModifikatsiyalariniQoldiqTanlovigaOlish(false, true).catch(() => undefined);
}

// Sotuvning saqlangan hujjatlari: tasdiqlashda olingan chek nusxasi (RECEIPT) va talab bo'yicha yaratiladigan hisob-faktura (INVOICE).
export type SotuvHujjatiTuri = "RECEIPT" | "INVOICE";

export type SotuvHujjati = {
  id: string;
  type?: SotuvHujjatiTuri | string;
  // Hujjat raqami (CHEK-000007, HF-000001) saqlangan nusxa (`content`) ichida keladi.
  content?: { docNumber?: string } | null;
  docNumber?: string;
  number?: string;
  createdAt?: string;
  createdById?: string | null;
  createdBy?: { fullName?: string | null; name?: string | null } | null;
  user?: { fullName?: string | null } | null;
};

export async function sotuvHujjatlariniOlish(sotuvId: string) {
  const response = await apiClient.get<unknown>(`/sales/${sotuvId}/documents`);
  const raw = response.data as { data?: unknown; items?: unknown } | unknown[];
  const royxat = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray((raw?.data as { items?: unknown } | undefined)?.items)
        ? (raw?.data as { items: unknown[] }).items
        : Array.isArray(raw?.items)
          ? raw.items
          : [];
  return royxat as SotuvHujjati[];
}

export async function sotuvHujjatiYaratish(sotuvId: string, type: SotuvHujjatiTuri) {
  const response = await apiClient.post<SotuvHujjati | ApiEnvelope<SotuvHujjati>>(`/sales/${sotuvId}/documents`, { type });
  return apiData(response.data);
}

// Hujjatning PDF nusxasini yangi oynada ochadi. Backend PDF faylni to'g'ridan-to'g'ri, yoki JSON ichida
// havola (`url`) / base64 sifatida qaytarishi mumkin — ikkalasi ham qo'llab-quvvatlanadi.
export async function sotuvHujjatiPdfOchish(sotuvId: string, hujjatId: string) {
  const response = await apiClient.get<Blob>(`/sales/${sotuvId}/documents/${hujjatId}/pdf`, { responseType: "blob" });
  const blob = response.data;
  if (blob.type.includes("pdf")) {
    window.open(URL.createObjectURL(blob), "_blank", "noopener");
    return;
  }
  let javob: Record<string, unknown> = {};
  try {
    javob = JSON.parse(await blob.text()) as Record<string, unknown>;
  } catch {
    throw new Error("PDF_YOQ");
  }
  const malumot = (javob.data && typeof javob.data === "object" ? javob.data : javob) as Record<string, unknown>;
  const havola = [malumot.url, malumot.pdfUrl, malumot.link].find((qiymat) => typeof qiymat === "string") as string | undefined;
  if (havola) {
    window.open(havola, "_blank", "noopener");
    return;
  }
  const base64 = [malumot.base64, malumot.pdf, malumot.content].find((qiymat) => typeof qiymat === "string") as string | undefined;
  if (!base64) throw new Error("PDF_YOQ");
  const baytlar = Uint8Array.from(atob(base64), (belgi) => belgi.charCodeAt(0));
  window.open(URL.createObjectURL(new Blob([baytlar], { type: "application/pdf" })), "_blank", "noopener");
}
