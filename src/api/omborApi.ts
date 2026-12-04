import axios from "axios";
import apiClient from "./axios";
import { ogohlantirishBilanBajarish } from "./hujjatOgohlantirishi";
import { apiData, apiList, ruxsatsizBulsaBosh, type ApiEnvelope, type ApiListEnvelope } from "./response";
import type {
  ChiqimHujjati,
  ChiqimYaratishMalumoti,
  Filial,
  FilialYaratishMalumoti,
  InventarizatsiyaHujjati,
  InventarizatsiyaTahrirMalumoti,
  InventarizatsiyaYaratishMalumoti,
  KirimHujjati,
  KirimYaratishMalumoti,
  Kompaniya,
  KompaniyaSaqlashMalumoti,
  KochirishHujjati,
  KochirishYaratishMalumoti,
  MahsulotModifikatsiyasi,
  NomliEntity,
  Ombor,
  OmborQoldigi,
  OmborSaqlashMalumoti,
} from "@/types/ombor";
import { profilApi } from "./authProfileApi";
import { kirimYetkazibBeruvchilariniToldirish } from "@/lib/kirimYetkazibBeruvchi";
import { hujjatOraligiParametrlari, type HujjatOraligi } from "@/lib/hujjatOraligi";
import { malumotnomaniOlish, ozgartirishdanKeyinTozalash } from "@/lib/malumotnomaKeshi";
import { toliqModifikatsiyalar } from "./toliqKatalog";

type RoyxatJavobi<T> = T[] | { value?: T[]; items?: T[]; results?: T[]; data?: T[] };

type OmborBackendJavobi = Ombor & {
  created_by_id?: string | null;
  created_by?: NomliEntity | null;
  createdByUserId?: string | null;
  createdByUser?: NomliEntity | null;
  creatorId?: string | null;
  creator?: NomliEntity | null;
  userCreated?: NomliEntity | null;
};

function omborniMoslash(raw: OmborBackendJavobi): Ombor {
  return {
    ...raw,
    createdById:
      raw.createdById ?? raw.created_by_id ?? raw.createdByUserId ?? raw.creatorId ?? null,
    createdBy:
      raw.createdBy ?? raw.created_by ?? raw.createdByUser ?? raw.creator ?? raw.userCreated ?? undefined,
  };
}

function royxatniAjratish<T>(data: RoyxatJavobi<T>): T[] {
  return apiList(data as T[] | ApiListEnvelope<T>);
}

const omborKengaytirilganMaydonlari = [
  "address",
  "latitude",
  "longitude",
  "openingTime",
  "closingTime",
  "responsibleId",
] as const;

function kengaytirilganOmborMaydonlariRadEtildi(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return false;
  const javob = JSON.stringify(error.response.data).toLowerCase();
  return omborKengaytirilganMaydonlari.some((maydon) =>
    javob.includes(`property ${maydon.toLowerCase()} should not exist`)
  );
}

async function omborYaratishToliq(data: OmborSaqlashMalumoti) {
  try {
    const response = await apiClient.post<Ombor | ApiEnvelope<Ombor>>(
      "/organization/warehouses",
      data
    );
    const yaratilgan = omborniMoslash(apiData(response.data) as OmborBackendJavobi);
    let toliq = yaratilgan;
    try {
      const detailResponse = await apiClient.get<Ombor | ApiEnvelope<Ombor>>(
        `/organization/warehouses/${yaratilgan.id}`
      );
      toliq = omborniMoslash(apiData(detailResponse.data) as OmborBackendJavobi);
    } catch {
      // POST javobi yetarli bo'lsa detail xatosi yaratishni bekor qilmaydi.
    }
    if (!toliq.createdBy && !toliq.createdById) {
      const profil = await profilApi.olish();
      toliq = {
        ...toliq,
        createdById: profil.id,
        createdBy: {
          id: profil.id,
          fullName: profil.fullName ?? undefined,
          username: profil.username,
          phone: profil.phone ?? undefined,
        },
      };
    }
    return toliq;
  } catch (error) {
    if (!kengaytirilganOmborMaydonlariRadEtildi(error)) throw error;
    throw new Error(
      "Backend ombor manzili, GPS, ish vaqti va mas'ul shaxs maydonlarini hali qabul qilmaydi. Warehouse DTO yangilanmaguncha ombor saqlanmadi."
    );
  }
}

