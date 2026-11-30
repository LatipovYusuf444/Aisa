import axios from "axios";
import { modalYuklagichYaratish } from "@/lib/modalYuklash";
import { create } from "zustand";
import {
  mijozKompaniyalariRoyxatiniOlish,
  mijozlarRoyxatiniOlish,
  katalogModifikatsiyalariniQoldiqTanlovigaOlish,
  katalogYangilanishigaObuna,
  omborlarRoyxatiniOlish,
  omborQoldiqlariniOlish,
  qoldiqNomlariniBoyitish,
  qaytarishlarRoyxatiniOlish,
  qaytarishTafsilotiniOlish,
  qaytarishniBekorQilish,
  qaytarishniOchirish,
  qaytarishniTiklash,
  qaytarishniYangilash,
  qaytarishniTasdiqlash,
  qaytarishYaratish,
  sotuvlarRoyxatiniOlish,
  sotuvniBekorQilish,
  sotuvniOchirish,
  sotuvniTasdiqlash,
  sotuvniTiklash,
  sotuvgaTolovQoshish as sotuvgaTolovQoshishApi,
  sotuvTafsilotiniOlish,
  sotuvTafsilotiniFondaOlish,
  sotuvniYangilash as sotuvniYangilashApi,
  sotuvYaratish,
  xodimlarRoyxatiniOlish,
} from "@/api/savdoApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { mijozlarApi } from "@/api/partnersApi";
import type {
  MijozTanlovi,
  OmborTanlovi,
  Qaytarish,
  QaytarishYaratishMalumoti,
  QoldiqTanlovi,
  Sotuv,
  SotuvYaratishMalumoti,
  TolovQoshishMalumoti,
  XodimTanlovi,
} from "@/types/savdo";
import type { TolovNatijasi } from "@/lib/tolovOrtiqchasi";
import type { TolovTahririBosqichi } from "@/lib/tolovTahriri";
import {
  TolovTahririXatosi,
  nakladnoyniMijozgaYuborish,
  tolovniTahrirlash as tolovniTahrirlashApi,
  type TolovTahririParametrlari,
  type TolovTahririSorovi,
} from "@/api/tolovTahririApi";
import { sotuvQarzdorlikSummasi } from "@/Pages/Savdo/savdoYordamchilari";
import { malumotnomaKeshiniTozalash, malumotnomaniOlish } from "@/lib/malumotnomaKeshi";

function xatolikKodi(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const response = (error as { response?: { data?: { code?: string } } }).response;
  return response?.data?.code;
}

/** Mijozga tuzatilgan nakladnoyni yuborish natijasi (so'ralgan bo'lsa): xato bo'lsa sabab matni bilan. */
export type NakladnoyNatijasi = { ok: true } | { ok: false; xato: string };

function tasdiqlashXatoligiMatni(error: unknown) {
  return getApiErrorMessage(error);
}

type SavdoSet = (partial: Partial<SavdoState>) => void;

// Qaytarishni bekor qilish/tiklashdan keyin sotuvdagi qarz va ombor qoldig'i backenddan qayta olinadi
// (qarz, qoldiq va refundni backend o'zi o'zgartiradi — frontend hech narsa hisoblamaydi).
async function sotuvVaQoldiqniYangilash(set: SavdoSet, get: () => SavdoState, warehouseId?: string) {
  try {
    const sotuvlar = await sotuvlarRoyxatiniOlish();
    const boglanganMalumotlar = get();
    set({ sotuvlar: sotuvlar.map((sotuv) => sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, boglanganMalumotlar)) });
    if (warehouseId) await get().qoldiqlarniYuklash(warehouseId);
  } catch {
    // Yangilash muvaffaqiyatsiz bo'lsa ham asosiy amal bajarilgan; ma'lumot keyingi yuklashda yangilanadi.
  }
}

function qoldiqBirlashtirishKaliti(item: Pick<QoldiqTanlovi, "modificationId" | "warehouseId">) {
  // Bitta mahsulot bir nechta omborda alohida qoldiqqa ega bo'lishi mumkin,
  // shuning uchun faqat modificationId emas, ombor bilan birga kalit qilinadi
  // (aks holda bir xil mahsulotning boshqa ombordagi qoldig'i tasodifan
  // ustidan yozilib, yo'qolib qolar edi).
  return item.warehouseId ? `${item.modificationId}::${item.warehouseId}` : item.modificationId;
}

function qoldiqlarniKatalogBilanBirlashtirish(
  stockQoldiqlar: QoldiqTanlovi[],
  katalogQoldiqlar: QoldiqTanlovi[]
) {
  const map = new Map<string, QoldiqTanlovi>();

  for (const item of katalogQoldiqlar) {
    if (!item.modificationId) continue;
    map.set(qoldiqBirlashtirishKaliti(item), item);
  }

  for (const item of stockQoldiqlar) {
    const kalit = qoldiqBirlashtirishKaliti(item);
    // ID'si yo'q qator boshqa mahsulotning katalog yozuvi bilan aralashib ketmasligi uchun izlanmaydi.
    const katalogItem = item.modificationId ? map.get(kalit) ?? map.get(item.modificationId) : undefined;
    const modification = item.modification ?? katalogItem?.modification;
    // Dollarda saqlangan mahsulot: ombor hisobotidagi narx dollarda bo'lishi mumkin, shuning uchun
    // sotuv narxi doim katalog qidiruvidagi so'mdagi narx (retailPriceUzs) bo'ladi.
    const valyuta = katalogItem?.valyuta;

    map.set(kalit, {
      ...katalogItem,
      ...item,
      valyuta,
      narxAniq: katalogItem?.narxAniq ?? item.narxAniq,
      modification: modification
        ? {
            ...katalogItem?.modification,
            ...item.modification,
            id: modification.id,
            product: item.modification?.product ?? katalogItem?.modification?.product,
            price: valyuta
              ? katalogItem?.modification?.price
              : (item.modification?.price ?? katalogItem?.modification?.price),
          }
        : undefined,
      sellingPrice: valyuta
        ? katalogItem?.sellingPrice
        : (item.sellingPrice ??
          item.price ??
          katalogItem?.sellingPrice ??
          katalogItem?.price),
      price: valyuta
        ? katalogItem?.price
        : (item.price ??
          item.sellingPrice ??
          katalogItem?.price ??
          katalogItem?.sellingPrice),
    });
  }

  return Array.from(map.values()).sort((a, b) => {
    const aName = a.modification?.product?.name ?? a.modification?.name ?? a.modificationId;
    const bName = b.modification?.product?.name ?? b.modification?.name ?? b.modificationId;
    return UZ_TARTIBI.compare(aName, bName);
  });
}

