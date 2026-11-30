import apiClient from "./axios";
import { apiData, apiList, type ApiEnvelope, type ApiListEnvelope } from "./response";
import type { MijozObyekti, ObyektMalumoti } from "../types/obyekt";

// Mijoz obyektlari (qurilish joylari) CRUD: /partners/customers/:customerId/obyekts.
// Ko'rish — kassir, omborchi, admin, direktor; yaratish/tahrirlash — kassir, admin, direktor; arxiv/tiklash/o'chirish — admin, direktor.
// Idempotency kaliti ishlatilmaydi: 409 (name_taken, in_use, has_advance) "natija noma'lum" deb kalitni saqlab qo'yardi.
// Mutatsiya javobi xom qator (debt/advance yo'q) — chaqiruvchi ro'yxatni qayta oladi.

const yol = (customerId: string) => `/partners/customers/${encodeURIComponent(customerId)}/obyekts`;
const bittasi = (customerId: string, id: string) => `${yol(customerId)}/${encodeURIComponent(id)}`;

export const obyektlarApi = {
  /** `arxivBilan` — arxivdagilar ham; `fon` — xato toasti chiqmaydi (chaqiruvchi o'zi ko'rsatadi). */
  royxat: async (customerId: string, { arxivBilan = false, fon = false }: { arxivBilan?: boolean; fon?: boolean } = {}) =>
    apiList(
      (
        await apiClient.get<MijozObyekti[] | ApiListEnvelope<MijozObyekti>>(yol(customerId), {
          ...(arxivBilan ? { params: { includeArchived: true } } : {}),
          ...(fon ? { xatoniYashirish: true } : {}),
        })
      ).data,
    ),
  yaratish: async (customerId: string, data: ObyektMalumoti) =>
    apiData((await apiClient.post<MijozObyekti | ApiEnvelope<MijozObyekti>>(yol(customerId), data)).data),
  yangilash: async (customerId: string, id: string, data: Partial<ObyektMalumoti>) =>
    apiData((await apiClient.patch<MijozObyekti | ApiEnvelope<MijozObyekti>>(bittasi(customerId, id), data)).data),
  arxivlash: async (customerId: string, id: string) =>
    apiData((await apiClient.post<MijozObyekti | ApiEnvelope<MijozObyekti>>(`${bittasi(customerId, id)}/archive`)).data),
  tiklash: async (customerId: string, id: string) =>
    apiData((await apiClient.post<MijozObyekti | ApiEnvelope<MijozObyekti>>(`${bittasi(customerId, id)}/restore`)).data),
  ochirish: async (customerId: string, id: string) =>
    apiData((await apiClient.delete<MijozObyekti | ApiEnvelope<MijozObyekti>>(bittasi(customerId, id))).data),
};