async function omborYangilashToliq(
  id: string,
  data: Partial<OmborSaqlashMalumoti>
) {
  try {
    const response = await apiClient.patch<Ombor | ApiEnvelope<Ombor>>(
      `/organization/warehouses/${id}`,
      data
    );
    return apiData(response.data);
  } catch (error) {
    if (!kengaytirilganOmborMaydonlariRadEtildi(error)) throw error;
    throw new Error(
      "Backend ombor manzili, GPS, ish vaqti va mas'ul shaxs maydonlarini hali qabul qilmaydi. Warehouse DTO yangilanmaguncha o'zgarishlar saqlanmadi."
    );
  }
}

// Organization sahifasi: kompaniyaning barcha Swagger CRUD endpointlari.
export const kompaniyalarApi = {
  // KASSIR/OMBORCHI uchun /organization/company 403 qaytaradi — bo'sh
  // ro'yxat sifatida qabul qilinadi, sahifa yiqilib qolmasligi uchun.
  royxat: async () =>
    ruxsatsizBulsaBosh(async () =>
      apiList((await apiClient.get<Kompaniya[] | ApiListEnvelope<Kompaniya>>("/organization/company")).data)
    ),
  olish: async (id: string) =>
    apiData((await apiClient.get<Kompaniya | ApiEnvelope<Kompaniya>>(`/organization/company/${id}`)).data),
  yaratish: async (data: KompaniyaSaqlashMalumoti) =>
    apiData((await apiClient.post<Kompaniya | ApiEnvelope<Kompaniya>>("/organization/company", data)).data),
  yangilash: async (id: string, data: Partial<KompaniyaSaqlashMalumoti>) =>
    apiData((await apiClient.patch<Kompaniya | ApiEnvelope<Kompaniya>>(`/organization/company/${id}`, data)).data),
  ochirish: async (id: string) =>
    apiData((await apiClient.delete<Kompaniya | ApiEnvelope<Kompaniya>>(`/organization/company/${id}`)).data),
};

// Ombor/index.tsx: branchId maydoniga real UUID tanlash uchun filiallar.
export const filiallarApi = {
  // KASSIR/OMBORCHI uchun /organization/branches 403 qaytaradi — bo'sh
  // ro'yxat sifatida qabul qilinadi, sahifa yiqilib qolmasligi uchun.
  royxat: () =>
    malumotnomaniOlish("filiallar", "royxat", () =>
      ruxsatsizBulsaBosh(async () =>
        apiList((await apiClient.get<Filial[] | ApiListEnvelope<Filial>>("/organization/branches")).data)
      )
    ),
  olish: async (id: string) =>
    apiData((await apiClient.get<Filial | ApiEnvelope<Filial>>(`/organization/branches/${id}`)).data),
  yaratish: (data: FilialYaratishMalumoti) =>
    ozgartirishdanKeyinTozalash(["filiallar", "omborlar"], async () =>
      apiData((await apiClient.post<Filial | ApiEnvelope<Filial>>("/organization/branches", data)).data)),
  yangilash: (id: string, data: Partial<FilialYaratishMalumoti>) =>
    ozgartirishdanKeyinTozalash(["filiallar", "omborlar"], async () =>
      apiData((await apiClient.patch<Filial | ApiEnvelope<Filial>>(`/organization/branches/${id}`, data)).data)),
  ochirish: (id: string) =>
    ozgartirishdanKeyinTozalash(["filiallar", "omborlar"], async () =>
      apiData((await apiClient.delete<Filial | ApiEnvelope<Filial>>(`/organization/branches/${id}`)).data)),
  masullar: async () =>
    apiList((await apiClient.get<NomliEntity[] | ApiListEnvelope<NomliEntity>>("/organization/branches/responsibles")).data),
  asosiyQilish: (id: string) =>
    ozgartirishdanKeyinTozalash(["filiallar", "omborlar"], async () =>
      apiData((await apiClient.post<Filial | ApiEnvelope<Filial>>(`/organization/branches/${id}/set-primary`)).data)),
};

