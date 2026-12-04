import axios from "axios";
import apiClient from "./axios";
import { apiData, apiList, ruxsatsizBulsaBosh, sahifaJavobi, type ApiEnvelope, type ApiListEnvelope } from "./response";
import { katalogQidiruvQatoriniMoslash, katalogQidiruvYuklagich, type KatalogQidiruvQatori } from "./catalogSearch";
import { authTokenlarniOlish } from "@/lib/authTokenStorage";
import { sessiyaEgasi } from "@/lib/sessiyaIzolyatsiyasi";
import { xatolikXabari } from "@/lib/toast";
import { getApiErrorMessage } from "./sozlamalarApi";
import { useValyutaStore } from "@/lib/valyuta";
import { birliklarniMoslash, birliklarTanasi, type TovarBirligi } from "@/lib/kopBirlik";
import { apiTiliniOlish } from "./apiLanguage";
import { malumotnomaKeshiniTozalash, malumotnomaniOlish, ozgartirishdanKeyinTozalash } from "@/lib/malumotnomaKeshi";
import { TOLIQ_KATALOG_GURUHI, toliqKatalogniEskirtiradimi, toliqMahsulotlar, toliqModifikatsiyalar } from "./toliqKatalog";
// Sahifalardagi "Yangilash" tugmalari uchun: umumiy keshni chetlab, serverdan yangisini olish.
export { toliqKatalogniTozalash } from "./toliqKatalog";
import { kopOchirishTanasi } from "@/lib/kopTanlov";
import type {
  Kategoriya,
  KategoriyaMalumoti,
  Mahsulot,
  MahsulotExportFiltrlari,
  MahsulotImportNatijasi,
  MahsulotMalumoti,
  MahsulotModifikatsiyasi,
  ModifikatsiyaMalumoti,
  NarxMalumoti,
  MahsulotNarxi,
  OlchovBirligi,
  OlchovBirligiMalumoti,
  StandardUnit,
} from "@/types/catalog";



// Swagger’da qaytarish uchun alohida POST /sales/{id}/return yo‘qligini avvalgi tekshiruv ham ko‘rsatgan edi




// Ombor/YangiKirimModal.tsx: hujjatga fayl biriktirish uchun real rasm/fayl yuklash.
export const mediaApi = {
  yuklash: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<
      { id: string; imageUrl: string } | ApiEnvelope<{ id: string; imageUrl: string }>
    >("/catalog/media", formData);
    const natija = apiData(response.data);
    // Backend to'liq "/api/v1/..." yo'l qaytaradi, apiClient esa bazaviy manzilida
    // "/api/v1" ni allaqachon o'z ichiga oladi — takrorlanmasligi uchun kesib olinadi.
    return { ...natija, imageUrl: natija.imageUrl.replace(/^\/api\/v1/, "") };
  },
};

// Mahsulotlar sahifasi: Swagger catalog/categories to'liq CRUD.
export const kategoriyalarApi = {
  // `jim` — fon rejimi (masalan, headerdagi filtr): xato bo'lsa qizil toast chiqmaydi.
  royxat: async (jim = false) => {
    const response = await apiClient.get<Kategoriya[] | ApiListEnvelope<Kategoriya>>(
      "/catalog/categories",
      jim ? { xatoniYashirish: true } : undefined
    );
    return apiList(response.data);
  },
  olish: async (id: string) =>
    apiData((await apiClient.get<Kategoriya | ApiEnvelope<Kategoriya>>(`/catalog/categories/${id}`)).data),
  yaratish: async (data: KategoriyaMalumoti) =>
    apiData((await apiClient.post<Kategoriya | ApiEnvelope<Kategoriya>>("/catalog/categories", data)).data),
  yangilash: async (id: string, data: Partial<KategoriyaMalumoti>) =>
    apiData(
      (await apiClient.patch<Kategoriya | ApiEnvelope<Kategoriya>>(
        `/catalog/categories/${id}`,
        data
      )).data
    ),
  ochirish: async (id: string) =>
    apiData((await apiClient.delete<Kategoriya | ApiEnvelope<Kategoriya>>(`/catalog/categories/${id}`)).data),
};

