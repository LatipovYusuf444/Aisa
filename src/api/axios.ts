import axios, { type InternalAxiosRequestConfig } from "axios";
import { apiXatosiniYozish } from "@/lib/maydonXatolari";
import { API_BASE_URL } from "./apiConfig";
import { accessTokenniAjratish, accessTokenniYangilash, getApiErrorMessage } from "./sozlamalarApi";
import { ogohlantirishXatosimi } from "./hujjatOgohlantirishi";
import { shubhaliValyutaXatosimi } from "./valyutaShubhasi";
import { apiTiliniOlish } from "./apiLanguage";
import {
  accessTokenniSaqlash,
  authSessiyaYaroqli,
  authTokenlarniOlish,
  authTokenlarniTozalash,
} from "@/lib/authTokenStorage";
import { muvaffaqiyatXabari, xatolikXabari } from "@/lib/toast";
import { toast } from "sonner";
import { negativeStockMessages } from "@/lib/negativeStock";
import { kursFarqiMatni, kursFarqiOgohlantirishlari } from "@/lib/qolKurs";
import { blobXatosiniOqish } from "@/lib/blobXatosi";
import { muvaffaqiyatKaliti } from "@/lib/muvaffaqiyatToasti";
import { tokenSavdoVakiliniki } from "@/lib/sessiyaIzolyatsiyasi";
import { MODUL_OCHIQ_HODISASI, modulOchiqXatosi } from "@/lib/modullar";
import i18n from "i18next";

// Toast ko'rsatilmaydigan yo'llar: auth oqimi (o'zi navigatsiya qiladi),
// bildirishnoma o'qilgan deb belgilash va chat/support xabar yuborish
// (fon jarayoni yoki o'z UI-tasdig'i bor harakatlar, alohida toast shart emas).
// "/reports/discounts" — sahifa xatoni o'zi ko'rsatadi va backendda endpoint bo'lmasa (404) zaxira hisobga o'tadi.
// "/bulk-delete": belgilanganlarni o'chirish natijasini ("3 ta yozuv o'chirildi" / topilmadi) sahifaning o'zi xabar qiladi.
const TOAST_ISTISNOLARI = ["/auth/login", "/auth/refresh", "/auth/logout", "/notifications", "/chat/", "/support/messages", "/reports/discounts", "/opening-debt", "/opening-credits", "/bulk-delete"];

function toastKerakmi(url?: string) {
  if (!url) return true;
  return !TOAST_ISTISNOLARI.some((yol) => url.includes(yol));
}

// KASSIR/OMBORCHI uchun ba'zi to'liq ro'yxatlar (xodimlar, filiallar,
// kompaniyalar, to'liq mahsulot katalogi) backendda 403 qaytaradi — bu
// funksionallik, xatolik emas (frontend bo'sh ro'yxat sifatida qabul
// qiladi), shuning uchun bunday holatda xatolik toasti chiqarilmaydi.
const ROL_CHEKLANGAN_TOLIQ_ROYXATLAR = [
  "/accounts/users",
  "/organization/branches",
  "/organization/company",
  "/catalog/modifications",
];

function rolCheklanganRoyxat403Mi(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return false;
  if (error.config?.method?.toLowerCase() !== "get") return false;
  const yol = (error.config.url ?? "").split("?")[0];
  return ROL_CHEKLANGAN_TOLIQ_ROYXATLAR.includes(yol);
}

// Kassa fonda o'qiydigan sozlama (narx turlari): o'qib bo'lmasa (masalan, rolga ruxsat yo'q) kassa avvalgidek ishlaydi,
// shuning uchun bu GET xatosi har sahifada qizil xabar chiqarmaydi.
const FON_SOZLAMA_YOLLARI = ["/settings/sales", "/settings/period-close"];

function fonSozlamaXatosiMi(error: unknown) {
  if (!axios.isAxiosError(error) || error.config?.method?.toLowerCase() !== "get") return false;
  const yol = (error.config.url ?? "").split("?")[0];
  return FON_SOZLAMA_YOLLARI.includes(yol);
}

// Fon (yordamchi) so'rovlar uchun: `xatoniYashirish: true` bo'lsa, xato bo'lganda qizil toast chiqarilmaydi
// (masalan, ro'yxatdagi nomlarni to'ldirish uchun id bo'yicha olinadigan mijoz o'chirilgan bo'lsa).
declare module "axios" {
  interface AxiosRequestConfig {
    xatoniYashirish?: boolean;
    /** Sahifa o'zining aniqroq muvaffaqiyat xabarini ko'rsatadi: umumiy "Saqlandi/Yaratildi" toasti chiqmaydi (xato toasti qoladi). */
    muvaffaqiyatniYashirish?: boolean;
  }
}

export { API_BASE_URL };

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  timeout: 30_000,
});

type QaytaUriniladiganSorov = InternalAxiosRequestConfig & {
  _qaytaUrinildi?: boolean;
};

let tokenYangilashSorovi: Promise<string> | null = null;

/**
 * Access tokenni refresh token bilan yangilaydi. Bir vaqtda bir nechta chaqiruv (401 olgan so'rovlar, jonli oqim) bitta
 * refresh so'rovini bo'lishadi — refresh token ikki marta ishlatilmaydi. Muvaffaqiyatsiz bo'lsa xato tashlaydi (chaqiruvchi hal qiladi).
 */