// Ombor/index.tsx: omborlar ro'yxati va CRUD amallari.
export const omborlarApi = {
  royxat: () =>
    malumotnomaniOlish("omborlar", "royxat", async () =>
      apiList((await apiClient.get<Ombor[] | ApiListEnvelope<Ombor>>("/organization/warehouses")).data)
        .map((item) => omborniMoslash(item as OmborBackendJavobi))),
  olish: async (id: string) =>
    omborniMoslash(apiData((await apiClient.get<Ombor | ApiEnvelope<Ombor>>(`/organization/warehouses/${id}`)).data) as OmborBackendJavobi),
  yaratish: ((...args) => ozgartirishdanKeyinTozalash("omborlar", () => omborYaratishToliq(...args))) as typeof omborYaratishToliq,
  yangilash: ((...args) => ozgartirishdanKeyinTozalash("omborlar", () => omborYangilashToliq(...args))) as typeof omborYangilashToliq,
  ochirish: (id: string) =>
    ozgartirishdanKeyinTozalash("omborlar", async () =>
      apiData((await apiClient.delete<Ombor | ApiEnvelope<Ombor>>(`/organization/warehouses/${id}`)).data)),
};

// Ombor/Xaridlar.tsx va Kirim.tsx: kirim hujjatlari.
function kirimOgohlantirishlari(raw: KirimHujjati | ApiEnvelope<KirimHujjati>): KirimHujjati {
  const hujjat = apiData(raw);
  const tashqi = (raw as { warnings?: KirimHujjati["warnings"] }).warnings;
  return !hujjat.warnings && Array.isArray(tashqi) ? { ...hujjat, warnings: tashqi } : hujjat;
}

async function kirimYetkazibBeruvchisiniOlish(id: string): Promise<NomliEntity> {
  return apiData((await apiClient.get<NomliEntity | ApiEnvelope<NomliEntity>>(
    `/partners/suppliers/${id}`, { xatoniYashirish: true, timeout: 10_000 },
  )).data);
}

