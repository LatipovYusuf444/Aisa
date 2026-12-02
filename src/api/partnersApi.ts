import apiClient from "./axios";
import { apiData, apiList, type ApiEnvelope, type ApiListEnvelope } from "./response";
import { kopOchirishTanasi } from "../lib/kopTanlov";
import { mijozlarRoyxati } from "./mijozlarRoyxati";
import { mijozEksportParametrlari, qidiruvParametri, type MijozEksportFiltri } from "../lib/hamkorEksport";
import type {
  Mijoz,
  MijozKompaniyasi,
  MijozKompaniyasiMalumoti,
  MijozMalumoti,
  YetkazibBeruvchi,
  YetkazibBeruvchiMalumoti,
} from "@/types/partner";

// Ro'yxatni Excel'ga eksport (GET .../export): .xlsx blob (Content-Disposition: attachment), sahifalashsiz — barcha mos qatorlar.
// 400 errors.partners.export_row_limit_exceeded (20 000 dan ko'p) va boshqa xatolar tugmaning o'zida ko'rsatiladi (toast ikki marta chiqmasin).
async function excelEksport(yol: string, params?: Record<string, string | boolean>) {
  const response = await apiClient.get<Blob>(yol, { params, responseType: "blob", xatoniYashirish: true, timeout: 120_000 });
  return { blob: response.data, contentDisposition: String(response.headers["content-disposition"] ?? "") };
}

// Mijozlar sahifasi: jismoniy mijozlar to'liq CRUD.
export const mijozlarApi = {
  // Bir vaqtdagi bir xil so'rovlar bitta bo'ladi (kesh yo'q — balans doim yangi).
  royxat: () => mijozlarRoyxati<Mijoz>(),
  // `fon` — yordamchi so'rov (nomlarni to'ldirish, hisobni o'qish): mijoz topilmasa (404) xato toasti chiqmaydi, chaqiruvchi xatoni o'zi hal qiladi.
  olish: async (id: string, fon = false) =>
    apiData(
      (await apiClient.get<Mijoz | ApiEnvelope<Mijoz>>(`/partners/customers/${id}`, fon ? { xatoniYashirish: true } : undefined)).data
    ),
  yaratish: async (data: MijozMalumoti) =>
    apiData((await apiClient.post<Mijoz | ApiEnvelope<Mijoz>>("/partners/customers", data)).data),
  yangilash: async (id: string, data: Partial<MijozMalumoti>) =>
    apiData((await apiClient.patch<Mijoz | ApiEnvelope<Mijoz>>(`/partners/customers/${id}`, data)).data),
  ochirish: async (id: string) =>
    apiData((await apiClient.delete<Mijoz | ApiEnvelope<Mijoz>>(`/partners/customers/${id}`)).data),
  // Belgilanganlarni birdaniga o'chirish (ADMIN, DIRECTOR): 1–500 ta id; 404 da hech narsa o'chmaydi, tanada `ids` — topilmaganlar.
  // Xato toasti chiqmaydi — sahifa o'zi tushunarli xabar beradi va ro'yxatni yangilaydi.
  kopOchirish: async (ids: readonly string[]) =>
    (await apiClient.post<unknown>("/partners/customers/bulk-delete", kopOchirishTanasi(ids), { xatoniYashirish: true })).data,
  // Ekrandagi filtr bilan (lib/hamkorEksport): search, onlyDebtors, telegram; withDebt — faqat Qarz UZS / Qarz USD ustunlari.
  eksport: (filtr: MijozEksportFiltri = {}) => excelEksport("/partners/customers/export", mijozEksportParametrlari(filtr)),
};

// Mijozlar sahifasi: mijoz kompaniyalari to'liq CRUD.
export const mijozKompaniyalariApi = {
  royxat: async () =>
    apiList(
      (
        await apiClient.get<MijozKompaniyasi[] | ApiListEnvelope<MijozKompaniyasi>>(
          "/partners/client-companies"
        )
      ).data
    ),
  // `fon` — yordamchi so'rov: kompaniya topilmasa (404) xato toasti chiqmaydi, chaqiruvchi xatoni o'zi hal qiladi.
  olish: async (id: string, fon = false) =>
    apiData(
      (
        await apiClient.get<MijozKompaniyasi | ApiEnvelope<MijozKompaniyasi>>(
          `/partners/client-companies/${id}`,
          fon ? { xatoniYashirish: true } : undefined
        )
      ).data
    ),
  yaratish: async (data: MijozKompaniyasiMalumoti) =>
    apiData((await apiClient.post<MijozKompaniyasi | ApiEnvelope<MijozKompaniyasi>>("/partners/client-companies", data)).data),
  yangilash: async (id: string, data: Partial<MijozKompaniyasiMalumoti>) =>
    apiData((await apiClient.patch<MijozKompaniyasi | ApiEnvelope<MijozKompaniyasi>>(`/partners/client-companies/${id}`, data)).data),
  ochirish: async (id: string) =>
    apiData(
      (
        await apiClient.delete<MijozKompaniyasi | ApiEnvelope<MijozKompaniyasi>>(
          `/partners/client-companies/${id}`
        )
      ).data
    ),
  // Qarz UZS/USD — o'zaro hisob-kitob yakuniy qoldig'i (musbat: ular bizga qarz). Query yo'q.
  // search — ekrandagi qidiruv (nomi, STIR, telefon); bo'sh bo'lsa hamma qator.
  eksport: (qidiruv?: string) => excelEksport("/partners/client-companies/export", qidiruvParametri(qidiruv)),
};

// Mijozlar sahifasi: yetkazib beruvchilar to'liq CRUD.
export const yetkazibBeruvchilarApi = {
  royxat: async () =>
    apiList(
      (
        await apiClient.get<YetkazibBeruvchi[] | ApiListEnvelope<YetkazibBeruvchi>>(
          "/partners/suppliers"
        )
      ).data
    ),
  // `fon` — yordamchi so'rov (masalan, Telegram holatini qayta o'qish): xato toasti chiqmaydi, chaqiruvchi o'zi hal qiladi.
  olish: async (id: string, fon = false) =>
    apiData(
      (await apiClient.get<YetkazibBeruvchi | ApiEnvelope<YetkazibBeruvchi>>(`/partners/suppliers/${id}`, fon ? { xatoniYashirish: true } : undefined))
        .data
    ),
  yaratish: async (data: YetkazibBeruvchiMalumoti) =>
    apiData((await apiClient.post<YetkazibBeruvchi | ApiEnvelope<YetkazibBeruvchi>>("/partners/suppliers", data)).data),
  yangilash: async (id: string, data: Partial<YetkazibBeruvchiMalumoti>) =>
    apiData((await apiClient.patch<YetkazibBeruvchi | ApiEnvelope<YetkazibBeruvchi>>(`/partners/suppliers/${id}`, data)).data),
  ochirish: async (id: string) =>
    apiData(
      (
        await apiClient.delete<YetkazibBeruvchi | ApiEnvelope<YetkazibBeruvchi>>(
          `/partners/suppliers/${id}`
        )
      ).data
    ),
  // Qarz UZS/USD — o'zaro hisob-kitob yakuniy qoldig'i (manfiy: biz ularga qarzmiz). Query yo'q.
  // search — ekrandagi qidiruv (nomi, telefon); bo'sh bo'lsa hamma qator.
  eksport: (qidiruv?: string) => excelEksport("/partners/suppliers/export", qidiruvParametri(qidiruv)),
};