export function accessTokenniQaytaOlish(refreshToken: string): Promise<string> {
  tokenYangilashSorovi ??= accessTokenniYangilash(refreshToken)
    .then((response) => {
      const accessToken = accessTokenniAjratish(response);
      if (!accessToken) throw new Error("Backend refresh token javobida access token qaytmadi.");
      return accessToken;
    })
    .finally(() => {
      tokenYangilashSorovi = null;
    });
  return tokenYangilashSorovi;
}

apiClient.interceptors.request.use((config) => {
  const authHolati = authTokenlarniOlish();
  const accessToken = authHolati.accessToken;

  if (accessToken && !authSessiyaYaroqli(authHolati)) {
    authTokenlarniTozalash();
    window.location.assign("/login");
    return config;
  }

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  config.headers["x-lang"] = apiTiliniOlish();

  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    for (const message of negativeStockMessages(response.data, response.config.url ?? "", response.config.method, apiTiliniOlish())) {
      const options = { id: message.text, duration: 12_000 };
      if (message.kind === "warning") toast.warning(message.text, options);
      else toast.success(message.text, options);
    }
    // Savdo qo'lda kursi bugungidan 5% dan ko'p farq qilsa (POST/PATCH /sales, confirm): sariq ogohlantirish, saqlash baribir o'tgan.
    for (const foiz of kursFarqiOgohlantirishlari(response.data, response.config.url ?? "", response.config.method)) {
      const matn = kursFarqiMatni(foiz, apiTiliniOlish());
      toast.warning(matn, { id: `kurs-farqi:${foiz}`, duration: 12_000 });
    }
    const toastKaliti = muvaffaqiyatKaliti(response.config.method, response.config.url);
    if (toastKaliti && toastKerakmi(response.config.url) && !response.config.muvaffaqiyatniYashirish) {
      muvaffaqiyatXabari(i18n.t(`common:toast.${toastKaliti}`));
    }
    return response;
  },
  async (error: unknown) => {
    // Excel/PDF yuklashda (responseType: "blob") xato tanasi ham Blob bo'ladi: backend xabari yo'qolmasligi uchun JSON'ga o'giramiz.
    if (axios.isAxiosError(error) && error.response) error.response.data = await blobXatosiniOqish(error.response.data);
    // Forma maydon xatolari uchun: store xatoni matnga aylantirsa ham javob tanasi saqlanadi (lib/maydonXatolari).
    if (axios.isAxiosError(error) && error.response) apiXatosiniYozish(error.response.data, error.config?.url, error.config?.method);
    // 403 errors.tenant.module_disabled — modul tarifga kirmaydi: toast o'rniga modul menyudan yashiriladi, /auth/me qayta o'qiladi va
    // shu modul sahifasida "Tarifingizga kirmaydi" ko'rinadi (store/authProfileStore, Components/common/ModulDarvozasi).
    const ochiqModul = axios.isAxiosError(error) ? modulOchiqXatosi(error.response?.status, error.response?.data) : null;
    if (ochiqModul && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(MODUL_OCHIQ_HODISASI, { detail: ochiqModul.modul }));
    if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) {
      // 409 before_stock_take va 400 suspicious_currency — xato emas, "Davom etasizmi?" / "Valyuta to'g'rimi?" so'rovi:
      // toast o'rniga tasdiqlash oynasi chiqadi (api/hujjatOgohlantirishi, api/valyutaShubhasi).
      // Bekor qilingan so'rov (AbortController) xato emas — toast chiqmaydi.
      if (axios.isAxiosError(error) && !axios.isCancel(error) && toastKerakmi(error.config?.url) && !ochiqModul && !rolCheklanganRoyxat403Mi(error) && !fonSozlamaXatosiMi(error) && !ogohlantirishXatosimi(error) && !shubhaliValyutaXatosimi(error) && !error.config?.xatoniYashirish) {
        xatolikXabari(getApiErrorMessage(error));
      }
      return Promise.reject(error);
    }

    const aslSorov = error.config as QaytaUriniladiganSorov;
    const authHolati = authTokenlarniOlish();

    if (
      aslSorov._qaytaUrinildi ||
      aslSorov.url?.includes("/auth/login") ||
      aslSorov.url?.includes("/auth/refresh") ||
      tokenSavdoVakiliniki(authHolati.accessToken) ||
      !authSessiyaYaroqli(authHolati) ||
      !authHolati.refreshToken
    ) {
      authTokenlarniTozalash();
      window.location.assign("/login");
      return Promise.reject(error);
    }

    aslSorov._qaytaUrinildi = true;

    try {
      const yangiAccessToken = await accessTokenniQaytaOlish(authHolati.refreshToken);
      accessTokenniSaqlash(yangiAccessToken);
      aslSorov.headers.Authorization = `Bearer ${yangiAccessToken}`;
      aslSorov.headers["x-lang"] = apiTiliniOlish();

      return apiClient(aslSorov);
    } catch (refreshXatosi) {
      authTokenlarniTozalash();
      window.location.assign("/login");
      return Promise.reject(refreshXatosi);
    }
  }
);

export default apiClient;