export const kirimApi = {
  // `oraliq` (YYYY-MM-DD, ikkala chet kiradi) berilsa backend faqat shu kunlardagi hujjatlarni qaytaradi.
  royxat: async (oraliq?: HujjatOraligi) => {
    // Yetkazib beruvchilar ro'yxati parallel olinadi: nomlar shundan (har yetkazib beruvchiga alohida so'rov ketmaydi).
    const [response, yetkazibRoyxati] = await Promise.all([
      apiClient.get<RoyxatJavobi<KirimHujjati>>("/inventory/purchases", hujjatOraligiParametrlari(oraliq)),
      yetkazibBeruvchilar().catch(() => [] as NomliEntity[]),
    ]);
    return kirimYetkazibBeruvchilariniToldirish(royxatniAjratish(response.data), kirimYetkazibBeruvchisiniOlish, yetkazibRoyxati);
  },
  olish: async (id: string) => (await kirimYetkazibBeruvchilariniToldirish([
    apiData(
      (await apiClient.get<KirimHujjati | ApiEnvelope<KirimHujjati>>(`/inventory/purchases/${id}`)).data
    ),
  ], kirimYetkazibBeruvchisiniOlish))[0],
  // Javobdagi `warnings` (FACTOR_CHANGED) hujjat ichida ham, o'rovchi javob yonida ham kelishi mumkin: hujjatga qo'shib qaytariladi.
  yaratish: async (data: KirimYaratishMalumoti) =>
    kirimOgohlantirishlari((await apiClient.post<KirimHujjati | ApiEnvelope<KirimHujjati>>("/inventory/purchases", data)).data),
  yangilash: async (id: string, data: Partial<KirimYaratishMalumoti>) =>
    kirimOgohlantirishlari((await apiClient.patch<KirimHujjati | ApiEnvelope<KirimHujjati>>(
      `/inventory/purchases/${id}`,
      data
    )).data),
  // Sana tasdiqlangan inventarizatsiyadan oldin bo'lsa backend 409 ogohlantirish qaytaradi: "ha" bo'lsa confirmWarnings bilan qayta yuboriladi.
  tasdiqlash: async (id: string) =>
    apiData(
      (await ogohlantirishBilanBajarish((tana) =>
        apiClient.post<KirimHujjati | ApiEnvelope<KirimHujjati>>(`/inventory/purchases/${id}/confirm`, tana)
      )).data
    ),
  bekorQilish: async (id: string) =>
    apiData(
      (await apiClient.post<KirimHujjati | ApiEnvelope<KirimHujjati>>(
        `/inventory/purchases/${id}/cancel`
      )).data
    ),
  // Qoralama (DRAFT) va bekor qilingan hujjat o'chiriladi; tasdiqlanganini bekor qilish kerak.
  ochirish: async (id: string) => {
    await apiClient.delete(`/inventory/purchases/${id}`);
  },
  // Bekor qilingan (CANCELLED) hujjatni qoralamaga (DRAFT) qaytaradi; qoldiq, kassa va qarz o'zgarmaydi.
  tiklash: async (id: string) =>
    apiData((await apiClient.post<KirimHujjati | ApiEnvelope<KirimHujjati>>(`/inventory/purchases/${id}/restore`)).data),
};

// Ombor/Chiqim.tsx: ombordan hisobdan chiqarish hujjatlari.
export const chiqimApi = {
  royxat: async (oraliq?: HujjatOraligi) => {
    const response = await apiClient.get<RoyxatJavobi<ChiqimHujjati>>(
      "/inventory/write-offs", hujjatOraligiParametrlari(oraliq)
    );
    return royxatniAjratish(response.data);
  },
  olish: async (id: string) =>
    apiData(
      (await apiClient.get<ChiqimHujjati | ApiEnvelope<ChiqimHujjati>>(
        `/inventory/write-offs/${id}`
      )).data
    ),
  yaratish: async (data: ChiqimYaratishMalumoti) =>
    apiData(
      (await apiClient.post<ChiqimHujjati | ApiEnvelope<ChiqimHujjati>>(
        "/inventory/write-offs",
        data
      )).data
    ),
  yangilash: async (id: string, data: Partial<ChiqimYaratishMalumoti>) =>
    apiData(
      (await apiClient.patch<ChiqimHujjati | ApiEnvelope<ChiqimHujjati>>(
        `/inventory/write-offs/${id}`,
        data
      )).data
    ),
  tasdiqlash: async (id: string) =>
    apiData(
      (await ogohlantirishBilanBajarish((tana) =>
        apiClient.post<ChiqimHujjati | ApiEnvelope<ChiqimHujjati>>(`/inventory/write-offs/${id}/confirm`, tana)
      )).data
    ),
  bekorQilish: async (id: string) =>
    apiData(
      (await apiClient.post<ChiqimHujjati | ApiEnvelope<ChiqimHujjati>>(
        `/inventory/write-offs/${id}/cancel`
      )).data
    ),
  // Qoralama (DRAFT) va bekor qilingan hujjat o'chiriladi; tasdiqlanganini bekor qilish kerak.
  ochirish: async (id: string) => {
    await apiClient.delete(`/inventory/write-offs/${id}`);
  },
  // Bekor qilingan (CANCELLED) hujjatni qoralamaga (DRAFT) qaytaradi; qoldiq, kassa va qarz o'zgarmaydi.
  tiklash: async (id: string) =>
    apiData((await apiClient.post<ChiqimHujjati | ApiEnvelope<ChiqimHujjati>>(`/inventory/write-offs/${id}/restore`)).data),
};