// localeCompare(x, "uz") bilan bir xil tartib; har taqqoslashda yangi Intl obyekti yaratilmaydi (6 000+ qatorda sezilarli).
const UZ_TARTIBI = new Intl.Collator("uz");

// Ombor qoldig'i har sotuv ochilganda qayta olinmasligi uchun omborlar bo'yicha qisqa muddat eslab qolinadi.
// Katalog (nom, narx, birliklar) bu yerda emas — uning o'z keshi bor (catalogSearch.ts) va har yuklashda eng so'nggisi bilan birlashtiriladi.
export const QOLDIQ_KESH_MUDDATI = 30_000;

// Qoldiq keyin kelsa, ochiq sotuv mahsulotlariga nom qo'shiladi; hech narsa o'zgarmasa o'sha obyekt qaytadi (oyna qayta chizilmasligi uchun).
function sotuvniQoldiqNomlariBilanToldirish(sotuv: Sotuv, qoldiqlar: QoldiqTanlovi[]) {
  const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, {
    mijozlar: [],
    mijozKompaniyalari: [],
    xodimlar: [],
    omborlar: [],
    qoldiqlar,
  });
  const ozgardi = (boyitilgan.items ?? []).some((item, indeks) => {
    const eski = sotuv.items?.[indeks]?.modification;
    return item.modification?.name !== eski?.name || item.modification?.product?.name !== eski?.product?.name;
  });
  return ozgardi ? { ...sotuv, items: boyitilgan.items } : sotuv;
}

// modificationId -> birinchi mos qoldiq (Array.find bilan bir xil): butun sotuvlar ro'yxatini boyitishda har qator uchun 6 000+ qatorni
// qayta ko'rib chiqmaslik uchun. Store har yuklashda yangi massiv o'rnatadi, shuning uchun indeks eskirmaydi.
const qoldiqIndekslari = new WeakMap<QoldiqTanlovi[], Map<string, QoldiqTanlovi>>();
function qoldiqIndeksi(qoldiqlar: QoldiqTanlovi[]) {
  let indeks = qoldiqIndekslari.get(qoldiqlar);
  if (!indeks) {
    indeks = new Map();
    for (const qoldiq of qoldiqlar) {
      if (qoldiq.modificationId && !indeks.has(qoldiq.modificationId)) indeks.set(qoldiq.modificationId, qoldiq);
    }
    qoldiqIndekslari.set(qoldiqlar, indeks);
  }
  return indeks;
}

function sotuvniBoglanganMalumotlarBilanBoyitish(
  sotuv: Sotuv,
  malumotlar: {
    mijozlar: MijozTanlovi[];
    mijozKompaniyalari: MijozTanlovi[];
    xodimlar: XodimTanlovi[];
    omborlar: OmborTanlovi[];
    qoldiqlar?: QoldiqTanlovi[];
  }
) {
  const customer = sotuv.customer ?? malumotlar.mijozlar.find((item) => item.id === sotuv.customerId);
  const clientCompany =
    sotuv.clientCompany ??
    malumotlar.mijozKompaniyalari.find((item) => item.id === sotuv.clientCompanyId);
  const responsible =
    sotuv.responsible ?? malumotlar.xodimlar.find((item) => item.id === (sotuv.responsibleId ?? sotuv.cashierId));
  const warehouse = sotuv.warehouse ?? malumotlar.omborlar.find((item) => item.id === sotuv.warehouseId);
  const indeks = malumotlar.qoldiqlar ? qoldiqIndeksi(malumotlar.qoldiqlar) : undefined;
  const items = sotuv.items?.map((item) => {
    const qoldiq = item.modificationId ? indeks?.get(item.modificationId) : undefined;

    if (!qoldiq?.modification) return item;

    return {
      ...item,
      modification: {
        id: item.modification?.id ?? qoldiq.modification.id,
        name: item.modification?.name ?? qoldiq.modification.name,
        product: item.modification?.product ?? qoldiq.modification.product,
      },
    };
  });

  return {
    ...sotuv,
    customer,
    clientCompany,
    responsible,
    warehouse,
    items,
  };
}

// Mijozlar ro'yxatida topilmagan sotuv mijozlari id bo'yicha bir marta so'raladi (muvaffaqiyatsiz bo'lsa ham qayta-qayta emas).
const mijozSorovlari = new Set<string>();

// Yangi olingan mijozlar do'kondagi ro'yxatga qo'shiladi va mijozi hali topilmagan sotuvlar qayta boyitiladi.
function mijozlarniQoshish(
  holat: {
    sotuvlar: Sotuv[];
    tanlanganSotuv: Sotuv | null;
    mijozlar: MijozTanlovi[];
    mijozKompaniyalari: MijozTanlovi[];
    xodimlar: XodimTanlovi[];
    omborlar: OmborTanlovi[];
    qoldiqlar?: QoldiqTanlovi[];
  },
  yangilar: MijozTanlovi[]
) {
  const mavjud = new Set(holat.mijozlar.map((mijoz) => mijoz.id));
  const qoshiladigan = yangilar.filter((mijoz) => mijoz.id && !mavjud.has(mijoz.id));
  if (qoshiladigan.length === 0) return null;
  const mijozlar = [...holat.mijozlar, ...qoshiladigan];
  const malumotlar = { ...holat, mijozlar };
  const boyitish = (sotuv: Sotuv) =>
    sotuv.customer || !sotuv.customerId ? sotuv : sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, malumotlar);
  return {
    mijozlar,
    sotuvlar: holat.sotuvlar.map(boyitish),
    tanlanganSotuv: holat.tanlanganSotuv ? boyitish(holat.tanlanganSotuv) : holat.tanlanganSotuv,
  };
}