// Mahsulotlar sahifasi: Swagger catalog/units to'liq CRUD.
export async function getStandardUnits() {
  const response = await apiClient.get<StandardUnit[] | ApiListEnvelope<StandardUnit>>(
    "/catalog/units/standard"
  );
  return apiList(response.data);
}

export const birliklarApi = {
  royxat: () => malumotnomaniOlish("birliklar", "royxat", async () => {
    const response = await apiClient.get<OlchovBirligi[] | ApiListEnvelope<OlchovBirligi>>(
      "/catalog/units"
    );
    return apiList(response.data);
  }),
  olish: async (id: string) =>
    apiData((await apiClient.get<OlchovBirligi | ApiEnvelope<OlchovBirligi>>(`/catalog/units/${id}`)).data),
  yaratish: (data: OlchovBirligiMalumoti) =>
    ozgartirishdanKeyinTozalash("birliklar", async () =>
      apiData((await apiClient.post<OlchovBirligi | ApiEnvelope<OlchovBirligi>>("/catalog/units", data)).data)),
  yangilash: (id: string, data: Partial<OlchovBirligiMalumoti>) =>
    ozgartirishdanKeyinTozalash("birliklar", async () =>
      apiData(
        (await apiClient.patch<OlchovBirligi | ApiEnvelope<OlchovBirligi>>(
          `/catalog/units/${id}`,
          data
        )).data
      )),
  ochirish: (id: string) =>
    ozgartirishdanKeyinTozalash("birliklar", async () =>
      apiData((await apiClient.delete<OlchovBirligi | ApiEnvelope<OlchovBirligi>>(`/catalog/units/${id}`)).data)),
};

// Tovar birliklari (pochka, qop, korobka): koeffitsient bilan qo'shimcha birliklar. PUT ro'yxatni to'liq almashtiradi (ADMIN, DIRECTOR).
export const mahsulotBirliklariApi = {
  olish: async (productId: string): Promise<TovarBirligi[]> => {
    const response = await apiClient.get<unknown>(`/catalog/products/${productId}/units`);
    return birliklarniMoslash(apiList(response.data as TovarBirligi[] | ApiListEnvelope<TovarBirligi>));
  },
  saqlash: async (productId: string, birliklar: readonly TovarBirligi[]): Promise<TovarBirligi[]> => {
    const response = await apiClient.put<unknown>(`/catalog/products/${productId}/units`, birliklarTanasi(birliklar));
    // Inventarizatsiyadagi birliklar keshi (useTovarBirliklari) eski koeffitsient bilan qolmasin.
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("tovar-birliklari:ozgardi", { detail: productId }));
    return birliklarniMoslash(apiList(response.data as TovarBirligi[] | ApiListEnvelope<TovarBirligi>));
  },
};

// Mahsulotlar sahifasi: Swagger catalog/products to'liq CRUD.
export const mahsulotlarApi = {
  // Umumiy 1 daqiqalik kesh (toliqKatalog.ts): mahsulot o'zgarsa interceptor tozalaydi.
  royxat: () => toliqMahsulotlar<Mahsulot>(),
  olish: async (id: string) =>
    apiData((await apiClient.get<Mahsulot | ApiEnvelope<Mahsulot>>(`/catalog/products/${id}`)).data),
  yaratish: async (data: MahsulotMalumoti) =>
    apiData((await apiClient.post<Mahsulot | ApiEnvelope<Mahsulot>>("/catalog/products", data)).data),
  yangilash: async (id: string, data: Partial<MahsulotMalumoti>) =>
    apiData(
      (await apiClient.patch<Mahsulot | ApiEnvelope<Mahsulot>>(
        `/catalog/products/${id}`,
        data
      )).data
    ),
  ochirish: async (id: string) =>
    apiData((await apiClient.delete<Mahsulot | ApiEnvelope<Mahsulot>>(`/catalog/products/${id}`)).data),
  // Belgilanganlarni birdaniga o'chirish (ADMIN, DIRECTOR): 1–500 ta id, modifikatsiyalari ham o'chadi; 404 da hech narsa o'chmaydi.
  kopOchirish: async (ids: readonly string[]) =>
    (await apiClient.post<unknown>("/catalog/products/bulk-delete", kopOchirishTanasi(ids), { xatoniYashirish: true })).data,
  importQilish: async (file: File, dryRun = false) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<
      MahsulotImportNatijasi | ApiEnvelope<MahsulotImportNatijasi>
    >("/catalog/products/import", formData, {
      params: dryRun ? { dryRun: true } : undefined,
      // apiClient bazaviy "Content-Type: application/json" headerini o'zida saqlaydi.
      // Buni shu so'rovda bekor qilmasak, axios FormData'ni multipart o'rniga
      // JSON'ga aylantirib yuboradi (backend "Bad request" bilan javob beradi).
      headers: { "Content-Type": null },
      // Dry-run hech narsa saqlamaydi — umumiy "Muvaffaqiyatli saqlandi" toasti chiqmasin (natija oynaning o'zida).
      muvaffaqiyatniYashirish: dryRun,
    });
    return apiData(response.data);
  },
  importShabloniniOlish: async () => {
    const response = await apiClient.get<Blob>("/catalog/products/import/template", {
      responseType: "blob",
    });
    return {
      blob: response.data,
      contentDisposition: String(response.headers["content-disposition"] ?? ""),
    };
  },
  exportQilish: async (filters?: MahsulotExportFiltrlari) => {
    const response = await apiClient.get<Blob>("/catalog/products/export", {
      params: filters,
      responseType: "blob",
    });
    return {
      blob: response.data,
      contentDisposition: String(response.headers["content-disposition"] ?? ""),
    };
  },
};