// Ombor/Kochirish.tsx: omborlar orasida ko'chirish hujjatlari.
export const kochirishApi = {
  royxat: async (oraliq?: HujjatOraligi) => {
    const response = await apiClient.get<RoyxatJavobi<KochirishHujjati>>(
      "/inventory/transfers", hujjatOraligiParametrlari(oraliq)
    );
    return royxatniAjratish(response.data);
  },
  olish: async (id: string) =>
    apiData(
      (await apiClient.get<KochirishHujjati | ApiEnvelope<KochirishHujjati>>(`/inventory/transfers/${id}`)).data
    ),
  yaratish: async (data: KochirishYaratishMalumoti) =>
    apiData(
      (await apiClient.post<KochirishHujjati | ApiEnvelope<KochirishHujjati>>("/inventory/transfers", data)).data
    ),
  yangilash: async (id: string, data: Partial<KochirishYaratishMalumoti>) =>
    apiData(
      (await apiClient.patch<KochirishHujjati | ApiEnvelope<KochirishHujjati>>(`/inventory/transfers/${id}`, data)).data
    ),
  jonatish: async (id: string) =>
    apiData(
      (await ogohlantirishBilanBajarish((tana) =>
        apiClient.post<KochirishHujjati | ApiEnvelope<KochirishHujjati>>(`/inventory/transfers/${id}/send`, tana)
      )).data
    ),
  qabulQilish: async (id: string) =>
    apiData(
      (await ogohlantirishBilanBajarish((tana) =>
        apiClient.post<KochirishHujjati | ApiEnvelope<KochirishHujjati>>(`/inventory/transfers/${id}/receive`, tana)
      )).data
    ),
  bekorQilish: async (id: string) =>
    apiData(
      (await apiClient.post<KochirishHujjati | ApiEnvelope<KochirishHujjati>>(`/inventory/transfers/${id}/cancel`)).data
    ),
  // Qoralama (DRAFT) va bekor qilingan hujjat o'chiriladi; tasdiqlanganini bekor qilish kerak.
  ochirish: async (id: string) => {
    await apiClient.delete(`/inventory/transfers/${id}`);
  },
  // Bekor qilingan (CANCELLED) hujjatni qoralamaga (DRAFT) qaytaradi; qoldiq, kassa va qarz o'zgarmaydi.
  tiklash: async (id: string) =>
    apiData((await apiClient.post<KochirishHujjati | ApiEnvelope<KochirishHujjati>>(`/inventory/transfers/${id}/restore`)).data),
};