// Mijoz yoki kompaniya kartasi tahrirlangach: sotuvga ulangan nusxa (nom, telefon, manzil) ham yangilanadi.
function sotuvdaMijozniYangilash(sotuv: Sotuv, mijoz: MijozTanlovi): Sotuv {
  return sotuv.customerId === mijoz.id || sotuv.customer?.id === mijoz.id
    ? { ...sotuv, customer: { ...sotuv.customer, ...mijoz } }
    : sotuv;
}

function sotuvdaKompaniyaniYangilash(sotuv: Sotuv, kompaniya: MijozTanlovi): Sotuv {
  return sotuv.clientCompanyId === kompaniya.id || sotuv.clientCompany?.id === kompaniya.id
    ? { ...sotuv, clientCompany: { ...sotuv.clientCompany, ...kompaniya } }
    : sotuv;
}

function royxatdaYangilash(royxat: MijozTanlovi[], yangi: MijozTanlovi) {
  return royxat.some((item) => item.id === yangi.id)
    ? royxat.map((item) => (item.id === yangi.id ? { ...item, ...yangi } : item))
    : [...royxat, yangi];
}

type SavdoState = {
  sotuvlar: Sotuv[];
  // Xato xabarini yopish muvaffaqiyatsiz yuklangan ro'yxatni to'liq qilib ko'rsatmasin.
  sotuvlarToliq: boolean;
  qaytarishlar: Qaytarish[];
  omborlar: OmborTanlovi[];
  mijozlar: MijozTanlovi[];
  mijozKompaniyalari: MijozTanlovi[];
  xodimlar: XodimTanlovi[];
  qoldiqlar: QoldiqTanlovi[];
  tanlanganSotuv: Sotuv | null;
  tafsilotYuklanmoqda: boolean;
  qoldiqYuklanmoqda: boolean;
  yuklanmoqda: boolean;
  amalBajarilmoqda: boolean;
  xatolik: string | null;
  // Sotuvlar ro'yxati va ma'lumotnomalar (ombor, mijoz, xodim). Qaytarishlar va ombor qoldig'i kerak bo'lganda alohida yuklanadi.
  boshlangichMalumotlarniYuklash: () => Promise<void>;
  // `kesh: true` — shu ombor qoldig'i yaqinda olingan bo'lsa qayta so'ralmaydi (sotuvni ochish, yangi sotuv oynasi).
  // Berilmasa qoldiq har doim yangidan olinadi (tasdiqlash, bekor qilish, inventarizatsiyadan keyin) va kesh yangilanadi.
  qoldiqlarniYuklash: (warehouseId?: string, sozlama?: { kesh?: boolean }) => Promise<void>;
  qaytarishlarniYuklash: () => Promise<void>;
  sotuvTafsilotiniYuklash: (sotuvId: string) => Promise<Sotuv | null>;
  yangiSotuvYaratish: (malumot: SotuvYaratishMalumoti) => Promise<Sotuv | null>;
  sotuvniYangilash: (
    sotuvId: string,
    malumot: Partial<SotuvYaratishMalumoti>
  ) => Promise<boolean>;
  sotuvniTasdiqlash: (sotuvId: string) => Promise<boolean>;
  // Muvaffaqiyatda to'lov natijasi (qarzdan ortiq naqd to'lovda: mijozga qaytim va hisobga o'tgan pul), aks holda null.
  sotuvgaTolovQoshish: (
    sotuvId: string,
    tolov: TolovQoshishMalumoti
  ) => Promise<TolovNatijasi | null>;
  // Tasdiqlangan sotuvdagi to'lovni o'zgartiradi: bekor qilish → tiklash → to'lovlarni yangilash → qayta tasdiqlash. Zanjir o'rtasida
  // to'xtasa qaysi bosqichda xato bergani qaytadi (shu bosqichdan davom ettirish mumkin); sotuv har doim backend holatiga moslanadi.
  tolovniTahrirlash: (
    sorov: TolovTahririSorovi,
    parametrlar?: TolovTahririParametrlari
  ) => Promise<
    | { ok: true; sotuv: Sotuv; nakladnoy: NakladnoyNatijasi | null }
    | { ok: false; bosqich: TolovTahririBosqichi | null; xato: string; kod: string | null }
  >;
  sotuvniBekorQilish: (sotuvId: string, sabab?: string) => Promise<boolean>;
  sotuvniOchirish: (sotuvId: string) => Promise<boolean>;
  sotuvniTiklash: (sotuvId: string) => Promise<boolean>;
  yangiQaytarishYaratish: (malumot: QaytarishYaratishMalumoti) => Promise<Qaytarish | null>;
  qaytarishTafsilotiniYuklash: (qaytarishId: string) => Promise<Qaytarish | null>;
  qaytarishniYangilash: (
    qaytarishId: string,
    malumot: Partial<QaytarishYaratishMalumoti>
  ) => Promise<Qaytarish | null>;
  qaytarishniTasdiqlash: (qaytarishId: string) => Promise<boolean>;
  qaytarishniBekorQilish: (qaytarishId: string) => Promise<boolean>;
  qaytarishniOchirish: (qaytarishId: string) => Promise<boolean>;
  qaytarishniTiklash: (qaytarishId: string) => Promise<boolean>;
  sotuvlarniBoyitish: (sotuvlar: Sotuv[]) => Sotuv[];
  // Mijozlar ro'yxatini boshlang'ich (og'ir) yuklashni kutmasdan oldindan yuklaydi: sotuvlar ro'yxatida mijoz nomi darrov chiqishi uchun.
  mijozlarniOldindanYuklash: () => Promise<void>;
  // Sotuvda biriktirilgan, lekin ro'yxatda topilmagan mijozlarni id bo'yicha olib, sotuvlarni yangilaydi.
  mijozlarniTuldirish: (idlar: string[]) => Promise<void>;
  // Mijoz yoki kompaniya kartasi tahrirlangach (nom, telefon, manzil): ro'yxat, sotuvlar va ochiq sotuv yangi ma'lumot bilan almashtiriladi.
  mijozMalumotiniYangilash: (mijoz: MijozTanlovi) => void;
  kompaniyaMalumotiniYangilash: (kompaniya: MijozTanlovi) => void;
  tanlanganSotuvniTozalash: () => void;
  xatolikniTozalash: () => void;
};