// Mahsulot tafsiloti: modifikatsiyalar CRUD va alohida narx endpointlari.
const katalogYuklagich = katalogQidiruvYuklagich(async (q, page, fon) => {
  const response = await apiClient.get<unknown>("/catalog/modifications/search", {
    params: { page, pageSize: 100, ...(q ? { search: q } : {}) },
    // Fondagi yangilash/oldindan isitish xatosi toast bo'lib chiqmaydi (eski nusxa ishlatilaveradi, keyingi ochilishda qayta uriniladi).
    ...(fon ? { xatoniYashirish: true } : {}),
  });
  return sahifaJavobi<KatalogQidiruvQatori>(response.data, page, 100);
}, Date.now, (error) => {
  // axios interceptoridagi qoida bilan bir xil: faqat server/tarmoq xatosi; bekor qilingan so'rov va 401 (sessiya tugadi — login sahifasiga
  // o'tiladi) toastsiz.
  if (axios.isAxiosError(error) && !axios.isCancel(error) && error.response?.status !== 401) xatolikXabari(getApiErrorMessage(error));
});
let katalogSessiyasi = "";

// Savdo katalogi (nom, narx, birliklar; qoldiq miqdori undan olinmaydi — u har doim stock-balance dan keladi):
// - narx/mahsulot/birlik (/catalog/), valyuta kursi va sozlamalar (/settings/), kirim (tannarx) o'zgarsa — QATTIQ: eski narx hech qachon berilmaydi;
// - boshqa ombor hujjatlari va ishlab chiqarish (/inventory/..., /production/) — YUMSHOQ: keyingi ochilishda eski nusxa darhol, yangisi fonda.
// O'zgartirish xato bilan tugasa ham (qisman bajarilgan bo'lishi mumkin) shunday qilinadi.
function katalogKeshiniYangilash(config?: { method?: string; url?: string }) {
  if (!toliqKatalogniEskirtiradimi(config)) return;
  malumotnomaKeshiniTozalash(TOLIQ_KATALOG_GURUHI);
  const yol = config?.url ?? "";
  if (["/catalog/", "/settings/", "/inventory/purchases"].some((prefix) => yol.startsWith(prefix))) katalogYuklagich.tozalash();
  else katalogYuklagich.eskirtirish();
}
apiClient.interceptors.response.use(
  (response) => {
    katalogKeshiniYangilash(response.config);
    return response;
  },
  (error: unknown) => {
    katalogKeshiniYangilash((error as { config?: { method?: string; url?: string } } | null)?.config);
    return Promise.reject(error);
  },
);

/** Savdo katalogi fonda yangilanganda (eski nusxa almashtirilganda) chaqiriladi. */
export function katalogYangilanishigaObuna(tinglovchi: () => void) {
  return katalogYuklagich.obuna((q) => { if (q === "") tinglovchi(); });
}