// Ombor/Inventarizatsiya.tsx: inventarizatsiya hujjatlari.
export const inventarizatsiyaApi = {
  // Bitta atomik amal: eski ta'sirni qaytarish va yangi sanoqni tasdiqlash serverda bajariladi.
  tahrirlash: async (id: string, data: InventarizatsiyaTahrirMalumoti) => apiData(
    (await ogohlantirishBilanBajarish((tasdiq) => apiClient.post<InventarizatsiyaHujjati | ApiEnvelope<InventarizatsiyaHujjati>>(
      `/inventory/stock-takes/${id}/revise`, { ...data, confirmWarnings: false, ...tasdiq }
    ))).data
  ),
  royxat: async () => {
    const response = await apiClient.get<RoyxatJavobi<InventarizatsiyaHujjati>>(
      "/inventory/stock-takes"
    );
    return royxatniAjratish(response.data);
  },
  olish: async (id: string) =>
    apiData(
      (
        await apiClient.get<InventarizatsiyaHujjati | ApiEnvelope<InventarizatsiyaHujjati>>(
          `/inventory/stock-takes/${id}`
        )
      ).data
    ),
  yaratish: async (data: InventarizatsiyaYaratishMalumoti) =>
    apiData(
      (
        await apiClient.post<InventarizatsiyaHujjati | ApiEnvelope<InventarizatsiyaHujjati>>(
          "/inventory/stock-takes",
          data
        )
      ).data
    ),
  yangilash: async (
    id: string,
    data: Partial<InventarizatsiyaYaratishMalumoti>
  ) =>
    apiData(
      (
      await apiClient.patch<InventarizatsiyaHujjati>(
        `/inventory/stock-takes/${id}`,
        data
      )
      ).data
    ),
  tasdiqlash: async (id: string) =>
    apiData(
      (
        await ogohlantirishBilanBajarish((tana) =>
          apiClient.post<InventarizatsiyaHujjati | ApiEnvelope<InventarizatsiyaHujjati>>(
            `/inventory/stock-takes/${id}/confirm`,
            tana
          )
        )
      ).data
    ),
  bekorQilish: async (id: string) =>
    apiData(
      (
        await apiClient.post<InventarizatsiyaHujjati | ApiEnvelope<InventarizatsiyaHujjati>>(
          `/inventory/stock-takes/${id}/cancel`
        )
      ).data
    ),
  // Qoralama (DRAFT) va bekor qilingan hujjat o'chiriladi; tasdiqlanganini bekor qilish kerak.
  ochirish: async (id: string) => {
    await apiClient.delete(`/inventory/stock-takes/${id}`);
  },
  // Bekor qilingan (CANCELLED) hujjatni qoralamaga (DRAFT) qaytaradi; qoldiq, kassa va qarz o'zgarmaydi.
  tiklash: async (id: string) =>
    apiData((await apiClient.post<InventarizatsiyaHujjati | ApiEnvelope<InventarizatsiyaHujjati>>(`/inventory/stock-takes/${id}/restore`)).data),
  // Excel shablon (.xlsx): withStock=true — omborda qoldig'i bor mahsulotlar to'ldirilgan, aks holda faqat sarlavha.
  // Xato oynaning o'zida ko'rsatiladi (toast emas): 404 warehouse_not_found, 400 stock_take_import_template_too_large.
  importShabloni: async (warehouseId: string, withStock: boolean) => {
    const response = await apiClient.get<Blob>("/inventory/stock-takes/import/template", {
      params: { warehouseId, withStock },
      responseType: "blob",
      xatoniYashirish: true,
      // 20 000 tagacha mahsulotli shablon — umumiy 30 s yetmasligi mumkin.
      timeout: 120_000,
    });
    return { blob: response.data, contentDisposition: String(response.headers["content-disposition"] ?? "") };
  },
  // Qoldiqni Excel'dan yuklash (faqat qoralama): dryRun=true — hech narsa yozilmaydi, hisobot qaytadi; javob har doim 200
  // (qator xatolari hisobot ichida). Butun so'rov xatolari (fayl, draft_only, zero_refused) oynada ko'rsatiladi.
  importQilish: async (id: string, file: File, sozlama: { dryRun: boolean; zeroMissing: boolean }) => {
    const form = new FormData();
    form.append("file", file);
    const response = await apiClient.post<unknown>(`/inventory/stock-takes/${id}/import`, form, {
      params: { dryRun: sozlama.dryRun, zeroMissing: sozlama.zeroMissing },
      // apiClient bazaviy "Content-Type: application/json" ni saqlaydi — bekor qilinmasa FormData JSON bo'lib ketadi.
      headers: { "Content-Type": null },
      xatoniYashirish: true,
      // Tekshiruv (dryRun) hech narsa yozmaydi — umumiy "Saqlandi" toasti chiqmasin; natija oynaning o'zida.
      muvaffaqiyatniYashirish: sozlama.dryRun,
      // 20 000 qator / 8 MB fayl: 30 s da uzilsa server baribir yozib qo'yishi, foydalanuvchi esa "aloqa yo'q" ko'rishi mumkin edi.
      timeout: 120_000,
    });
    return response.data;
  },
};