export const useSavdoStore = create<SavdoState>((set, get) => {
  let qoldiqSorovi = 0;
  let boshlangichSorov: Promise<void> | null = null;
  let qaytarishlarSorovi: Promise<void> | null = null;
  // Bir xil ombor qoldig'i (o'sha kesh obyekti) va o'sha katalog bilan birlashtirilgan natija qayta hisoblanmaydi va o'sha massiv qaytadi:
  // ochiq oynalar (Yangi sotuv) hamma narsani qayta hisoblamaydi.
  const birlashganlar = new WeakMap<{ qatorlar: QoldiqTanlovi[] }, { katalog: QoldiqTanlovi[]; natija: QoldiqTanlovi[] }>();
  async function birlashtirish(stock: { qatorlar: QoldiqTanlovi[] }, katalog: QoldiqTanlovi[]) {
    const tayyor = birlashganlar.get(stock);
    if (tayyor?.katalog === katalog) return tayyor.natija;
    const natija = await qoldiqNomlariniBoyitish(qoldiqlarniKatalogBilanBirlashtirish(stock.qatorlar, katalog));
    birlashganlar.set(stock, { katalog, natija });
    return natija;
  }
  async function qoldiqlarniKeshdanOlish(warehouseId: string | undefined, keshdan: boolean) {
    // Kesh o'tkazib yuborilsa qoldiq o'zgargan: boshqa omborlar va "hamma omborlar" nusxalari ham eskirgan hisoblanadi.
    if (!keshdan) malumotnomaKeshiniTozalash("qoldiqlar");
    const [stock, katalog] = await Promise.all([
      // Obyektga o'ralgan: kesh massivni nusxalaydi, obyekt esa o'sha qoladi (birlashtirish natijasi shunga bog'lanadi).
      malumotnomaniOlish("qoldiqlar", warehouseId || "hamma", async () => ({ qatorlar: await omborQoldiqlariniOlish(warehouseId) }), QOLDIQ_KESH_MUDDATI),
      katalogModifikatsiyalariniQoldiqTanlovigaOlish(),
    ]);
    return { stock, natija: await birlashtirish(stock, katalog) };
  }
  // Oxirgi ko'rsatilgan ombor qoldig'i: katalog fonda yangilansa aynan shu qoldiq yangi narx/nom bilan qayta birlashtiriladi
  // (ombor qoldig'i qayta so'ralmaydi — tarmoq so'rovi ham, kutilmagan xato toasti ham yo'q).
  let oxirgiQoldiq: { stock: { qatorlar: QoldiqTanlovi[] } } | null = null;
  // Yangi katalog yuklash davomida kelgan bo'lsa: o'sha yuklash eski katalogni olgan bo'lishi mumkin — u tugagach qayta yig'iladi.
  let katalogQaytaYigish = false;
  katalogYangilanishigaObuna(() => {
    if (get().qoldiqYuklanmoqda) {
      katalogQaytaYigish = true;
      return;
    }
    jimQaytaYigish();
  });
  function jimQaytaYigish() {
    if (!oxirgiQoldiq) return;
    const { stock } = oxirgiQoldiq;
    const sorov = qoldiqSorovi;
    // Jimgina: qoldiqYuklanmoqda yoqilmaydi (ochiq sotuv tugmalari o'chib-yonmaydi), xato ko'rsatilmaydi — keyingi yuklash qayta urinadi.
    void katalogModifikatsiyalariniQoldiqTanlovigaOlish(false, true).then((katalog) => birlashtirish(stock, katalog)).then((qoldiqlar) => {
      if (sorov !== qoldiqSorovi || get().qoldiqYuklanmoqda) return;
      set((state) => ({
        qoldiqlar,
        tanlanganSotuv: state.tanlanganSotuv ? sotuvniQoldiqNomlariBilanToldirish(state.tanlanganSotuv, qoldiqlar) : state.tanlanganSotuv,
      }));
    }, () => undefined);
  }
  let mijozlarSorovi: Promise<MijozTanlovi[]> | null = null;
  // StrictMode/remount va mijozlarni oldindan yuklash bir xil so'rovlarni ko'paytirmaydi.
  // Yakunlangach so'rov bo'shatiladi: keyingi yangilash yangi ma'lumot oladi.
  function mijozlarniBirMartaOlish() {
    mijozlarSorovi ??= mijozlarRoyxatiniOlish().finally(() => { mijozlarSorovi = null; });
    return mijozlarSorovi;
  }
  const tafsilotYuklagich = modalYuklagichYaratish<Sotuv>({
    boshlash: () => set({ tanlanganSotuv: null, tafsilotYuklanmoqda: true, amalBajarilmoqda: true, xatolik: null }),
    natija: (sotuv) => set({ tanlanganSotuv: sotuv }),
    xato: (error) => set({ xatolik: getApiErrorMessage(error) }),
    yakun: () => set({ tafsilotYuklanmoqda: false, amalBajarilmoqda: false }),
  });
  return ({
  sotuvlar: [],
  sotuvlarToliq: false,
  qaytarishlar: [],
  omborlar: [],
  mijozlar: [],
  mijozKompaniyalari: [],
  xodimlar: [],
  qoldiqlar: [],
  tanlanganSotuv: null,
  tafsilotYuklanmoqda: false,
  qoldiqYuklanmoqda: false,
  yuklanmoqda: false,
  amalBajarilmoqda: false,
  xatolik: null,

  boshlangichMalumotlarniYuklash: () => {
    if (boshlangichSorov) return boshlangichSorov;
    boshlangichSorov = (async () => {
    set({ yuklanmoqda: true, xatolik: null, sotuvlarToliq: false });

    try {
      // Qaytarishlar va ombor qoldig'i bu yerda olinmaydi: ularni faqat ayrim bo'limlar va oynalar ishlatadi (qaytarishlarniYuklash, qoldiqlarniYuklash).
      const [
        sotuvlar,
        omborlar,
        mijozlar,
        mijozKompaniyalari,
        xodimlar,
      ] = await Promise.all([
        sotuvlarRoyxatiniOlish(),
        omborlarRoyxatiniOlish(),
        mijozlarniBirMartaOlish(),
        mijozKompaniyalariRoyxatiniOlish(),
        xodimlarRoyxatiniOlish(),
      ]);

      // Yuklash davomida id bo'yicha olingan mijozlar (ro'yxatda yo'q edi) yangi ro'yxat ustidan yozilib ketmasin.
      const yuklanganIdlar = new Set(mijozlar.map((mijoz) => mijoz.id));
      const barchaMijozlar = [...mijozlar, ...get().mijozlar.filter((mijoz) => !yuklanganIdlar.has(mijoz.id))];
      const boglanganMalumotlar = { mijozlar: barchaMijozlar, mijozKompaniyalari, xodimlar, omborlar, qoldiqlar: get().qoldiqlar };

      set({
        sotuvlar: sotuvlar.map((sotuv) =>
          sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, boglanganMalumotlar)
        ),
        sotuvlarToliq: true,
        omborlar,
        mijozlar: barchaMijozlar,
        mijozKompaniyalari,
        xodimlar,
        yuklanmoqda: false,
      });
    } catch (error) {
      set({ yuklanmoqda: false, xatolik: getApiErrorMessage(error) });
    }
    })().finally(() => { boshlangichSorov = null; });
    return boshlangichSorov;
  },

  // Qaytarishlar faqat ularni ko'rsatadigan bo'limlar (Tarix, To'lovlar, Qaytarish) va qaytarish oynasi ochilganda olinadi.
  qaytarishlarniYuklash: () => {
    qaytarishlarSorovi ??= qaytarishlarRoyxatiniOlish()
      .then((qaytarishlar) => { set({ qaytarishlar }); })
      .catch((error) => { set({ xatolik: getApiErrorMessage(error) }); })
      .finally(() => { qaytarishlarSorovi = null; });
    return qaytarishlarSorovi;
  },

  qoldiqlarniYuklash: async (warehouseId, sozlama) => {
    const sorov = ++qoldiqSorovi;
    set({ qoldiqYuklanmoqda: true });
    try {
      const { stock, natija: qoldiqlar } = await qoldiqlarniKeshdanOlish(warehouseId, sozlama?.kesh === true);
      if (sorov === qoldiqSorovi) {
        oxirgiQoldiq = { stock };
        set((state) => ({
          qoldiqlar,
          // Sotuv qoldiqdan oldin ochilgan bo'lsa, mahsulot nomlari endi qo'shiladi.
          tanlanganSotuv: state.tanlanganSotuv ? sotuvniQoldiqNomlariBilanToldirish(state.tanlanganSotuv, qoldiqlar) : state.tanlanganSotuv,
        }));
      }
    } catch (error) {
      if (sorov === qoldiqSorovi) set({ xatolik: getApiErrorMessage(error) });
    } finally {
      if (sorov === qoldiqSorovi) {
        set({ qoldiqYuklanmoqda: false });
        // Yuklash paytida fonda yangi katalog kelgan: jimgina qayta yig'iladi (qoldiq keshdan, birlashtirish faqat katalog o'zgargan bo'lsa).
        if (katalogQaytaYigish) {
          katalogQaytaYigish = false;
          jimQaytaYigish();
        }
      }
    }
  },

  sotuvTafsilotiniYuklash: (sotuvId) =>
    tafsilotYuklagich.yuklash(async () => {
      const sotuv = await sotuvTafsilotiniOlish(sotuvId);
      return sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, get());
    }),

  yangiSotuvYaratish: async (malumot) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const sotuv = await sotuvYaratish(malumot);
      const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, get());
      set((state) => ({
        sotuvlar: [boyitilgan, ...state.sotuvlar],
        tanlanganSotuv: boyitilgan,
        amalBajarilmoqda: false,
      }));
      return boyitilgan;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return null;
    }
  },

  sotuvniYangilash: async (sotuvId, malumot) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const yangilangan = await sotuvniYangilashApi(sotuvId, malumot);
      const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(yangilangan, get());
      set((state) => ({
        sotuvlar: state.sotuvlar.map((sotuv) =>
          sotuv.id === sotuvId ? boyitilgan : sotuv
        ),
        tanlanganSotuv: boyitilgan,
        amalBajarilmoqda: false,
      }));
      return true;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return false;
    }
  },

  sotuvniTasdiqlash: async (sotuvId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const tekshiriladiganSotuv = await sotuvTafsilotiniOlish(sotuvId);

      if (
        sotuvQarzdorlikSummasi(tekshiriladiganSotuv) > 0 &&
        !tekshiriladiganSotuv.customerId &&
        !tekshiriladiganSotuv.customer?.id &&
        !tekshiriladiganSotuv.clientCompanyId &&
        !tekshiriladiganSotuv.clientCompany?.id
      ) {
        set({
          amalBajarilmoqda: false,
          xatolik: "Qarzga sotuv uchun xaridorni tanlang.",
        });
        return false;
      }

      const tasdiqlangan = await sotuvniTasdiqlash(sotuvId);
      // Tasdiqlash javobida `obyekt` ({ id, name }) yo'q, faqat `obyektId`: nomi tafsilotlardan olinadi (obyekt ko'rinishda yo'qolmasin).
      const yangilangan = tasdiqlangan.obyekt || !tekshiriladiganSotuv.obyekt ? tasdiqlangan : { ...tasdiqlangan, obyekt: tekshiriladiganSotuv.obyekt };
      const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(yangilangan, get());
      const warehouseId =
        yangilangan.warehouseId ?? get().sotuvlar.find((sotuv) => sotuv.id === sotuvId)?.warehouseId;
      if (warehouseId) {
        await get().qoldiqlarniYuklash(warehouseId);
      }
      set((state) => ({
        sotuvlar: state.sotuvlar.map((sotuv) =>
          sotuv.id === sotuvId ? boyitilgan : sotuv
        ),
        tanlanganSotuv: boyitilgan,
        amalBajarilmoqda: false,
      }));
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId } }));
      return true;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: tasdiqlashXatoligiMatni(error) });
      return false;
    }
  },

  sotuvgaTolovQoshish: async (sotuvId, tolov) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const { sotuv: yangilangan, qaytim, hisobga } = await sotuvgaTolovQoshishApi(sotuvId, tolov);
      if (yangilangan) {
        const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(yangilangan, get());
        set((state) => ({
          sotuvlar: state.sotuvlar.map((sotuv) =>
            sotuv.id === sotuvId ? boyitilgan : sotuv
          ),
          tanlanganSotuv: boyitilgan,
          amalBajarilmoqda: false,
        }));
      } else {
        // To'lov saqlangan, faqat yangi holatni olib bo'lmadi: muvaffaqiyat qaytadi, sotuv fonda qayta olinadi.
        set({ amalBajarilmoqda: false });
        void sotuvTafsilotiniFondaOlish(sotuvId).then((qayta) => {
          const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(qayta, get());
          set((state) => ({
            sotuvlar: state.sotuvlar.map((sotuv) => (sotuv.id === sotuvId ? boyitilgan : sotuv)),
            tanlanganSotuv: state.tanlanganSotuv?.id === sotuvId ? boyitilgan : state.tanlanganSotuv,
          }));
        }).catch(() => undefined);
      }
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId } }));
      return { qaytim, hisobga };
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return null;
    }
  },

  tolovniTahrirlash: async (sorov, parametrlar) => {
    set({ amalBajarilmoqda: true, xatolik: null });
    const sotuvniMoslash = (sotuv: Sotuv) => {
      const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, get());
      set((state) => ({
        sotuvlar: state.sotuvlar.map((item) => (item.id === sorov.sotuvId ? boyitilgan : item)),
        tanlanganSotuv: state.tanlanganSotuv?.id === sorov.sotuvId ? boyitilgan : state.tanlanganSotuv,
      }));
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId: sorov.sotuvId } }));
    };

    try {
      const yangilangan = await tolovniTahrirlashApi(sorov, parametrlar);
      // Zanjir tugadi: xabar yuborilmasa ham to'lov o'zgargan, shuning uchun nakladnoy xatosi natijaga xato bo'lib o'tmaydi. Yangilanish hodisasi
      // xabardan keyin yuboriladi: sotuv kartasidagi Telegram bloki yangi (navbatdagi) yozuvni o'qiydi.
      let nakladnoy: NakladnoyNatijasi | null = null;
      if (sorov.nakladnoyYuborish && !sorov.qoralama) {
        try {
          await nakladnoyniMijozgaYuborish(sorov.sotuvId);
          nakladnoy = { ok: true };
        } catch (xato) {
          nakladnoy = { ok: false, xato: getApiErrorMessage(xato) };
        }
      }
      sotuvniMoslash(yangilangan);
      // Bekor qilish va qayta tasdiqlash ombor qoldig'ini o'zgartirgan: qoldiq yangilanadi.
      const warehouseId = yangilangan.warehouseId ?? get().sotuvlar.find((sotuv) => sotuv.id === sorov.sotuvId)?.warehouseId;
      if (warehouseId) await get().qoldiqlarniYuklash(warehouseId);
      set({ amalBajarilmoqda: false });
      return { ok: true as const, sotuv: yangilangan, nakladnoy };
    } catch (error) {
      // Zanjir o'rtasida to'xtagan bo'lishi mumkin (sotuv bekor qilingan yoki qoralama holatida): ro'yxat va ochiq sotuv backend holatiga moslanadi.
      try {
        sotuvniMoslash(await sotuvTafsilotiniOlish(sorov.sotuvId));
      } catch {
        // Holat noma'lum — mavjud nusxa qoladi.
      }
      const bosqich = error instanceof TolovTahririXatosi ? error.bosqich : null;
      const sabab = error instanceof TolovTahririXatosi ? error.sabab : error;
      const xato = bosqich === "tasdiqlash" ? tasdiqlashXatoligiMatni(sabab) : getApiErrorMessage(sabab);
      set({ amalBajarilmoqda: false, xatolik: xato });
      return { ok: false as const, bosqich, xato, kod: xatolikKodi(sabab) ?? null };
    }
  },

  sotuvniOchirish: async (sotuvId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      await sotuvniOchirish(sotuvId);
      set((state) => ({
        sotuvlar: state.sotuvlar.filter((sotuv) => sotuv.id !== sotuvId),
        tanlanganSotuv: state.tanlanganSotuv?.id === sotuvId ? null : state.tanlanganSotuv,
        amalBajarilmoqda: false,
      }));
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId } }));
      return true;
    } catch (error) {
      // Xatolik toasti axios interceptor orqali allaqachon ko'rsatilgan.
      // Sotuv shu orada tasdiqlangan/o'chirilgan bo'lishi mumkin — ro'yxatni backend holatiga moslaymiz.
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      let haqiqiy: Sotuv | null = null;
      if (status === 400) {
        try {
          haqiqiy = sotuvniBoglanganMalumotlarBilanBoyitish(await sotuvTafsilotiniOlish(sotuvId), get());
        } catch {
          haqiqiy = null;
        }
      }
      set((state) => ({
        sotuvlar:
          status === 404
            ? state.sotuvlar.filter((sotuv) => sotuv.id !== sotuvId)
            : haqiqiy
              ? state.sotuvlar.map((sotuv) => (sotuv.id === sotuvId ? haqiqiy : sotuv))
              : state.sotuvlar,
        amalBajarilmoqda: false,
      }));
      // Boshqa sahifalardagi (masalan, Ombor → Amalga oshirilganlar) ro'yxat ham moslansin.
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId } }));
      return false;
    }
  },

  sotuvniTiklash: async (sotuvId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const tiklangan = await sotuvniTiklash(sotuvId);
      const mavjud = get().sotuvlar.find((sotuv) => sotuv.id === sotuvId);
      // Javobda bog'langan maydonlar (mijoz, mahsulotlar) bo'lmasligi mumkin — avvalgi nusxa bilan birlashtiramiz.
      const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish({ ...mavjud, ...tiklangan }, get());
      set((state) => ({
        sotuvlar: state.sotuvlar.map((sotuv) => (sotuv.id === sotuvId ? boyitilgan : sotuv)),
        tanlanganSotuv: state.tanlanganSotuv?.id === sotuvId ? boyitilgan : state.tanlanganSotuv,
        amalBajarilmoqda: false,
      }));
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId } }));
      return true;
    } catch {
      // Xatolik toasti axios interceptor orqali allaqachon ko'rsatilgan (masalan, tasdiqlangan qaytarishi bor sotuv).
      // Sotuv shu orada o'zgargan bo'lishi mumkin — backenddagi holatga moslaymiz.
      try {
        const haqiqiy = sotuvniBoglanganMalumotlarBilanBoyitish(await sotuvTafsilotiniOlish(sotuvId), get());
        set((state) => ({
          sotuvlar: state.sotuvlar.map((sotuv) => (sotuv.id === sotuvId ? haqiqiy : sotuv)),
          amalBajarilmoqda: false,
        }));
      } catch {
        set({ amalBajarilmoqda: false });
      }
      return false;
    }
  },

  sotuvniBekorQilish: async (sotuvId, sabab) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const yangilangan = await sotuvniBekorQilish(sotuvId, sabab);
      const boyitilgan = sotuvniBoglanganMalumotlarBilanBoyitish(yangilangan, get());
      const warehouseId =
        yangilangan.warehouseId ?? get().sotuvlar.find((sotuv) => sotuv.id === sotuvId)?.warehouseId;
      if (warehouseId) {
        await get().qoldiqlarniYuklash(warehouseId);
      }
      set((state) => ({
        sotuvlar: state.sotuvlar.map((sotuv) =>
          sotuv.id === sotuvId ? boyitilgan : sotuv
        ),
        // Ro'yxatdan (tafsilot oynasi ochilmagan holda) bekor qilinsa, oyna o'zi ochilib qolmasin.
        tanlanganSotuv: state.tanlanganSotuv?.id === sotuvId ? boyitilgan : state.tanlanganSotuv,
        amalBajarilmoqda: false,
      }));
      window.dispatchEvent(new CustomEvent("savdo:yangilandi", { detail: { sotuvId } }));
      return true;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return false;
    }
  },

  yangiQaytarishYaratish: async (malumot) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const qaytarish = await qaytarishYaratish(malumot);
      set((state) => ({
        qaytarishlar: [qaytarish, ...state.qaytarishlar],
        amalBajarilmoqda: false,
      }));
      return qaytarish;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return null;
    }
  },

  qaytarishTafsilotiniYuklash: async (qaytarishId) => {
    set({ amalBajarilmoqda: true, xatolik: null });
    try {
      const qaytarish = await qaytarishTafsilotiniOlish(qaytarishId);
      set({ amalBajarilmoqda: false });
      return qaytarish;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return null;
    }
  },

  qaytarishniYangilash: async (qaytarishId, malumot) => {
    set({ amalBajarilmoqda: true, xatolik: null });
    try {
      const yangilangan = await qaytarishniYangilash(qaytarishId, malumot);
      set((state) => ({
        qaytarishlar: state.qaytarishlar.map((qaytarish) =>
          qaytarish.id === qaytarishId ? yangilangan : qaytarish
        ),
        amalBajarilmoqda: false,
      }));
      return yangilangan;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return null;
    }
  },

  qaytarishniTasdiqlash: async (qaytarishId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      // POST /returns/{id}/confirm: refundAmount, debtReduction, ombor qoldig'i va kassa/balans yozuvlarini backend o'zi bajaradi.
      // Frontend qo'shimcha kassa operatsiyasi (CUSTOMER_REFUND) YARATMAYDI — aks holda pul ikki marta chiqib ketadi.
      const yangilangan = await qaytarishniTasdiqlash(qaytarishId);

      const [sotuvlar, qaytarishlar] = await Promise.all([
        sotuvlarRoyxatiniOlish(),
        qaytarishlarRoyxatiniOlish(),
      ]);
      const qoldiqlarniYangilashKerak = yangilangan.warehouseId;

      if (qoldiqlarniYangilashKerak) {
        await get().qoldiqlarniYuklash(qoldiqlarniYangilashKerak);
      }

      const boglanganMalumotlar = get();
      set({
        sotuvlar: sotuvlar.map((sotuv) =>
          sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, boglanganMalumotlar)
        ),
        qaytarishlar,
        amalBajarilmoqda: false,
      });
      return true;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return false;
    }
  },

  qaytarishniOchirish: async (qaytarishId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      await qaytarishniOchirish(qaytarishId);
      set((state) => ({
        qaytarishlar: state.qaytarishlar.filter((qaytarish) => qaytarish.id !== qaytarishId),
        amalBajarilmoqda: false,
      }));
      return true;
    } catch (error) {
      // Xatolik toasti axios interceptor orqali allaqachon ko'rsatilgan.
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      let haqiqiy: Qaytarish | null = null;
      if (status === 400) {
        try {
          haqiqiy = await qaytarishTafsilotiniOlish(qaytarishId);
        } catch {
          haqiqiy = null;
        }
      }
      set((state) => ({
        qaytarishlar:
          status === 404
            ? state.qaytarishlar.filter((qaytarish) => qaytarish.id !== qaytarishId)
            : haqiqiy
              ? state.qaytarishlar.map((qaytarish) => (qaytarish.id === qaytarishId ? haqiqiy : qaytarish))
              : state.qaytarishlar,
        amalBajarilmoqda: false,
      }));
      return false;
    }
  },

  qaytarishniTiklash: async (qaytarishId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const tiklangan = await qaytarishniTiklash(qaytarishId);
      set((state) => ({
        qaytarishlar: state.qaytarishlar.map((qaytarish) =>
          qaytarish.id === qaytarishId ? { ...qaytarish, ...tiklangan } : qaytarish
        ),
        amalBajarilmoqda: false,
      }));
      await sotuvVaQoldiqniYangilash(set, get, tiklangan.warehouseId);
      return true;
    } catch {
      // Xatolik toasti axios interceptor orqali allaqachon ko'rsatilgan.
      try {
        const haqiqiy = await qaytarishTafsilotiniOlish(qaytarishId);
        set((state) => ({
          qaytarishlar: state.qaytarishlar.map((qaytarish) => (qaytarish.id === qaytarishId ? haqiqiy : qaytarish)),
          amalBajarilmoqda: false,
        }));
      } catch {
        set({ amalBajarilmoqda: false });
      }
      return false;
    }
  },

  qaytarishniBekorQilish: async (qaytarishId) => {
    set({ amalBajarilmoqda: true, xatolik: null });

    try {
      const yangilangan = await qaytarishniBekorQilish(qaytarishId);
      set((state) => ({
        qaytarishlar: state.qaytarishlar.map((qaytarish) =>
          qaytarish.id === qaytarishId ? yangilangan : qaytarish
        ),
        amalBajarilmoqda: false,
      }));
      await sotuvVaQoldiqniYangilash(set, get, yangilangan.warehouseId);
      return true;
    } catch (error) {
      set({ amalBajarilmoqda: false, xatolik: getApiErrorMessage(error) });
      return false;
    }
  },

  // Server sahifasidan kelgan sotuvlarga mijoz, xodim va ombor nomlarini (yuklangan ro'yxatlardan) biriktiradi.
  sotuvlarniBoyitish: (sotuvlar) => sotuvlar.map((sotuv) => sotuvniBoglanganMalumotlarBilanBoyitish(sotuv, get())),

  mijozlarniOldindanYuklash: async () => {
    if (get().mijozlar.length > 0) return;
    try {
      const mijozlar = await mijozlarniBirMartaOlish();
      const yangi = mijozlarniQoshish(get(), mijozlar);
      if (yangi) set(yangi);
    } catch {
      // Asosiy yuklash mijozlarni o'zi qayta oladi; bu faqat nomlarni tezroq ko'rsatish uchun.
    }
  },

  mijozlarniTuldirish: async (idlar) => {
    const mavjud = new Set(get().mijozlar.map((mijoz) => mijoz.id));
    const kerak = Array.from(new Set(idlar))
      .filter((id) => id && !mavjud.has(id) && !mijozSorovlari.has(id))
      .slice(0, 25);
    if (kerak.length === 0) return;
    kerak.forEach((id) => mijozSorovlari.add(id));
    // Fon so'rovi: sotuvdagi mijoz o'chirilgan bo'lishi mumkin (404) — bu foydalanuvchiga xato sifatida ko'rsatilmaydi.
    const natijalar = await Promise.allSettled(kerak.map((id) => mijozlarApi.olish(id, true)));
    const topilgan = natijalar.flatMap((natija) =>
      natija.status === "fulfilled" && natija.value?.id ? [natija.value as unknown as MijozTanlovi] : []
    );
    const yangi = mijozlarniQoshish(get(), topilgan);
    if (yangi) set(yangi);
  },

  mijozMalumotiniYangilash: (mijoz) =>
    set((state) => ({
      mijozlar: royxatdaYangilash(state.mijozlar, mijoz),
      sotuvlar: state.sotuvlar.map((sotuv) => sotuvdaMijozniYangilash(sotuv, mijoz)),
      tanlanganSotuv: state.tanlanganSotuv ? sotuvdaMijozniYangilash(state.tanlanganSotuv, mijoz) : state.tanlanganSotuv,
    })),

  kompaniyaMalumotiniYangilash: (kompaniya) =>
    set((state) => ({
      mijozKompaniyalari: royxatdaYangilash(state.mijozKompaniyalari, kompaniya),
      sotuvlar: state.sotuvlar.map((sotuv) => sotuvdaKompaniyaniYangilash(sotuv, kompaniya)),
      tanlanganSotuv: state.tanlanganSotuv ? sotuvdaKompaniyaniYangilash(state.tanlanganSotuv, kompaniya) : state.tanlanganSotuv,
    })),

  tanlanganSotuvniTozalash: () => {
    tafsilotYuklagich.bekorQilish();
    set({ tanlanganSotuv: null, tafsilotYuklanmoqda: false, ...(get().tafsilotYuklanmoqda ? { amalBajarilmoqda: false } : {}) });
  },
  xatolikniTozalash: () => set({ xatolik: null }),
  });
});
