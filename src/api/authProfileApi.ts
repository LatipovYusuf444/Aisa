import apiClient from "./axios";
import { apiData, type ApiEnvelope } from "./response";
import type {
  JoriyFoydalanuvchi,
  ParolAlmashtirishMalumoti,
  ProfilYangilashMalumoti,
} from "@/types/tenant";

// Sozlamalar/ShaxsiyProfil.tsx: joriy foydalanuvchining real profil ma'lumotlari.
export const profilApi = {
  olish: async () => {
    const response = await apiClient.get<JoriyFoydalanuvchi | ApiEnvelope<JoriyFoydalanuvchi>>(
      "/auth/me"
    );

    return apiData(response.data);
  },
  yangilash: async (data: ProfilYangilashMalumoti, sozlama?: { muvaffaqiyatniYashirish?: boolean }) => {
    const response = await apiClient.patch<JoriyFoydalanuvchi | ApiEnvelope<JoriyFoydalanuvchi>>(
      "/auth/me",
      data,
      sozlama
    );

    return apiData(response.data);
  },
  /**
   * Xodimni do'kon botiga ulash: POST /auth/me/telegram-link → { code, expiresAt, deepLink } (kod 7 kun, bir martalik).
   * `deepLink` — https://t.me/<bot>?start=<kod>; do'konda bot sozlanmagan bo'lsa null.
   */
  telegramHavola: async (): Promise<{ code: string; expiresAt: string | null; deepLink: string | null }> => {
    const javob = apiData((await apiClient.post<unknown>("/auth/me/telegram-link", undefined, { muvaffaqiyatniYashirish: true })).data as Record<string, unknown>) as Record<string, unknown>;
    return {
      code: String(javob.code ?? ""),
      expiresAt: typeof javob.expiresAt === "string" ? javob.expiresAt : null,
      deepLink: typeof javob.deepLink === "string" && javob.deepLink ? javob.deepLink : null,
    };
  },
};

// Sozlamalar/Xavsizlik.tsx: eski parolni tekshirtirib, yangi parol o'rnatadi.
export async function parolniAlmashtirish(data: ParolAlmashtirishMalumoti) {
  return (await apiClient.post("/auth/change-password", data)).data;
}