// Ombor/OmborQoldigi.tsx va Mahsulotlar.tsx: real ombor qoldiqlari.
export async function omborQoldiqlari(warehouseId?: string) {
  try {
    const response = await apiClient.get<RoyxatJavobi<OmborQoldigi>>("/inventory/stock-balance", {
      params: warehouseId ? { warehouseId } : undefined,
    });

    return royxatniAjratish(response.data);
  } catch (error) {
    // Endpoint mavjud, lekin backend ayrim bo'sh omborlar uchun [] o'rniga 404 qaytaradi.
    // Ro'yxat so'rovida bu xato emas — omborda hali qoldiq yo'q degani.
    if (axios.isAxiosError(error) && error.response?.status === 404) return [];
    throw error;
  }
}

// Ombor hujjatlari formalaridagi yetkazib beruvchi va mas'ul xodim tanlovlari.
export async function yetkazibBeruvchilar() {
  return apiList(
    (await apiClient.get<NomliEntity[] | ApiListEnvelope<NomliEntity>>("/partners/suppliers")).data
  );
}

// Ombor/Xaridlar.tsx: kirim oynasidan yangi yetkazib beruvchi yaratish.
export async function yetkazibBeruvchiYaratish(data: { name: string; phone?: string }) {
  return apiData(
    (await apiClient.post<NomliEntity | ApiEnvelope<NomliEntity>>("/partners/suppliers", data)).data
  );
}

// KASSIR/OMBORCHI uchun /accounts/users 403 qaytaradi — bo'sh ro'yxat
// sifatida qabul qilinadi, sahifa yiqilib qolmasligi uchun.
export async function xodimlar() {
  return ruxsatsizBulsaBosh(async () =>
    apiList((await apiClient.get<NomliEntity[] | ApiListEnvelope<NomliEntity>>("/accounts/users")).data)
  );
}

// Ombor yaratish/tahrirlash formasida faqat omborga mas'ul bo'la oladigan
// xodimlarni chiqarish uchun maxsus backend tanlovi.
export async function omborMasullari() {
  return apiList(
    (
      await apiClient.get<NomliEntity[] | ApiListEnvelope<NomliEntity>>(
        "/organization/warehouses/responsibles"
      )
    ).data
  );
}

export type TeskariGeokodlashJavobi = {
  address: string | null;
  latitude: number;
  longitude: number;
};

// Ombor formasida brauzer GPS koordinatasini foydalanuvchiga tushunarli
// yozma manzilga aylantiradi.
export async function manzilniKoordinatadanAniqlash(
  latitude: number,
  longitude: number
) {
  const response = await apiClient.get<
    TeskariGeokodlashJavobi | ApiEnvelope<TeskariGeokodlashJavobi>
  >("/location/reverse-geocode", {
    params: { latitude, longitude },
  });
  return apiData(response.data);
}

// Kirim formasida hali qoldiqda bo'lmagan mahsulotlarni ham tanlash uchun katalog olinadi.
// GET /catalog/modifications barcha variantlarni narx va mahsulot bilan bitta so'rovda qaytaradi.
// KASSIR/OMBORCHI uchun bu endpoint (tannarx borligi sababli) 403 qaytaradi —
// bo'sh ro'yxat sifatida qabul qilinadi, sahifa yiqilib qolmasligi uchun.
// Umumiy 1 daqiqalik kesh (toliqKatalog.ts): Monitoring, Ombor qoldig'i, Mahsulotlar va Hisobotlar bir-birining natijasini ishlatadi.
export async function barchaModifikatsiyalar() {
  return ruxsatsizBulsaBosh(() => toliqModifikatsiyalar<MahsulotModifikatsiyasi>());
}