// Xom katalog massivi o'zgarmaguncha (kesh yangilanmaguncha) qayta moslanmaydi: 6 000+ qatorni har ochilishda qayta o'girish
// bir necha yuz ms brauzerni band qilardi. Natija umumiy — chaqiruvchilar uni o'zgartirmaydi (faqat map/filter/find).
const moslanganlar = new WeakMap<KatalogQidiruvQatori[], MahsulotModifikatsiyasi[]>();
function moslanganKatalog(xom: KatalogQidiruvQatori[]) {
  const tayyor = moslanganlar.get(xom);
  if (tayyor) return tayyor;
  const modifikatsiyalar = xom
    .map(katalogQidiruvQatoriniMoslash)
    .filter((item): item is MahsulotModifikatsiyasi => item !== null);
  const natija = Array.from(new Map(modifikatsiyalar.map((item) => [item.id, item])).values());
  moslanganlar.set(xom, natija);
  return natija;
}

export const modifikatsiyalarApi = {
  // Barcha mahsulotlar variantlari narx va mahsulot bilan bitta so'rovda —
  // har bir mahsulot uchun alohida royxat() chaqirishning (N+1) o'rniga.
  // KASSIR/OMBORCHI uchun (tannarx borligi sababli) 403 qaytaradi — bo'sh
  // ro'yxat sifatida qabul qilinadi, sahifa yiqilib qolmasligi uchun.
  barchasi: async (productIds?: string[]) => ruxsatsizBulsaBosh(async () => {
    // Hamma variantlar umumiy keshdan (Mahsulotlar, Ombor qoldig'i, Monitoring, Hisobotlar bir-birining natijasini ishlatadi).
    if (!productIds?.length) return toliqModifikatsiyalar<MahsulotModifikatsiyasi>();
    const response = await apiClient.get<
      MahsulotModifikatsiyasi[] | ApiListEnvelope<MahsulotModifikatsiyasi>
    >("/catalog/modifications", {
      params: { productIds: productIds.join(",") },
    });
    return apiList(response.data);
  }),
  // Savdo (POS) uchun: KASSIR/OMBORCHI ham foydalanadigan, tannarxsiz va
  // qoldiq bilan qaytaradigan qidiruv endpointi — to'liq katalog (barchasi())
  // o'rniga ishlatiladi, chunki u rol bo'yicha yopiq.
  qidiruv: async (q?: string, majbur = false, fon = false) => {
    // Kalit — do'kon + foydalanuvchi + til + amaldagi kurs (token emas): token yangilanganda katalog qayta yuklanmaydi; boshqa do'kon,
    // foydalanuvchi yoki yangi kurs (so'mdagi narx kursdan hisoblanadi — boshqa qurilmada o'zgargan bo'lsa ham) bo'lsa eski nusxa tashlanadi.
    const tokenlar = authTokenlarniOlish();
    const valyuta = useValyutaStore.getState();
    const sessiya = tokenlar.accessToken
      ? `${sessiyaEgasi(tokenlar.accessToken, tokenlar.username ?? "")}:${apiTiliniOlish()}:${valyuta.kursBor ? valyuta.kurs : 0}`
      : "";
    if (sessiya !== katalogSessiyasi) {
      katalogYuklagich.tozalash();
      katalogSessiyasi = sessiya;
    }
    return moslanganKatalog(await katalogYuklagich.olish(q, majbur, fon));
  },
  /**
   * Butun savdo katalogi — faqat allaqachon keshda turgan yangi (60 s dan yosh) nusxa bo'lsa, aks holda `null`. Hech narsa yuklamaydi:
   * yordamchi ma'lumot (masalan tovar birliklari) uchun katalog bor bo'lsa ishlatiladi, yo'q bo'lsa butun katalog yuklatib yuborilmaydi.
   */
  keshdagiKatalog: (): MahsulotModifikatsiyasi[] | null => {
    const tokenlar = authTokenlarniOlish();
    const valyuta = useValyutaStore.getState();
    const sessiya = tokenlar.accessToken
      ? `${sessiyaEgasi(tokenlar.accessToken, tokenlar.username ?? "")}:${apiTiliniOlish()}:${valyuta.kursBor ? valyuta.kurs : 0}`
      : "";
    if (sessiya !== katalogSessiyasi) return null;
    const xom = katalogYuklagich.yangiNusxa("");
    return xom ? moslanganKatalog(xom) : null;
  },
  // Bitta qidiruv sahifasi: so'z serverda filtrlanadi va aniq mos (shtrix-kod, artikul, nom) birinchi keladi. Butun katalog yuklanmaydi.
  // Qoldiq javobda: `warehouseId` berilsa shu ombor bo'yicha, berilmasa hamma omborlar yig'indisi. Yordamchi so'rov: xato toasti chiqmaydi.
  // `categoryId` — kategoriya filtri (so'z bilan ham, so'zsiz ham ishlaydi: so'zsiz — kategoriyaning butun ro'yxati sahifalab).
  qidiruvSahifasi: async ({ search, page = 1, pageSize = 20, warehouseId, categoryId, signal }: { search: string; page?: number; pageSize?: number; warehouseId?: string; categoryId?: string; signal?: AbortSignal }) => {
    const response = await apiClient.get<unknown>("/catalog/modifications/search", {
      params: { page, pageSize, ...(search ? { search } : {}), ...(warehouseId ? { warehouseId } : {}), ...(categoryId ? { categoryId } : {}) },
      signal,
      xatoniYashirish: true,
    });
    return sahifaJavobi<KatalogQidiruvQatori>(response.data, page, pageSize);
  },
  royxat: async (productId: string) => {
    const response = await apiClient.get<
      MahsulotModifikatsiyasi[] | ApiListEnvelope<MahsulotModifikatsiyasi>
    >(
      `/catalog/products/${productId}/modifications`
    );
    return apiList(response.data);
  },
  olish: async (id: string) =>
    apiData(
      (
        await apiClient.get<
          MahsulotModifikatsiyasi | ApiEnvelope<MahsulotModifikatsiyasi>
        >(`/catalog/modifications/${id}`)
      ).data
    ),
  yaratish: async (productId: string, data: ModifikatsiyaMalumoti) =>
    apiData(
      (
        await apiClient.post<
          MahsulotModifikatsiyasi | ApiEnvelope<MahsulotModifikatsiyasi>
        >(
        `/catalog/products/${productId}/modifications`,
        data
      )
      ).data
    ),
  yangilash: async (id: string, data: Partial<ModifikatsiyaMalumoti>) =>
    apiData(
      (
        await apiClient.patch<
          MahsulotModifikatsiyasi | ApiEnvelope<MahsulotModifikatsiyasi>
        >(
        `/catalog/modifications/${id}`,
        data
      )
      ).data
    ),
  ochirish: async (id: string) =>
    apiData(
      (
        await apiClient.delete<
          MahsulotModifikatsiyasi | ApiEnvelope<MahsulotModifikatsiyasi>
        >(`/catalog/modifications/${id}`)
      ).data
    ),
  narxOlish: async (id: string) =>
    apiData(
      (
        await apiClient.get<MahsulotNarxi | ApiEnvelope<MahsulotNarxi>>(
          `/catalog/modifications/${id}/price`
        )
      ).data
    ),
  // Bir nechta variant bitta tranzaksiyada: biri xato bo'lsa hech biri yaratilmaydi.
  yaratishKoplab: async (productId: string, items: ModifikatsiyaMalumoti[]) =>
    apiList(
      (
        await apiClient.post<
          MahsulotModifikatsiyasi[] | ApiListEnvelope<MahsulotModifikatsiyasi>
        >(`/catalog/products/${productId}/modifications/bulk`, { items })
      ).data
    ),
  // Bir nechta narx bitta tranzaksiyada (har bir variant uchun alohida PATCH o'rniga).
  narxlarniYangilash: async (items: Array<NarxMalumoti & { modificationId: string }>) =>
    apiList(
      (
        await apiClient.patch<MahsulotNarxi[] | ApiListEnvelope<MahsulotNarxi>>(
          "/catalog/modifications/prices",
          { items }
        )
      ).data
    ),
  narxYangilash: async (id: string, data: NarxMalumoti) =>
    apiData(
      (
        await apiClient.patch<MahsulotNarxi | ApiEnvelope<MahsulotNarxi>>(
        `/catalog/modifications/${id}/price`,
        data
      )
      ).data
    ),
};
