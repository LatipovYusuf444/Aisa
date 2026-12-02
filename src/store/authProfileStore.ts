import { create } from "zustand";
import { AUTH_SESSION_CHANGED_EVENT, authTokenlarniOlish, type AuthTokenlar } from "@/lib/authTokenStorage";
import { parolniAlmashtirish, profilApi } from "@/api/authProfileApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { tokenRoliniSaqlash } from "@/lib/sessiyaIzolyatsiyasi";
import { MODUL_OCHIQ_HODISASI, type Modul } from "@/lib/modullar";
import type {
  JoriyFoydalanuvchi,
  ParolAlmashtirishMalumoti,
  ProfilYangilashMalumoti,
} from "@/types/tenant";

type AuthProfileState = {
  profil: JoriyFoydalanuvchi | null;
  yuklanmoqda: boolean;
  amalBajarilmoqda: boolean;
  xatolik: string | null;
  muvaffaqiyat: string | null;
  profilniYuklash: () => Promise<void>;
  profilniYangilash: (data: ProfilYangilashMalumoti) => Promise<boolean>;
  parolniYangilash: (data: ParolAlmashtirishMalumoti) => Promise<boolean>;
  xabarlarniTozalash: () => void;
};

export const useAuthProfileStore = create<AuthProfileState>((set) => ({
  profil: null,
  yuklanmoqda: false,
  amalBajarilmoqda: false,
  xatolik: null,
  muvaffaqiyat: null,

  profilniYuklash: async () => {
    set({ yuklanmoqda: true, xatolik: null });
    try {
      const profil = await profilApi.olish();
      tokenRoliniSaqlash(authTokenlarniOlish().accessToken, profil.role);
      set({ profil, yuklanmoqda: false });
    } catch (error) {
      set({ yuklanmoqda: false, xatolik: getApiErrorMessage(error) });
    }
  },

  profilniYangilash: async (data) => {
    set({ amalBajarilmoqda: true, xatolik: null, muvaffaqiyat: null });
    try {
      const profil = await profilApi.yangilash(data);
      set({
        profil,
        amalBajarilmoqda: false,
        muvaffaqiyat: "Profil ma'lumotlari muvaffaqiyatli saqlandi.",
      });
      return true;
    } catch (error) {
      set({
        amalBajarilmoqda: false,
        xatolik: getApiErrorMessage(error),
      });
      return false;
    }
  },

  parolniYangilash: async (data) => {
    set({ amalBajarilmoqda: true, xatolik: null, muvaffaqiyat: null });
    try {
      await parolniAlmashtirish(data);
      set({
        amalBajarilmoqda: false,
        muvaffaqiyat: "Parol muvaffaqiyatli almashtirildi.",
      });
      return true;
    } catch (error) {
      set({
        amalBajarilmoqda: false,
        xatolik: getApiErrorMessage(error),
      });
      return false;
    }
  },

  xabarlarniTozalash: () => set({ xatolik: null, muvaffaqiyat: null }),
}));

// Tarif modullari: biror so'rov 403 errors.tenant.module_disabled qaytarsa (api/axios hodisa chiqaradi), modul menyudan darrov
// yashiriladi va /auth/me qayta o'qiladi (modules faqat kirishda va shu holatda o'qiladi — har sahifada emas). Bir vaqtda kelgan
// bir nechta 403 bitta so'rovni bo'lishadi; profil yuklanish holati (yuklanmoqda) o'zgarmaydi — sahifa "Yuklanmoqda"ga tushmaydi.
// Yangi profil obyekti profilga bog'liq effektlarni qayta ishga tushiradi: fon so'rovlari yana 403 olsa cheksiz aylanmasin — qayta o'qish
// ko'pi bilan 30 soniyada bir marta (modul baribir darrov yashiriladi).
const QAYTA_OQISH_ORALIGI = 30_000;
let modullarSorovi: Promise<void> | null = null;
let oxirgiOqish = 0;
export function modullarniQaytaOqish(ochiqModul?: Modul | null) {
  const { profil } = useAuthProfileStore.getState();
  if (!profil?.workspace) return Promise.resolve();
  if (ochiqModul && Array.isArray(profil.workspace.modules) && profil.workspace.modules.includes(ochiqModul)) {
    useAuthProfileStore.setState({
      profil: { ...profil, workspace: { ...profil.workspace, modules: profil.workspace.modules.filter((modul) => modul !== ochiqModul) } },
    });
  }
  if (modullarSorovi) return modullarSorovi;
  if (Date.now() - oxirgiOqish < QAYTA_OQISH_ORALIGI) return Promise.resolve();
  oxirgiOqish = Date.now();
  const egasi = profil.id;
  modullarSorovi ??= profilApi
    .olish()
    .then((yangi) => {
      // Shu orada boshqa foydalanuvchi kirgan bo'lsa eski javob yozilmaydi.
      if (useAuthProfileStore.getState().profil?.id === egasi && yangi?.id === egasi) useAuthProfileStore.setState({ profil: yangi });
    })
    .catch(() => undefined)
    .finally(() => {
      modullarSorovi = null;
    });
  return modullarSorovi;
}

// Login/logout bo'lganda oldingi foydalanuvchi profili (va roli) xotirada qolmasligi uchun.
if (typeof window !== "undefined") {
  window.addEventListener(MODUL_OCHIQ_HODISASI, (event) => {
    const modul = (event as CustomEvent<Modul | null>).detail;
    void modullarniQaytaOqish(modul);
  });
  let oldingiFoydalanuvchi = authTokenlarniOlish().username;
  window.addEventListener(AUTH_SESSION_CHANGED_EVENT, (event) => {
    const yangiFoydalanuvchi = (event as CustomEvent<AuthTokenlar>).detail.username;
    if (yangiFoydalanuvchi !== oldingiFoydalanuvchi) {
      useAuthProfileStore.setState({ profil: null, xatolik: null, muvaffaqiyat: null });
    }
    oldingiFoydalanuvchi = yangiFoydalanuvchi;
  });
}
