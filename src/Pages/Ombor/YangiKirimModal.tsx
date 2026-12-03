import AppSelect from "@/Components/ui/AppSelect";
import SummaMaydoni from "@/Components/common/SummaMaydoni";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { klaviaturaYonalishi } from "@/lib/royxatKlaviaturasi";
import {
  Barcode,
  Check,
  CheckSquare,
  Clock3,
  FileText,
  LoaderCircle,
  MessageSquare,
  Paperclip,
  PackagePlus,
  Plus,
  Square,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import AppModal from "@/Components/common/AppModal";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import XatoliMaydon, { MaydonXatosi } from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import { useOzgarishBormi } from "@/hooks/useOzgarishBormi";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import HujjatSanasiMaydoni from "@/Components/common/HujjatSanasi";
import { bugungiToshkentKuni, kunMatni, tahrirSanasi, toshkentKuni, yangiHujjatSanasi } from "@/lib/hujjatSanasi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { useOmborStore } from "@/store/omborStore";
import {
  birliklarApi,
  kategoriyalarApi,
  mahsulotlarApi,
  modifikatsiyalarApi,
} from "@/api/catalogApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import type { Kategoriya, OlchovBirligi } from "@/types/catalog";
import { hujjatRaqami, kodBilanTopish, modificationNomi, qoldiqMiqdori } from "./omborYordamchilari";
import { korsatiladiganValyuta, useValyuta, useYagonaValyuta, valyutaKodi, yagonaValyuta, type Valyuta } from "@/lib/valyuta";
import { narxValyutalari } from "@/lib/narxValyutasi";
import { kirimElementiniYigish, kirimHujjatValyutasi, kirimNarxiniOgirish, rejimNarxi, TANNARX_KASRI } from "./kirimValyuta";
import { seriyaYaroqlimi } from "@/lib/ishlabChiqarish";
import { mahsulotBirliklariApi } from "@/api/catalogApi";
import { TOVAR_BIRLIKLARI_HODISASI } from "@/hooks/useTovarBirliklari";
import { asosiyMiqdor, birlikTopish, koeffTekshiruvi, miqdorYaroqlimi, qabulBirliklari, variantBirliklari, type TovarBirligi } from "@/lib/kopBirlik";
import type { KirimHujjati, KirimOgohlantirishi, MahsulotModifikatsiyasi } from "@/types/ombor";
import { avtomatikKirimNomimi, birliklarniBirlashtirish, kirimIzohiniAjratish, kirimNotesiniYigish, kirimQatoriFormaga, saqlanganBirlik } from "@/lib/kirimTahriri";
import { inventoryDocumentsApi } from "@/api/inventoryDocumentsApi";
import { xatolikXabari } from "@/lib/toast";
import { RAQAM_YOQ } from "@/lib/hujjatRaqamiMatni";
import { HUJJAT_ILOVA_FORMATLARI, HUJJAT_ILOVA_TURLARI, HUJJAT_ILOVA_MAKS_HAJMI } from "@/lib/hujjatIlovalari";
import { kirimYetkazibBeruvchiNomi } from "@/lib/kirimYetkazibBeruvchi";
import MahsulotTanlov, { type MahsulotVarianti } from "./MahsulotTanlov";
import ShtrixKodMaydoni, { type SkanNatijasi } from "./ShtrixKodMaydoni";
import { UmumiyBirlikPaneli } from "./HujjatBirligi";
import { umumiyBirlikTovarda, umumiyBirlikVariantlari } from "@/lib/hujjatBirligi";
import { asosiyValyuta } from "@/lib/asosiyValyuta";

// Fayl: yangi tanlangan (`fayl`) — kirim saqlangach hujjat ilovalariga yuklanadi; eski hujjatdagi (`url`) — `note`dagi havola.
type Fayl = { id: string; nomi: string; url?: string; fayl?: File };

type Qator = {
  id: string;
  modificationId: string;
  warehouseId: string;
  quantity: number;
  // Seriyali tovar (jumbo rulon): har qator bitta rulon, `quantity` — og'irligi (kg).
  serial?: string;
  price: string;
  retailPrice: string;
  wholesalePrice: string;
  boshlangichRetail: number;
  boshlangichWholesale: number;
  boshlangichTanNarx: number;
  // Tannarx (kirim narxi) valyutasi; chakana va ulgurji narxlarning valyutasi alohida bo'lishi mumkin (berilmasa — tannarx valyutasi).
  currency: Valyuta;
  retailValyuta?: Valyuta;
  wholesaleValyuta?: Valyuta;
  // Bir valyutali rejimda katalog narxi boshqa valyutada edi va kurssiz o'girilmadi: summani tekshirish haqida ogohlantiriladi.
  valyutaTekshirish?: boolean;
  // Tovar birliklari (pochka, qop, korobka) mahsulot tanlangach yuklanadi; `birlikId` "" — asosiy birlik.
  birliklar: TovarBirligi[];
  birlikId: string;
  // Sanalgan qo'shimcha birlik (pochka) soni: backend haqiqiy koeffitsientni kartochka bilan solishtiradi.
  sanash: string;
  // Miqdor maydonida yozilayotgan matn: "24." kabi tugallanmagan kasr son (raqamga aylantirilsa 0 bo'lib qolar edi) maydonda saqlanadi.
  miqdorMatni: string | null;
  // Tahrirda saqlangan qatorning mahsulot nomi (katalog hali yuklanmagan bo'lsa ham ko'rinadi).
  nomi?: string;
};

// Tovar birliklari bir marta olinadi (bir tovar bir nechta qatorda ham so'rovni takrorlamaydi); xatolik kesh qilinmaydi.
const birlikKeshi = new Map<string, Promise<TovarBirligi[]>>();
// Mahsulot birliklari saqlanganda (Mahsulotlar → Birliklar) shu tovar keshi tozalanadi: yangi koeffitsient (1 l: 1 blok = 8) darhol olinadi.
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener(TOVAR_BIRLIKLARI_HODISASI, (event) => {
    const productId = (event as CustomEvent<string | undefined>).detail;
    if (productId) birlikKeshi.delete(productId);
    else birlikKeshi.clear();
  });
}
// Natija — shu variantga qo'llanadigan birliklar: variantning o'z qatori (1 l: 1 blok = 8), bo'lmasa umumiy (1 blok = 12).
function tovarBirliklari(productId: string, modificationId: string) {
  let sorov = birlikKeshi.get(productId);
  if (!sorov) {
    sorov = mahsulotBirliklariApi.olish(productId).catch(() => {
      birlikKeshi.delete(productId);
      return [] as TovarBirligi[];
    });
    birlikKeshi.set(productId, sorov);
  }
  return sorov.then((royxat) => variantBirliklari(royxat, modificationId));
}

// `tahrir` berilsa — oyna shu qoralama (DRAFT) bilan ochiladi va PATCH /inventory/purchases/:id bilan saqlaydi; maydonlar va qoidalar
// yaratish bilan bir xil.
type Props = { onClose: () => void; tahrir?: KirimHujjati };

// Server xatosini maydonga bog'lash: kalit — so'rov tanasidagi yo'l (qatorlar "items.<i>.price"; faqat to'liq qatorlar yuborilgani uchun
// tartibi ekrandagi qatorlar bilan bir xil). Yetkazib beruvchini shu oynada yaratishdagi `name` xatosi ham shu maydonga.
const KIRIM_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  supplierId: { maydonlar: ["supplierId", "name"], kodlar: ["supplier"], sozlar: ["yetkazib beruvchi", "поставщик"] },
  warehouseId: { maydonlar: ["warehouseId"], kodlar: ["warehouse"], sozlar: ["ombor topilmadi", "склад не найден"] },
  date: { maydonlar: ["date"], kodlar: ["date_in_future", "period_closed", "before_stock_take"], sozlar: ["hujjat sanasi", "дата документа"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["responsible"], sozlar: ["mas'ul xodim", "ответственн"] },
  note: { maydonlar: ["note"] },
  items: { maydonlar: ["items"], kodlar: ["serial_required", "quantity_not_whole", "unit_not_allowed", "unit_not_found"] },
};

// Yangi mahsulot oynasi: ikki so'rov (mahsulot, keyin modifikatsiya narxi) maydonlari.
const MAHSULOT_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  name: { maydonlar: ["name"] },
  barcode: { maydonlar: ["barcode"], kodlar: ["barcode"], sozlar: ["shtrix", "штрих"] },
  categoryId: { maydonlar: ["categoryId"], kodlar: ["category"], sozlar: ["kategoriya", "категори"] },
  unitId: { maydonlar: ["unitId"], kodlar: ["unit_not_found"], sozlar: ["o'lchov birlig", "единиц измерения"] },
  costPrice: { maydonlar: ["price.costPrice", "costPrice"] },
  retailPrice: { maydonlar: ["price.retailPrice", "retailPrice"] },
  wholesalePrice: { maydonlar: ["price.wholesalePrice", "wholesalePrice"] },
};

function yangiQator(warehouseId = ""): Qator {
  return {
    id: crypto.randomUUID(),
    modificationId: "",
    warehouseId,
    quantity: 1,
    price: "",
    retailPrice: "",
    wholesalePrice: "",
    boshlangichRetail: 0,
    boshlangichWholesale: 0,
    boshlangichTanNarx: 0,
    // Bir valyutali rejimda — rejim valyutasi (bo'sh qatorga yozilgan narx kurssiz o'giriladigan bo'lib qolmaydi).
    currency: yagonaValyuta() ?? asosiyValyuta(),
    birliklar: [],
    birlikId: "",
    sanash: "",
    miqdorMatni: null,
  };
}

const input =
  "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70";
// type="number" maydonlarda `size` ishlamaydi: kenglik 0 + min 100% — maydon ustunni cho'zmaydi, lekin katakni to'liq egallaydi.
const USTUN_KENGLIGIDA = { width: 0, minWidth: "100%" } as const;

const inputSm =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70";

export default function YangiKirimModal({ onClose, tahrir }: Props) {
  const { t } = useTranslation("ombor_bosh");
  const store = useOmborStore();
  const { t: tm } = useTranslation("ombor_modal");
  const { kurs, kursBor } = useValyuta();
  // Bir valyutali rejim (Faqat so'm / Faqat dollar): hamma narx shu valyutada, valyuta tanlovi va kurs talabi yo'q.
  const yagona = useYagonaValyuta();
  // Tahrirda narxlar hujjat valyutasida ko'rinadi (dollardagi kirim so'mga o'girilib ko'rsatilmaydi).
  const [narxValyutasi, setNarxValyutasi] = useState<Valyuta>(() => (tahrir ? valyutaKodi(tahrir.currency) : korsatiladiganValyuta()));
  const amaldagiKurs = kursBor ? kurs : null;
  const birinchiOmbor =
    store.omborlar.find((item) => item.isActive !== false)?.id ?? store.omborlar[0]?.id ?? "";

  // Tahrirda saqlangan izoh qismlari (nom, izoh, fayllar) o'z maydonlariga qaytadi.
  const [saqlanganIzoh] = useState(() => (tahrir ? kirimIzohiniAjratish(tahrir.note) : null));
  const [boshlangichSana] = useState(() => (tahrir ? toshkentKuni(tahrir.date ?? tahrir.createdAt) || bugungiToshkentKuni() : bugungiToshkentKuni()));
  const [kirimNomi, setKirimNomi] = useState(() =>
    // Tahrirda faqat saqlangan (qo'lda yozilgan) nom; bo'sh bo'lsa maydonda hujjat raqami placeholder sifatida ko'rinadi va `note`ga yozilmaydi.
    tahrir
      ? saqlanganIzoh?.nomi ?? ""
      : t("yangiKirim.defaultName", { number: store.kirimlar.length + 1 })
  );
  const [supplierQuery, setSupplierQuery] = useState(() => (tahrir ? kirimYetkazibBeruvchiNomi(tahrir, store.yetkazibBeruvchilar) : ""));
  const [supplierId, setSupplierId] = useState(tahrir?.supplierId ?? "");
  const [supplierOchiq, setSupplierOchiq] = useState(false);
  // Yetkazib beruvchi ro'yxatida klaviatura bilan belgilangan qator (oxirgisi — "Yangi qo'shish", bo'lsa).
  const [supplierFaol, setSupplierFaol] = useState(-1);
  const supplierRef = useRef<HTMLDivElement | null>(null);
  const [responsibleId, setResponsibleId] = useState(tahrir?.responsibleId ?? "");
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);

  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  useEffect(() => {
    // Kirim hujjatining mas'ul xodimi har doim tizimga real kirgan
    // foydalanuvchi bo'lishi kerak. Tahrirda saqlangan mas'ul o'zgarmaydi.
    if (joriyProfil?.id && !tahrir?.responsibleId) setResponsibleId(joriyProfil.id);
  }, [joriyProfil, tahrir?.responsibleId]);

  const [note, setNote] = useState(saqlanganIzoh?.izoh ?? "");
  // Hujjat sanasi: bugun yoki o'tgan kun (kelajak yo'q); o'tgan kun tanlansa backend hujjatni shu kunning oxirida yozadi.
  const [hujjatSanasi, setHujjatSanasi] = useState(boshlangichSana);
  const [qatorlar, setQatorlar] = useState<Qator[]>(() =>
    tahrir?.items?.length ? tahrir.items.map((item) => saqlanganQator(item)) : [yangiQator(tahrir?.warehouseId || birinchiOmbor)]
  );
  // Tovar birliklari fonda yuklanadi — ular foydalanuvchi o'zgarishi emas.
  const ozgarishBor = useOzgarishBormi({ kirimNomi, supplierId, note, hujjatSanasi, qatorlar: qatorlar.map((row) => ({ ...row, birliklar: undefined })) });
  // Klaviatura bilan tez kiritish: keyingi fokus (mahsulot ro'yxati, miqdor yoki tannarx maydoni).
  const { t: tk } = useTranslation("ombor_kichik");
  const [fokus, setFokus] = useState<{ qatorId: string; maydon: "mahsulot" | "miqdor" | "narx"; n: number } | null>(null);
  const fokusNavbati = useRef(0);
  const qatorlarRef = useRef<HTMLDivElement | null>(null);
  const mahsulotVariantlari = useMemo<MahsulotVarianti[]>(
    () => store.modifikatsiyalar.map((item) => ({ id: item.id, modification: item })),
    [store.modifikatsiyalar]
  );

  // Mahsulot ro'yxatini ochishni MahsulotTanlov o'zi bajaradi (`ochishSorovi`); qolgan maydonlarga fokusni shu yerda beramiz.
  useEffect(() => {
    if (!fokus) return;
    if (fokus.maydon !== "mahsulot") {
      const maydon = qatorlarRef.current?.querySelector<HTMLInputElement>(
        `input[data-kirim-${fokus.maydon}="${fokus.qatorId}"]`
      );
      maydon?.focus();
      maydon?.select();
    }
    setFokus(null);
  }, [fokus]);
  const [tanlangan, setTanlangan] = useState<Set<string>>(new Set());
  const [xato, setXato] = useState("");
  const fx = useMaydonXatolari(KIRIM_XATO_QOIDALARI);
  const [ogohlantirishlar,setOgohlantirishlar] = useState<KirimOgohlantirishi[]>([]);
  const [yaratishOchiqUchun, setYaratishOchiqUchun] = useState<string | null>(null);
  const [fayllar, setFayllar] = useState<Fayl[]>(saqlanganIzoh?.fayllar ?? []);
  // Tahrirda kirimga avval biriktirilgan fayllar (hujjat ilovalari) — faqat ko'rsatiladi, qayta yuklanmaydi.
  const [ilovalar, setIlovalar] = useState<Array<{ id: string; nomi: string }>>([]);
  useEffect(() => {
    if (!tahrir?.id) return;
    let faol = true;
    Promise.resolve(inventoryDocumentsApi.attachments("PURCHASE", tahrir.id))
      .then((royxat) => {
        if (faol && Array.isArray(royxat)) setIlovalar(royxat.map((ilova) => ({ id: ilova.id, nomi: ilova.originalName || ilova.fileName })));
      })
      .catch(() => {});
    return () => { faol = false; };
  }, [tahrir?.id]);

  // Tahrir: saqlangan qatorlarning birliklari (pochka, qop) yuklanadi — birlikda kiritilgan qator o'z birligida ko'rinadi.
  useEffect(() => {
    if (!tahrir?.items?.length) return;
    let faol = true;
    tahrir.items.forEach((item, index) => {
      const productId = store.modifikatsiyalar.find((mod) => mod.id === item.modificationId)?.productId ?? item.modification?.productId;
      const qatorId = qatorlar[index]?.id;
      if (!productId || !qatorId) return;
      void tovarBirliklari(productId, item.modificationId).then((birliklar) => {
        if (faol) yangilash(qatorId, { birliklar: birliklarniBirlashtirish(birliklar, saqlanganBirlik(item)) });
      });
    });
    return () => { faol = false; };
    // Faqat oyna ochilganda bir marta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [faylYuklanmoqda, setFaylYuklanmoqda] = useState(false);
  const faylInputRef = useRef<HTMLInputElement | null>(null);

  async function faylTanlandi(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setXato("");
    // Fayl `note`ga havola bo'lib yozilmaydi (izoh yetkazib beruvchiga botda boradi): kirim saqlangach hujjat ilovalariga yuklanadi.
    if (file.size > HUJJAT_ILOVA_MAKS_HAJMI) return setXato("yangiKirim.errors.fileTooLarge");
    if (!HUJJAT_ILOVA_TURLARI.has(file.type)) return setXato("yangiKirim.errors.fileFormat");
    setFayllar((joriy) => [...joriy, { id: crypto.randomUUID(), nomi: file.name, fayl: file }]);
  }

  // Kirim saqlangach yangi fayllar hujjat ilovalariga ("Biriktirilgan fayllar") yuklanadi; yuklanmaganlar xabarda ko'rsatiladi.
  async function fayllarniYuklash(hujjatId: string) {
    const yangi = fayllar.filter((item) => item.fayl);
    if (yangi.length === 0) return;
    setFaylYuklanmoqda(true);
    const yuklanmagan: string[] = [];
    const yuklangan = new Set<string>();
    for (const item of yangi) {
      try {
        await inventoryDocumentsApi.upload("PURCHASE", hujjatId, item.fayl!);
        yuklangan.add(item.id);
      } catch {
        yuklanmagan.push(item.nomi);
      }
    }
    // Yuklanganlar ro'yxatdan olinadi: tasdiqlash xato bersa va qayta saqlansa, ular ikkinchi marta yuklanmaydi.
    setFayllar((joriy) => joriy.filter((item) => !yuklangan.has(item.id)));
    setFaylYuklanmoqda(false);
    if (yuklanmagan.length) xatolikXabari(t("yangiKirim.errors.filesNotUploaded", { names: yuklanmagan.join(", ") }));
  }

  function faylniOchirish(id: string) {
    setFayllar((joriy) => joriy.filter((item) => item.id !== id));
  }

  const jami = useMemo(() => {
    try {
      return qatorlar.reduce((sum, row) => {
        const item = kirimElementiniYigish({ ...row, birlik: birlikTopish(row.birliklar, row.birlikId) }, amaldagiKurs, yagona ?? asosiyValyuta());
        return sum + item.quantity * item.price;
      }, 0);
    } catch { return null; }
  }, [qatorlar, amaldagiKurs, yagona]);
  const kursKerak = !yagona && qatorlar.some((row) => row.modificationId && row.currency === "USD") && !kursBor;
  const tekshiriladiganlar = yagona ? qatorlar.filter((row) => row.modificationId && row.valyutaTekshirish) : [];

  // Rejim forma ochiq turganda bir valyutaliga o'tsa (masalan, keshdagi rejim backenddan yangilansa), qatorlar rejim valyutasiga o'tadi.
  useEffect(() => {
    if (!yagona) return;
    setQatorlar((rows) => {
      const boshqa = (row: Qator) => row.currency !== yagona || (row.retailValyuta ?? yagona) !== yagona || (row.wholesaleValyuta ?? yagona) !== yagona;
      if (!rows.some(boshqa)) return rows;
      return rows.map((row) => boshqa(row)
        ? { ...row, currency: yagona, retailValyuta: yagona, wholesaleValyuta: yagona, valyutaTekshirish: row.valyutaTekshirish || Boolean(row.modificationId) }
        : row);
    });
  }, [yagona]);

  // Har bir narx o'z valyutasida saqlanadi: tannarx — `currency`, chakana va ulgurji — o'z valyutasida (berilmasa tannarxniki).
  function maydonValyutasi(row: Qator, maydon: "price" | "retailPrice" | "wholesalePrice"): Valyuta {
    if (maydon === "retailPrice") return row.retailValyuta ?? row.currency;
    if (maydon === "wholesalePrice") return row.wholesaleValyuta ?? row.currency;
    return row.currency;
  }

  // Ko'rsatiladigan valyuta: kurs bor bo'lsa tanlangan valyuta, aks holda narxning o'z valyutasi.
  function korsatishValyutasi(row: Qator, maydon: "price" | "retailPrice" | "wholesalePrice"): Valyuta {
    if (yagona) return yagona;
    return !kursBor ? maydonValyutasi(row, maydon) : narxValyutasi;
  }

  function narxQiymati(row: Qator, maydon: "price" | "retailPrice" | "wholesalePrice") {
    if (row[maydon] === "") return "";
    const qiymat = kirimNarxiniOgirish(Number(row[maydon]), maydonValyutasi(row, maydon), korsatishValyutasi(row, maydon), amaldagiKurs);
    // Tan narx 4 xonagacha ($0.5625), sotuv va ulgurji narxlar avvalgidek 2 xona.
    const kasr = maydon === "price" ? 10 ** TANNARX_KASRI : 100;
    return Math.round(qiymat * kasr) / kasr;
  }

  function narxniKiritish(row: Qator, maydon: "price" | "retailPrice" | "wholesalePrice", qiymat: string) {
    if (qiymat !== "" && (!Number.isFinite(Number(qiymat)) || Number(qiymat) < 0)) return;
    const asl = qiymat === "" ? "" : String(kirimNarxiniOgirish(Number(qiymat), korsatishValyutasi(row, maydon), maydonValyutasi(row, maydon), amaldagiKurs));
    yangilash(row.id, { [maydon]: asl });
  }

  // Summa (hujjat valyutasida hisoblangan) ko'rinishi: bir valyutali rejimda shu valyuta (o'girilmaydi), aks holda so'm yoki tanlangan valyuta.
  function summaMatni(summa: number | null) {
    if (summa === null) return "—";
    const valyuta = yagona ?? (kursBor ? narxValyutasi : "UZS");
    const qiymat = kirimNarxiniOgirish(summa, yagona ?? asosiyValyuta(), valyuta, amaldagiKurs);
    const matn = qiymat.toLocaleString("uz-UZ", { maximumFractionDigits: 2 });
    return valyuta === "USD" ? `$${matn}` : `${matn} so'm`;
  }
  function jamiMatni() {
    return summaMatni(jami);
  }
  // Qator summasi = tan narxi × soni (birlik va valyuta "Umumiy summa" bilan bir xil hisoblanadi); mahsulot tanlanmagan bo'lsa — null.
  function qatorSummasi(row: Qator) {
    if (!row.modificationId) return null;
    try {
      const item = kirimElementiniYigish({ ...row, birlik: birlikTopish(row.birliklar, row.birlikId) }, amaldagiKurs, yagona ?? asosiyValyuta());
      const summa = item.quantity * item.price;
      return Number.isFinite(summa) ? summa : null;
    } catch {
      return null;
    }
  }
  const bugun = new Intl.DateTimeFormat("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  useEffect(() => {
    function tashqariBosildi(event: MouseEvent) {
      if (supplierRef.current && !supplierRef.current.contains(event.target as Node)) {
        setSupplierOchiq(false);
      }
    }
    document.addEventListener("pointerdown", tashqariBosildi);
    return () => document.removeEventListener("pointerdown", tashqariBosildi);
  }, []);

  const supplierMoslari = useMemo(() => {
    const q = supplierQuery.trim().toLowerCase();
    if (!q) return store.yetkazibBeruvchilar;
    return store.yetkazibBeruvchilar.filter((item) =>
      (item.name ?? item.fullName ?? "").toLowerCase().includes(q)
    );
  }, [store.yetkazibBeruvchilar, supplierQuery]);

  const aynanMosSupplier = store.yetkazibBeruvchilar.some(
    (item) => (item.name ?? item.fullName ?? "").trim().toLowerCase() === supplierQuery.trim().toLowerCase()
  );

  function supplierTanlash(id: string, name: string) {
    fx.tozala("supplierId");
    setSupplierId(id);
    setSupplierQuery(name);
    setSupplierOchiq(false);
    setSupplierFaol(-1);
  }

  // Ro'yxatdagi tanlanadigan qatorlar soni: mos yetkazib beruvchilar + (yozilgan nom yangi bo'lsa) "Qo'shish" qatori.
  const supplierQatorSoni = supplierMoslari.length + (supplierQuery.trim() && !aynanMosSupplier ? 1 : 0);

  // Savdodagi mijoz tanlovidek: ↓/↑ — yurish (yopiq bo'lsa ochadi), Enter — tanlash yoki yangisini qo'shish, Esc — yopish, Tab — yopib o'tish.
  function supplierKlaviaturasi(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      if (!supplierOchiq) return;
      event.preventDefault();
      event.stopPropagation();
      setSupplierOchiq(false);
      setSupplierFaol(-1);
      return;
    }
    if (event.key === "Tab") {
      setSupplierOchiq(false);
      setSupplierFaol(-1);
      return;
    }
    if (!supplierOchiq) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setSupplierOchiq(true);
        const tanlangan = supplierMoslari.findIndex((item) => item.id === supplierId);
        setSupplierFaol(tanlangan >= 0 ? tanlangan : 0);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const item = supplierMoslari[supplierFaol];
      if (item) supplierTanlash(item.id, item.name ?? item.fullName ?? item.id);
      else if (supplierFaol === supplierMoslari.length && supplierQatorSoni > supplierMoslari.length && !store.amalBajarilmoqda) void yangiSupplierQoshish();
      return;
    }
    const keyingi = klaviaturaYonalishi(event.key, supplierFaol, supplierQatorSoni);
    if (keyingi !== null && event.key !== "Home" && event.key !== "End") {
      event.preventDefault();
      setSupplierFaol(keyingi);
    }
  }

  // Belgilangan qator ro'yxatda ko'rinib tursin.
  useEffect(() => {
    if (!supplierOchiq || supplierFaol < 0) return;
    supplierRef.current?.querySelector<HTMLElement>(`[data-yetkazib-royxati] [id="kirim-yetkazib-${supplierFaol}"]`)?.scrollIntoView({ block: "nearest" });
  }, [supplierOchiq, supplierFaol]);

  async function yangiSupplierQoshish() {
    const nomi = supplierQuery.trim();
    if (!nomi) return;
    const ok = await fx.kuzat(() => store.yetkazibBeruvchiYaratish({ name: nomi }));
    if (!ok) return;
    const yaratilgan = useOmborStore.getState().yetkazibBeruvchilar[0];
    if (yaratilgan) supplierTanlash(yaratilgan.id, yaratilgan.name ?? nomi);
  }

  function yangilash(id: string, value: Partial<Qator>) {
    setQatorlar((rows) => rows.map((row) => (row.id === id ? { ...row, ...value } : row)));
  }

  function mahsulotTanlash(id: string, modificationId: string) {
    const mod = store.modifikatsiyalar.find((item) => item.id === modificationId);
    yangilash(id, katalogQiymatlari(modificationId, mod));
    if (mod?.productId) void tovarBirliklari(mod.productId, modificationId).then((birliklar) => {
      // "Umumiy birlik" tanlangan bo'lsa yangi mahsulot shu birlikda qabul qilinadi (birligi bo'lsa; tannarx — asosiy narx × koeffitsient).
      const unitId = umumiyBirlikRef.current;
      const birlik = unitId ? umumiyBirlikTovarda(birliklar, unitId, (item) => item.qabul) : undefined;
      setQatorlar((rows) => rows.map((row) => {
        if (row.id !== id || row.modificationId !== modificationId) return row;
        return birlik && !row.birlikId ? birlikdagiQator({ ...row, birliklar }, birlik.unitId) : { ...row, birliklar };
      }));
    });
  }

  // Tanlangan mahsulotning katalogdagi narxlari (tannarx, chakana, ulgurji) va ularning valyutalari.
  function katalogQiymatlari(modificationId: string, mod?: MahsulotModifikatsiyasi): Partial<Qator> {
    const valyutalar = narxValyutalari(mod?.price);
    // Bir valyutali rejimda narxlar rejim valyutasida (boshqa valyutadagi eski narx kurs bo'lsa o'giriladi); ikki valyutada — o'zgarishsiz.
    const tan = rejimNarxi(Number(mod?.price?.costPrice ?? 0), valyutalar.cost, yagona, amaldagiKurs, TANNARX_KASRI);
    const chakana = rejimNarxi(Number(mod?.price?.retailPrice ?? 0), valyutalar.retail, yagona, amaldagiKurs);
    const ulgurji = rejimNarxi(Number(mod?.price?.wholesalePrice ?? 0), valyutalar.wholesale, yagona, amaldagiKurs);
    const cost = tan.qiymat;
    const retail = chakana.qiymat;
    const wholesale = ulgurji.qiymat;
    return {
      modificationId,
      serial: "",
      price: cost ? String(cost) : "",
      retailPrice: retail ? String(retail) : "",
      wholesalePrice: wholesale ? String(wholesale) : "",
      boshlangichRetail: retail,
      boshlangichWholesale: wholesale,
      boshlangichTanNarx: cost,
      // Har bir narxning o'z valyutasi: kirim narxi (tannarx) costCurrency'da, chakana/ulgurji o'z valyutasida.
      currency: yagona ?? valyutalar.cost,
      retailValyuta: yagona ?? valyutalar.retail,
      wholesaleValyuta: yagona ?? valyutalar.wholesale,
      valyutaTekshirish: tan.tekshirish || chakana.tekshirish || ulgurji.tekshirish,
      birliklar: [],
      birlikId: "",
      sanash: "",
    };
  }

  // Saqlangan qoralama qatori forma qatoriga: son va narx saqlangan birlikda, narx hujjat valyutasida; chakana/ulgurji — katalogdan.
  function saqlanganQator(item: NonNullable<KirimHujjati["items"]>[number]): Qator {
    const mod = store.modifikatsiyalar.find((m) => m.id === item.modificationId) ?? item.modification;
    const forma = kirimQatoriFormaga(item);
    return {
      ...yangiQator(tahrir?.warehouseId || birinchiOmbor),
      ...katalogQiymatlari(item.modificationId, mod),
      quantity: forma.quantity,
      price: String(forma.price),
      currency: yagona ?? valyutaKodi(tahrir?.currency),
      // Birliklar yuklanguncha saqlangan birlik qatorda turadi (`unitId` yo'qolmaydi).
      birliklar: birliklarniBirlashtirish([], saqlanganBirlik(item)),
      birlikId: forma.birlikId,
      serial: forma.serial,
      nomi: mod ? modificationNomi(mod) : undefined,
    };
  }

  // Qabul birligini almashtirish: tannarx yangi birlikdagi narxga (asosiy narx × koeffitsient) o'tadi.
  function birlikdagiQator(row: Qator, birlikId: string): Qator {
    const birlik = birlikTopish(row.birliklar, birlikId);
    const koeff = birlik && !birlik.asosiy ? birlik.koeff : 1;
    const narx = Math.round(row.boshlangichTanNarx * koeff * 10 ** TANNARX_KASRI) / 10 ** TANNARX_KASRI;
    return { ...row, birlikId, price: narx ? String(narx) : "", sanash: "" };
  }
  function birlikniOzgartirish(row: Qator, birlikId: string) {
    const yangi = birlikdagiQator(row, birlikId);
    yangilash(row.id, { birlikId: yangi.birlikId, price: yangi.price, sanash: yangi.sanash });
  }

  // "Umumiy birlik": hamma qatorni (va keyin qo'shiladiganlarni) bir yo'la qabul birligiga (korobka, qop) yoki asosiy birlikka o'tkazish —
  // qatorda birlik almashtirgandek (tannarx shu birlikdagi narxga). Shu birligi yo'q tovarlar o'z birligida qoladi.
  const { t: tb } = useTranslation("ombor_kichik");
  const [umumiyBirlik, setUmumiyBirlik] = useState<string | null>(null);
  const [birlikXabari, setBirlikXabari] = useState("");
  const umumiyBirlikRef = useRef<string | null>(null);
  const umumiyVariantlar = umumiyBirlikVariantlari(qatorlar.filter((row) => row.modificationId).map((row) => row.birliklar), (birlik) => birlik.qabul);
  function umumiyBirlikniTanlash(unitId: string) {
    setUmumiyBirlik(unitId);
    umumiyBirlikRef.current = unitId;
    // Natija joriy qatorlardan darhol hisoblanadi (xabardagi son to'g'ri chiqishi uchun — updater funksiyasi keyinroq ishlaydi).
    let qolgan = 0;
    const yangi = qatorlar.map((row) => {
      if (!row.modificationId) return row;
      if (!unitId) return row.birlikId ? birlikdagiQator(row, "") : row;
      const birlik = umumiyBirlikTovarda(row.birliklar, unitId, (item) => item.qabul);
      if (!birlik) {
        qolgan += 1;
        return row;
      }
      return row.birlikId === birlik.unitId ? row : birlikdagiQator(row, birlik.unitId);
    });
    setQatorlar(yangi);
    fx.tozala(...qatorlar.flatMap((_, index) => [`items.${index}.quantity`, `items.${index}.unitId`, `items.${index}.price`]));
    const nom = umumiyVariantlar.find((variant) => variant.unitId === unitId)?.nom ?? "";
    setBirlikXabari(unitId && qolgan > 0 ? tb("hujjatBirligi.umumiy.skipped", { count: qolgan, unit: nom }) : "");
  }

  // Yig'ish uchun qatorning tanlangan birligi va sanash birligi (kirimda `canReceive: false` pochka ham sanash uchun bo'ladi).
  function qatorBirliklari(row: Qator) {
    const birlik = birlikTopish(row.birliklar, row.birlikId);
    const sanashBirligi = row.birliklar.find((item) => !item.asosiy && item.unitId !== row.birlikId && !item.qabul)
      ?? row.birliklar.find((item) => !item.asosiy && item.unitId !== row.birlikId);
    return { birlik, sanashBirligi };
  }

  function fokusSoralish(qatorId: string, maydon: "mahsulot" | "miqdor" | "narx") {
    fokusNavbati.current += 1;
    setFokus({ qatorId, maydon, n: fokusNavbati.current });
  }

  // Qator oxirida Enter: keyingi qatorga o'tadi. Keyingi qator yo'q bo'lsa va joriy qatorda mahsulot bor bo'lsa,
  // yangi qator qo'shiladi va uning mahsulot ro'yxati ochiladi.
  function keyingiQatorgaOtish(qatorId: string) {
    const index = qatorlar.findIndex((row) => row.id === qatorId);
    const joriy = qatorlar[index];
    if (!joriy?.modificationId) return;
    const keyingi = qatorlar[index + 1];
    if (keyingi) {
      fokusSoralish(keyingi.id, keyingi.modificationId ? "miqdor" : "mahsulot");
      return;
    }
    const yangi = yangiQator(qatorlar[0]?.warehouseId || birinchiOmbor);
    setQatorlar((rows) => [...rows, yangi]);
    fokusSoralish(yangi.id, "mahsulot");
  }

  // Shtrix-kod (yoki artikul) to'liq mos kelsa mahsulot qo'shiladi; qator bor bo'lsa miqdori 1 taga oshadi (takror qator yo'q).
  function kodniQoshish(kod: string): SkanNatijasi {
    const mos = kodBilanTopish(store.modifikatsiyalar, kod, (item) => item);
    if (mos.length === 0) return { xato: true, matn: tk("shtrixKod.notFound") };
    if (mos.length > 1) return { xato: true, matn: tk("shtrixKod.ambiguous") };
    const mod = mos[0];
    const nom = modificationNomi(mod);
    // Seriyali tovarda har rulon alohida qator: miqdor qo'shilmaydi.
    const bor = mod.product?.trackSerial ? undefined : qatorlar.find((row) => row.modificationId === mod.id);
    if (bor) {
      const yangiMiqdor = Number(bor.quantity || 0) + 1;
      yangilash(bor.id, { quantity: yangiMiqdor });
      return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: yangiMiqdor }) };
    }
    const bosh = qatorlar.find((row) => !row.modificationId);
    if (bosh) {
      mahsulotTanlash(bosh.id, mod.id);
      return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: bosh.quantity || 1 }) };
    }
    const yangi = yangiQator(qatorlar[0]?.warehouseId || birinchiOmbor);
    setQatorlar((rows) => [...rows, yangi]);
    mahsulotTanlash(yangi.id, mod.id);
    return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: 1 }) };
  }

  function barchasiniBelgilash() {
    setTanlangan((joriy) =>
      joriy.size === qatorlar.length ? new Set() : new Set(qatorlar.map((row) => row.id))
    );
  }

  function belgilashniAlmashtirish(id: string) {
    setTanlangan((joriy) => {
      const nusxa = new Set(joriy);
      if (nusxa.has(id)) nusxa.delete(id);
      else nusxa.add(id);
      return nusxa;
    });
  }

  function tanlanganlarniOchirish() {
    fx.tozala("items");
    setQatorlar((rows) => (rows.length > tanlangan.size ? rows.filter((row) => !tanlangan.has(row.id)) : rows));
    setTanlangan(new Set());
  }

  // Avtomatik nom `note`ga yozilmaydi: "Kirim hujjati #N" (uz va ru shablon — boshqa tilda yaratilgan kirim ham), eski kod yozgan
  // raqamsiz nom va hujjat raqami.
  function avtomatikNommi(nom: string) {
    const shablonlar = (["uz", "ru"] as const).map((lng) => t("yangiKirim.defaultName", { lng, number: "@@N@@" }).replace("@@N@@", "{{number}}"));
    return avtomatikKirimNomimi(nom, shablonlar, ["Kirim hujjati", "Приходный документ", RAQAM_YOQ, ...(tahrir ? [hujjatRaqami(tahrir)] : [])]);
  }

  // Saqlash (fayllar yuklanishi va tasdiqlash bilan) tugaguncha qayta bosilmaydi: ikkinchi kirim yoki ikkinchi tasdiqlash bo'lmasin.
  const saqlanmoqdaRef = useRef(false);
  const [saqlanmoqda, setSaqlanmoqda] = useState(false);
  async function saqlash(tasdiqlash: boolean) {
    if (saqlanmoqdaRef.current) return;
    saqlanmoqdaRef.current = true;
    setSaqlanmoqda(true);
    try {
      await saqlashBajar(tasdiqlash);
    } finally {
      saqlanmoqdaRef.current = false;
      setSaqlanmoqda(false);
    }
  }

  async function saqlashBajar(tasdiqlash: boolean) {
    setXato("");
    fx.ornat({});
    if (kursKerak) return setXato("yangiKirim.errors.exchangeRateRequired");
    const miqdorTogri = (row: Qator) => Number.isFinite(row.quantity) && row.quantity > 0;
    const narxTogri = (row: Qator) => Number.isFinite(Number(row.price)) && Number(row.price) >= 0;
    const valid = qatorlar.filter(
      (row) => row.modificationId && row.warehouseId && miqdorTogri(row) && narxTogri(row)
    );
    // Xato o'sha maydonning o'zida (qatorda — qator katagida); bo'sh maydonlarning hammasi birdaniga belgilanadi.
    const xatolar: Record<string, string> = {};
    if (!supplierId) xatolar.supplierId = t("yangiKirim.errors.supplierRequired");
    if (!valid.length || valid.length !== qatorlar.length) {
      if (!qatorlar.length) xatolar.items = t("yangiKirim.errors.rowsIncomplete");
      qatorlar.forEach((row, index) => {
        if (!row.modificationId) xatolar[`items.${index}.modificationId`] = t("yangiKirim.fieldErrors.productRequired");
        if (!row.warehouseId) xatolar[`items.${index}.warehouseId`] = t("yangiKirim.fieldErrors.warehouseRequired");
        if (!miqdorTogri(row)) xatolar[`items.${index}.quantity`] = t("yangiKirim.fieldErrors.quantityInvalid");
        if (!narxTogri(row)) xatolar[`items.${index}.price`] = t("yangiKirim.fieldErrors.priceInvalid");
      });
    }
    if (Object.keys(xatolar).length) return fx.ornat(xatolar);
    // Qatorlar to'liq: `valid` — `qatorlar`ning o'zi, indeks so'rov tanasidagi `items.<i>` bilan bir xil.
    const qatorXatolari = (shart: (row: Qator) => boolean, kalit: string, maydon: string) =>
      Object.fromEntries(valid.flatMap((row, index) => (shart(row) ? [[`items.${index}.${maydon}`, t(kalit)] as const] : [])));
    if (new Set(valid.map((row) => row.warehouseId)).size !== 1)
      return fx.ornat(qatorXatolari((row) => row.warehouseId !== valid[0].warehouseId, "yangiKirim.fieldErrors.mixedWarehouse", "warehouseId"));
    const butunEmas = (row: Qator) => !miqdorYaroqlimi(birlikTopish(row.birliklar, row.birlikId), row.quantity);
    if (valid.some(butunEmas))
      return fx.ornat(qatorXatolari(butunEmas, "yangiKirim.fieldErrors.quantityNotWhole", "quantity"));
    const seriyalimi = (row: Qator) => Boolean(store.modifikatsiyalar.find((item) => item.id === row.modificationId)?.product?.trackSerial);
    const seriyalilar = valid.filter(seriyalimi);
    const seriyalar = seriyalilar.map((row) => row.serial?.trim() ?? "");
    const seriyasi = (row: Qator) => row.serial?.trim() ?? "";
    if (seriyalar.some((seriya) => !seriya))
      return fx.ornat(qatorXatolari((row) => seriyalimi(row) && !seriyasi(row), "yangiKirim.fieldErrors.serialRequired", "serial"));
    if (seriyalar.some((seriya) => !seriyaYaroqlimi(seriya)))
      return fx.ornat(qatorXatolari((row) => seriyalimi(row) && !seriyaYaroqlimi(seriyasi(row)), "yangiKirim.errors.serialFormat", "serial"));
    if (new Set(seriyalar).size !== seriyalar.length)
      return fx.ornat(qatorXatolari((row) => seriyalimi(row) && seriyalilar.findIndex((boshqa) => seriyasi(boshqa) === seriyasi(row)) < seriyalilar.indexOf(row), "yangiKirim.fieldErrors.serialDuplicate", "serial"));

    // Izoh birinchi: kirim tasdiqlanganda backend `note`ni yetkazib beruvchiga bot orqali "📝 Izoh: …" qilib yuboradi.
    const kirimNote = kirimNotesiniYigish({
      izoh: note,
      nomi: kirimNomi,
      avtomatikNom: avtomatikNommi,
      eskiFayllar: fayllar.flatMap((fayl) => (fayl.url ? [{ nomi: fayl.nomi, url: fayl.url }] : [])),
    });

    // Ikki valyuta rejimida: hamma qator dollarda bo'lsa hujjat USD da, narxlar asl holida (K7). Bir valyutali rejimda — doim rejim
    // valyutasi (boshqasini backend `errors.currency.not_allowed` bilan rad etadi). Oynada "USD" tanlangan bo'lsa (kurs bor) — USD:
    // narxlar ekranda $ da ko'rinadi va kiritiladi, katalogda so'mli bitta tovar butun kirimni so'mga o'tkazmaydi.
    const hujjatValyutasi = yagona ?? kirimHujjatValyutasi(valid, kursBor ? narxValyutasi : null);
    const tana = {
      currency: hujjatValyutasi,
      supplierId,
      warehouseId: valid[0].warehouseId,
      responsibleId: responsibleId || undefined,
      note: kirimNote,
      items: valid.map((row) => {
        const { birlik, sanashBirligi } = qatorBirliklari(row);
        return kirimElementiniYigish({ ...row, birlik, sanashBirligi, sanashSoni: Number(row.sanash) || 0 }, amaldagiKurs, hujjatValyutasi);
      }),
    };
    // Tahrirda (PATCH) qatorlar to'liq almashadi; sana faqat o'zgartirilgan bo'lsa yuboriladi.
    const hujjat = tahrir
      ? await fx.kuzat(() => store.kirimYangilash(tahrir.id, { ...tahrirSanasi(hujjatSanasi, boshlangichSana), ...tana }))
      : await fx.kuzat(() => store.kirimYaratish({ ...yangiHujjatSanasi(hujjatSanasi), ...tana }));
    if (!hujjat) return;
    await fayllarniYuklash(hujjat.id);

    const narxOzgarganlar = valid.filter((row) => {
      const retail = Number(row.retailPrice || 0);
      const wholesale = Number(row.wholesalePrice || 0);
      return retail !== row.boshlangichRetail || wholesale !== row.boshlangichWholesale;
    });
    if (narxOzgarganlar.length > 0) {
      // O'zgargan narxlar bitta tranzaksiyada (har bir variant uchun alohida PATCH o'rniga): xato bo'lsa hech biri o'zgarmaydi, kirim baribir saqlanadi.
      await modifikatsiyalarApi
        .narxlarniYangilash(
          narxOzgarganlar.map((row) => {
            const retail = Number(row.retailPrice || 0);
            const wholesale = Number(row.wholesalePrice || 0);
            // Bir valyutali rejimda faqat o'zgargan narx yuboriladi: o'zgarmagan (kursiz o'girilmagan eski valyutadagi) narx rejim valyutasida
            // qayta yozilib qolmaydi. Ikki valyutada — avvalgidek, ikkalasi ham.
            const retailYuborilsin = Boolean(retail) && (!yagona || retail !== row.boshlangichRetail);
            const wholesaleYuborilsin = Boolean(wholesale) && (!yagona || wholesale !== row.boshlangichWholesale);
            return {
              modificationId: row.modificationId,
              retailPrice: retailYuborilsin ? retail : undefined,
              wholesalePrice: wholesaleYuborilsin ? wholesale : undefined,
              // Valyuta faqat yuborilayotgan narx uchun, har biri o'z valyutasida (eski umumiy `currency` endi faqat chakana narxniki).
              ...(retailYuborilsin ? { retailCurrency: maydonValyutasi(row, "retailPrice") } : {}),
              ...(wholesaleYuborilsin ? { wholesaleCurrency: maydonValyutasi(row, "wholesalePrice") } : {}),
            };
          })
        )
        .catch(() => null);
      await store.malumotlarniYuklash();
    }

    if (tasdiqlash && !(await fx.kuzat(() => store.kirimTasdiqlash(hujjat.id)))) return;
    // Sanalgan miqdor kartochkadagi koeffitsientdan farq qilsa hujjat saqlangan: foydalanuvchiga ko'rsatib, keyin yopiladi.
    if (hujjat.warnings?.length) {
      setOgohlantirishlar(hujjat.warnings);
      return;
    }
    onClose();
  }

  // Maydoni ko'rsatilgan xato faqat maydon ostida; kurs, fayl va maydonga bog'lanmagan server xatosi tepada.
  const tepadagiXato = fx.tepadagi || (xato ? t(xato) : fx.bor ? "" : store.xatolik);

  return (
    <AppModal onClose={onClose} ozgarishBor={ozgarishBor} className="sidebar-aligned-document-modal items-stretch p-3 sm:p-5">
      <div className="flex min-h-0 w-full flex-col overflow-hidden rounded-[32px] border border-orange-100 bg-[#F8FAFC] shadow-[0_28px_90px_rgba(15,23,42,.32)]">
        <header className="flex shrink-0 items-center border-b border-orange-100 bg-white/75 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{tahrir ? t("yangiKirim.editTitle") : t("yangiKirim.title")}</h2>
            <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-black text-orange-500">{tahrir ? t("yangiKirim.badgeDraft") : t("yangiKirim.badgeNew")}</span>
          </div>
        </header>

        <div className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
          {ogohlantirishlar.length > 0 && (
            <div role="alert" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
              <p className="font-black">{t("yangiKirim.units.warningTitle")}</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {ogohlantirishlar.map((item, index) => (
                  <li key={`${item.modificationId ?? ""}-${item.unitId ?? ""}-${index}`}>
                    {t("yangiKirim.units.warningLine", { unit: item.unitName ?? "", card: Number(item.cardFactor ?? 0), actual: Number(item.actualFactor ?? 0) })}
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs font-semibold text-amber-700">{t("yangiKirim.units.warningHint")}</p>
              <button type="button" onClick={onClose} className="mt-3 h-10 rounded-xl bg-amber-500 px-5 text-sm font-black text-white hover:bg-amber-600">{t("yangiKirim.units.continue")}</button>
            </div>
          )}
          {tepadagiXato && (
            <div className="mb-4 flex justify-between gap-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-bold text-red-600">
              <span>{tepadagiXato}</span>
              <button
                type="button"
                onClick={() => {
                  setXato("");
                  if (fx.tepadagi) fx.ornat({});
                  store.xatolikniTozalash();
                }}
              >
                {t("yangiKirim.close")}
              </button>
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
              <SectionTitle icon={<PackagePlus size={18} />} text={t("yangiKirim.sectionAbout")} />
              <div className="grid gap-4">
                <label className="space-y-2 text-sm font-bold text-slate-500">
                  <span>{t("yangiKirim.nameLabel")}</span>
                  <input
                    value={kirimNomi}
                    onChange={(event) => setKirimNomi(event.target.value)}
                    className={input}
                    placeholder={tahrir ? hujjatRaqami(tahrir) : t("yangiKirim.namePlaceholder")}
                  />
                </label>

                <XatoliMaydon xato={fx.xato("supplierId")}>
                <div ref={supplierRef} className="relative space-y-2 text-sm font-bold text-slate-500">
                  <span>{t("yangiKirim.supplierLabel")}</span>
                  <input
                    value={supplierQuery}
                    onChange={(event) => {
                      fx.tozala("supplierId");
                      setSupplierQuery(event.target.value);
                      setSupplierId("");
                      setSupplierOchiq(true);
                      // Yozilganda birinchi mos yetkazib beruvchi belgilanadi — Enter darrov tanlaydi.
                      setSupplierFaol(0);
                    }}
                    onFocus={() => setSupplierOchiq(true)}
                    onKeyDown={supplierKlaviaturasi}
                    role="combobox"
                    aria-expanded={supplierOchiq}
                    aria-autocomplete="list"
                    aria-activedescendant={supplierOchiq && supplierFaol >= 0 && supplierFaol < supplierQatorSoni ? `kirim-yetkazib-${supplierFaol}` : undefined}
                    className={input}
                    placeholder={t("yangiKirim.supplierPlaceholder")}
                  />
                  {supplierOchiq && (
                    <div data-yetkazib-royxati role="listbox" className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 max-h-56 overflow-y-auto rounded-2xl border border-orange-100 bg-white p-1.5 shadow-[0_18px_44px_rgba(15,23,42,.16)]">
                      {supplierMoslari.map((item, indeks) => (
                        <button
                          key={item.id}
                          id={`kirim-yetkazib-${indeks}`}
                          type="button"
                          role="option"
                          tabIndex={-1}
                          aria-selected={item.id === supplierId}
                          data-faol={indeks === supplierFaol || undefined}
                          onMouseDown={(event) => event.preventDefault()}
                          onPointerMove={(event) => {
                            // Faqat sichqoncha: iPad/planshetda bosish paytida mazmun o'zgarsa Safari "click"ni yubormaydi.
                            if (event.pointerType !== "mouse") return;
                            if (indeks !== supplierFaol) setSupplierFaol(indeks);
                          }}
                          onClick={() => supplierTanlash(item.id, item.name ?? item.fullName ?? item.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-bold text-slate-700 hover:bg-orange-50 ${indeks === supplierFaol ? "bg-orange-50 ring-2 ring-inset ring-orange-200" : ""}`}
                        >
                          {item.name ?? item.fullName}
                          {item.id === supplierId && <Check size={15} className="text-orange-500" />}
                        </button>
                      ))}
                      {supplierQuery.trim() && !aynanMosSupplier && (
                        <button
                          id={`kirim-yetkazib-${supplierMoslari.length}`}
                          type="button"
                          role="option"
                          tabIndex={-1}
                          aria-selected={false}
                          data-faol={supplierFaol === supplierMoslari.length || undefined}
                          onMouseDown={(event) => event.preventDefault()}
                          onPointerMove={(event) => {
                            // Faqat sichqoncha: iPad/planshetda bosish paytida mazmun o'zgarsa Safari "click"ni yubormaydi.
                            if (event.pointerType !== "mouse") return;
                            if (supplierFaol !== supplierMoslari.length) setSupplierFaol(supplierMoslari.length);
                          }}
                          onClick={() => void yangiSupplierQoshish()}
                          disabled={store.amalBajarilmoqda}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-black text-orange-600 hover:bg-orange-50 disabled:opacity-50 ${supplierFaol === supplierMoslari.length ? "bg-orange-50 ring-2 ring-inset ring-orange-200" : ""}`}
                        >
                          <UserPlus size={15} />
                          {t("yangiKirim.addSupplier", { name: supplierQuery.trim() })}
                        </button>
                      )}
                      {supplierMoslari.length === 0 && !supplierQuery.trim() && (
                        <p className="px-3 py-2.5 text-xs font-semibold text-slate-400">
                          {t("yangiKirim.supplierListEmpty")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                </XatoliMaydon>

                <SelectField
                  label={t("yangiKirim.responsibleLabel")}
                  value={responsibleId}
                  xato={fx.xato("responsibleId")}
                  onChange={(value) => {
                    fx.tozala("responsibleId");
                    setResponsibleId(value);
                  }}
                  placeholder={t("yangiKirim.responsiblePlaceholder")}
                  options={store.xodimlar.map((item) => ({
                    id: item.id,
                    name: item.fullName ?? item.name ?? item.username ?? item.id,
                  }))}
                />

                <XatoliMaydon xato={fx.xato("date")}>
                  <label className="space-y-2 text-sm font-bold text-slate-500">
                    <span>{t("yangiKirim.dateLabel")}</span>
                    <HujjatSanasiMaydoni
                      value={hujjatSanasi}
                      onChange={(kun) => {
                        fx.tozala("date");
                        setHujjatSanasi(kun);
                      }}
                      className={input}
                      aria-label={t("yangiKirim.dateLabel")}
                    />
                  </label>
                </XatoliMaydon>
              </div>
            </section>

            <div className="space-y-5">
              <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
                <SectionTitle icon={<MessageSquare size={18} />} text={t("yangiKirim.commentSection")} />
                <XatoliMaydon xato={fx.xato("note")}>
                  <textarea
                    value={note}
                    onChange={(event) => {
                      fx.tozala("note");
                      setNote(event.target.value);
                    }}
                    rows={3}
                    placeholder={t("yangiKirim.commentPlaceholder")}
                    className="w-full resize-none rounded-2xl border border-slate-200 p-4 text-sm font-medium outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  />
                </XatoliMaydon>
                <p data-izoh-bot className="mt-2 text-xs font-semibold leading-5 text-slate-400">{t("yangiKirim.commentBotHint")}</p>
              </section>
              <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
                <SectionTitle icon={<Clock3 size={18} />} text={t("yangiKirim.historySection")} />
                <div className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" />
                  <div>
                    <p className="font-bold text-slate-700">{t("yangiKirim.historyDraftCreated")}</p>
                    <p className="text-xs font-semibold text-slate-400">{tahrir ? kunMatni(tahrir.createdAt ?? tahrir.date) : bugun}</p>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <section className="mt-5 rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <SectionTitle icon={<Paperclip size={18} />} text={t("yangiKirim.filesSection")} />
              <input ref={faylInputRef} type="file" accept={HUJJAT_ILOVA_FORMATLARI} onChange={(event) => void faylTanlandi(event)} className="hidden" />
              <button
                type="button"
                onClick={() => faylInputRef.current?.click()}
                disabled={faylYuklanmoqda}
                className="mb-4 inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-black text-white shadow-lg shadow-orange-100 hover:bg-orange-600 disabled:opacity-50"
              >
                {faylYuklanmoqda ? <LoaderCircle size={17} className="animate-spin" /> : <Paperclip size={17} />}
                {t("yangiKirim.uploadFile")}
              </button>
            </div>
            {ilovalar.length > 0 && (
              <div className="mb-2 space-y-2" data-kirim-ilovalari>
                {ilovalar.map((ilova) => (
                  <div key={ilova.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText size={16} className="shrink-0 text-slate-400" />
                      <span className="truncate text-sm font-bold text-slate-600">{ilova.nomi}</span>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-slate-400">{t("yangiKirim.attachedFile")}</span>
                  </div>
                ))}
              </div>
            )}
            {fayllar.length === 0 ? (
              ilovalar.length === 0 && <p className="py-4 text-center text-sm font-semibold text-slate-400">{t("yangiKirim.noFiles")}</p>
            ) : (
              <div className="space-y-2">
                {fayllar.map((fayl) => (
                  <div
                    key={fayl.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-[#FFFFFF] px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText size={16} className="shrink-0 text-orange-500" />
                      <span className="truncate text-sm font-bold text-slate-700">{fayl.nomi}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => faylniOchirish(fayl.id)}
                      aria-label={t("yangiKirim.deleteFileAria")}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mt-5 rounded-[26px] border border-orange-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wide text-slate-600">{t("yangiKirim.productsTitle")}</h3>
                <p className="mt-1 text-xs font-medium text-slate-400">
                  {t("yangiKirim.productsSubtitle")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!yagona && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  {t("yangiKirim.currency")}
                  <AppSelect aria-label={t("yangiKirim.currency")} value={kursBor ? narxValyutasi : "UZS"} onChange={(event) => setNarxValyutasi(event.target.value as Valyuta)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700">
                    <option value="UZS">UZS</option>
                    <option value="USD" disabled={!kursBor}>USD</option>
                  </AppSelect>
                </label>
                )}
                <button
                  type="button"
                  onClick={() => setYaratishOchiqUchun(qatorlar[qatorlar.length - 1]?.id ?? null)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-orange-300 bg-white px-5 text-sm font-black text-orange-600 hover:bg-orange-50"
                >
                  <Plus size={18} /> {t("yangiKirim.createProduct")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fx.tozala("items");
                    setQatorlar((rows) => [...rows, yangiQator(rows[0]?.warehouseId || birinchiOmbor)]);
                  }}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-black text-white shadow-lg shadow-orange-100 hover:bg-orange-600"
                >
                  <Plus size={18} /> {t("yangiKirim.addRow")}
                </button>
              </div>
            </div>

            {kursKerak && <p role="alert" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">{t("yangiKirim.errors.exchangeRateRequired")}</p>}
            {yagona && tekshiriladiganlar.length > 0 && (
              <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                {tm("kirimValyutaRejimi.checkPrices", {
                  currency: yagona,
                  products: tekshiriladiganlar.map((row) => modificationNomi(store.modifikatsiyalar.find((item) => item.id === row.modificationId))).join(", "),
                })}
              </p>
            )}
            <div className="mb-4">
              <ShtrixKodMaydoni
                onSkan={(kod) => {
                  const natija = kodniQoshish(kod);
                  if (natija && !natija.xato) fx.tozala("items");
                  return natija;
                }}
                inputClassName={inputSm}
              />
            </div>
            <UmumiyBirlikPaneli className="mb-4" variantlar={umumiyVariantlar} tanlangan={umumiyBirlik} onTanlash={umumiyBirlikniTanlash} xabar={birlikXabari} />

            {/* Tovarlar jadvali "Ustunlar" paneli bilan (yoqish/o'chirish, sudrab tartib, zichlik, standart holat); sozlama foydalanuvchi uchun
                saqlanadi. Mahsulot va Soni majburiy. Yashirilgan ustundagi maydonlar o'chmaydi (faqat ko'rinmaydi).
                Sotuv va ulgurji narx standartda yashirin ("Ustunlar"dan yoqiladi), oxirida qator summasi. Kalit "-v2": yangi standart
                avval sozlama saqlagan foydalanuvchilarga ham qo'llanishi uchun. */}
            <div ref={qatorlarRef} className="scrollbar-orange overflow-x-auto pb-2">
              <SmartTable tableId="Ombor/YangiKirimModal/tovarlar-v2" replaceColumnControls>
              {/* Qatordagi inputlarda size={1}: input ustunni standart (20 belgilik) kengligi bilan cho'zmaydi — kenglikni sarlavhadagi w-[…]
                  beradi, input esa w-full bilan katakni to'ldiradi. Shunda jadval ekranga sig'adi va "Summa" ko'rinib turadi. */}
              <table className="w-full text-left text-[13px]">
                <thead className="text-[13px] font-semibold text-slate-600">
                  <tr>
                    <th data-column-id="belgi" className="w-10 px-1.5 py-2">
                      <button type="button" onClick={barchasiniBelgilash} aria-label={t("yangiKirim.table.selectAllAria")}>
                        {tanlangan.size === qatorlar.length && qatorlar.length > 0 ? (
                          <CheckSquare size={16} className="text-orange-500" />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                    </th>
                    <th data-column-id="raqam" className="w-12 px-1.5 py-2 text-center">{t("yangiKirim.table.numberHeader")}</th>
                    <th data-column-id="mahsulot" data-required className="w-[230px] min-w-[200px] px-1.5 py-2">{t("yangiKirim.table.productHeader")}</th>
                    <th data-column-id="shtrix" className="w-[140px] px-1.5 py-2">{t("yangiKirim.table.barcodeHeader")}</th>
                    <th data-column-id="tannarx" className="w-[140px] px-1.5 py-2">{t("yangiKirim.table.costPriceHeader")}</th>
                    <th data-column-id="chakana" data-default-hidden className="w-[140px] px-1.5 py-2">{t("yangiKirim.table.retailPriceHeader")}</th>
                    <th data-column-id="ulgurji" data-default-hidden className="w-[140px] px-1.5 py-2">{t("yangiKirim.table.wholesalePriceHeader")}</th>
                    <th data-column-id="soni" data-required className="w-[120px] px-1.5 py-2">{t("yangiKirim.table.quantityHeader")}</th>
                    <th data-column-id="ombor" className="w-[150px] px-1.5 py-2">{t("yangiKirim.table.warehouseHeader")}</th>
                    <th data-column-id="qoldiq" className="w-[70px] px-1.5 py-2 text-center">{t("yangiKirim.table.stockHeader")}</th>
                    <th data-column-id="summa" className="w-[140px] px-1.5 py-2 text-right">{t("yangiKirim.table.sumHeader")}</th>
                    <th data-column-id="amal" className="w-14 px-1.5 py-2" aria-label={t("yangiKirim.table.deleteRowAria")} />
                  </tr>
                </thead>
                <tbody>
                {qatorlar.map((row, index) => {
                  const mod = store.modifikatsiyalar.find((item) => item.id === row.modificationId);
                  const stock = store.qoldiqlar.find(
                    (item) => item.modificationId === row.modificationId && item.warehouseId === row.warehouseId
                  );
                  const qabulOptlari = qabulBirliklari(row.birliklar);
                  const { birlik: qabulBirligi, sanashBirligi } = qatorBirliklari(row);
                  const asosiyNomi = row.birliklar.find((item) => item.asosiy)?.qisqa ?? "";
                  // Sanalgan son kiritilgan bo'lsa: 1 pochka necha kg ekani va kartochkadan farqi (2% dan ko'p — ogohlantirish).
                  const tekshiruv = sanashBirligi ? koeffTekshiruvi(asosiyMiqdor(qabulBirligi, row.quantity), Number(row.sanash) || 0, sanashBirligi.koeff) : null;
                  return (
                    <tr key={row.id} className="bg-white">
                      <td className="px-1.5 py-2 align-middle">
                      <button
                        type="button"
                        onClick={() => belgilashniAlmashtirish(row.id)}
                        aria-label={t("yangiKirim.table.selectRowAria")}
                      >
                        {tanlangan.has(row.id) ? (
                          <CheckSquare size={16} className="text-orange-500" />
                        ) : (
                          <Square size={16} className="text-slate-300" />
                        )}
                      </button>
                      </td>
                      <td className="px-1.5 py-2 align-middle text-center">
                      <span className="text-center text-sm font-black text-slate-400">{index + 1}</span>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <XatoliMaydon xato={fx.xato(`items.${index}.modificationId`)}>
                      <MahsulotTanlov
                        value={row.modificationId}
                        variantlar={mahsulotVariantlari}
                        onChange={(id) => {
                          fx.tozala(`items.${index}`);
                          mahsulotTanlash(row.id, id);
                          // Mahsulot tanlangach fokus shu qatorning miqdoriga o'tadi.
                          fokusSoralish(row.id, "miqdor");
                        }}
                        placeholder={t("yangiKirim.table.selectProductOption")}
                        className={inputSm}
                        ixcham
                        tanlanganNomi={mod ? modificationNomi(mod) : row.nomi}
                        ochishSorovi={fokus?.maydon === "mahsulot" && fokus.qatorId === row.id ? fokus.n : 0}
                      />
                      </XatoliMaydon>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <div className="relative">
                        <Barcode size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input size={1} value={mod?.barcode ?? ""} readOnly placeholder={t("yangiKirim.table.barcodePlaceholder")} className={`${inputSm} pl-8`} />
                      </div>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <XatoliMaydon xato={fx.xato(`items.${index}.price`)}><div className="relative"><SummaMaydoni size={1}
                        aria-label={`${t("yangiKirim.table.costPriceHeader")} (${korsatishValyutasi(row, "price")})`}
                        kasr={TANNARX_KASRI}
                        value={narxQiymati(row, "price")}
                        data-kirim-narx={row.id}
                        onChange={(qiymat) => {
                          fx.tozala(`items.${index}.price`);
                          narxniKiritish(row, "price", qiymat);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          keyingiQatorgaOtish(row.id);
                        }}
                        placeholder={t("yangiKirim.table.pricePlaceholder")}
                        className={`${inputSm} pr-16`}
                      /><span className="pointer-events-none absolute right-7 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">{korsatishValyutasi(row, "price")}</span></div></XatoliMaydon>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <div className="relative"><SummaMaydoni size={1}
                        aria-label={`${t("yangiKirim.table.retailPriceHeader")} (${korsatishValyutasi(row, "retailPrice")})`}
                        value={narxQiymati(row, "retailPrice")}
                        onChange={(qiymat) => narxniKiritish(row, "retailPrice", qiymat)}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          keyingiQatorgaOtish(row.id);
                        }}
                        placeholder={t("yangiKirim.table.pricePlaceholder")}
                        className={`${inputSm} pr-16`}
                      /><span className="pointer-events-none absolute right-7 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">{korsatishValyutasi(row, "retailPrice")}</span></div>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <div className="relative"><SummaMaydoni size={1}
                        aria-label={`${t("yangiKirim.table.wholesalePriceHeader")} (${korsatishValyutasi(row, "wholesalePrice")})`}
                        value={narxQiymati(row, "wholesalePrice")}
                        onChange={(qiymat) => narxniKiritish(row, "wholesalePrice", qiymat)}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          keyingiQatorgaOtish(row.id);
                        }}
                        placeholder={t("yangiKirim.table.pricePlaceholder")}
                        className={`${inputSm} pr-16`}
                      /><span className="pointer-events-none absolute right-7 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">{korsatishValyutasi(row, "wholesalePrice")}</span></div>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <div className="min-w-0 space-y-1.5">
                      <XatoliMaydon xato={fx.xato(`items.${index}.quantity`)}>
                      <input
                        style={USTUN_KENGLIGIDA}
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={row.miqdorMatni ?? row.quantity}
                        data-kirim-miqdor={row.id}
                        onChange={(event) => {
                          fx.tozala(`items.${index}.quantity`);
                          yangilash(row.id, { miqdorMatni: event.target.value, quantity: Number(event.target.value) });
                        }}
                        onBlur={() => yangilash(row.id, { miqdorMatni: null })}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          // Miqdordan keyin tannarxga o'tiladi (qolgan narxlarga Tab bilan).
                          fokusSoralish(row.id, "narx");
                        }}
                        className={inputSm}
                      />
                      </XatoliMaydon>
                      {mod?.product?.trackSerial && (
                        <XatoliMaydon xato={fx.xato(`items.${index}.serial`)}>
                        <input size={1}
                          value={row.serial ?? ""}
                          aria-label={t("yangiKirim.table.serial")}
                          placeholder={t("yangiKirim.table.serial")}
                          onChange={(event) => {
                            fx.tozala(`items.${index}.serial`);
                            yangilash(row.id, { serial: event.target.value });
                          }}
                          className="h-9 w-full min-w-0 rounded-xl border border-orange-300 bg-white px-2 text-[11px] font-bold text-slate-700 outline-none focus:border-orange-400"
                        />
                        </XatoliMaydon>
                      )}
                      {qabulOptlari.length > 0 && (
                        <XatoliMaydon xato={fx.xato(`items.${index}.unitId`)}>
                        <select
                          aria-label={t("yangiKirim.units.unit")}
                          value={row.birlikId}
                          onChange={(event) => {
                            // Butun son tekshiruvi birlikka bog'liq: miqdor xatosi ham tozalanadi.
                            fx.tozala(`items.${index}.unitId`, `items.${index}.quantity`);
                            birlikniOzgartirish(row, event.target.value);
                          }}
                          className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-1 text-[11px] font-bold text-slate-700 outline-none focus:border-orange-400"
                        >
                          {qabulOptlari.map((birlik) => (
                            <option key={birlik.unitId} value={birlik.asosiy ? "" : birlik.unitId}>{birlik.qisqa || birlik.nomi}</option>
                          ))}
                        </select>
                        </XatoliMaydon>
                      )}
                      {sanashBirligi && (
                        <div>
                          <XatoliMaydon xato={fx.xato(`items.${index}.checkCount`) ?? fx.xato(`items.${index}.checkUnitId`)}>
                          <input
                            style={USTUN_KENGLIGIDA}
                            type="number"
                            min="0"
                            step="1"
                            value={row.sanash}
                            onChange={(event) => {
                              fx.tozala(`items.${index}.checkCount`, `items.${index}.checkUnitId`);
                              yangilash(row.id, { sanash: event.target.value });
                            }}
                            aria-label={t("yangiKirim.units.countLabel", { unit: sanashBirligi.nomi })}
                            placeholder={t("yangiKirim.units.countPlaceholder", { unit: sanashBirligi.qisqa || sanashBirligi.nomi })}
                            className="h-9 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-700 outline-none focus:border-orange-400"
                          />
                          </XatoliMaydon>
                          {tekshiruv && (
                            <p className={`mt-1 text-[11px] font-semibold ${tekshiruv.ogohlantirish ? "text-amber-600" : "text-slate-400"}`}>
                              {t("yangiKirim.units.factorLine", { unit: sanashBirligi.qisqa || sanashBirligi.nomi, actual: tekshiruv.haqiqiy, base: asosiyNomi, card: sanashBirligi.koeff })}
                            </p>
                          )}
                        </div>
                      )}
                      </div>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <XatoliMaydon xato={fx.xato(`items.${index}.warehouseId`) ?? (index === 0 ? fx.xato("warehouseId") : undefined)}>
                      {/* SmartTable katak ichidagi elementlarga min-width: max-content beradi — ombor tanlovi ustunni cho'zmasin (nom "…" bilan qisqaradi). */}
                      <div className="relative [&_button]:!min-w-0 [&_div]:!min-w-0 [&_span]:!min-w-0" style={USTUN_KENGLIGIDA}>
                        <AppSelect
                          value={row.warehouseId}
                          onChange={(event) => {
                            fx.tozala(`items.${index}.warehouseId`, "warehouseId");
                            yangilash(row.id, { warehouseId: event.target.value });
                          }}
                          // AppSelect tugmasi chekka bo'shliqni meros oladi (px-[inherit]): px-2 — tugma katakda 8px ichkarida, matn ham 8px;
                          // strelka AppSelect'ning o'zida (alohida ChevronDown ikkinchi strelka bo'lib chiqardi).
                          className={`${inputSm} appearance-none px-2`}
                        >
                          <option value="">{t("yangiKirim.table.selectWarehouseOption")}</option>
                          {store.omborlar
                            .filter((item) => item.isActive !== false)
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                        </AppSelect>
                      </div>
                      </XatoliMaydon>
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <p className="truncate text-center text-xs font-bold text-slate-500">
                        {stock ? qoldiqMiqdori(stock) : 0}
                      </p>
                      </td>
                      <td className="px-1.5 py-2 text-right align-middle">
                        {(() => {
                          const summa = qatorSummasi(row);
                          return (
                            <span
                              data-kirim-qator-summa
                              title={summa === null ? undefined : t("yangiKirim.table.sumTitle")}
                              className={`inline-flex h-11 min-w-full items-center justify-end whitespace-nowrap rounded-xl px-3 text-sm font-black tabular-nums ${summa ? "bg-blue-50/70 text-slate-900 ring-1 ring-blue-100" : "text-slate-300"}`}
                            >
                              {summa ? summaMatni(summa) : "—"}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-1.5 py-2 align-middle">
                      <button
                        type="button"
                        disabled={qatorlar.length === 1}
                        onClick={() => {
                          fx.tozala("items");
                          setQatorlar((rows) => rows.filter((item) => item.id !== row.id));
                        }}
                        aria-label={t("yangiKirim.table.deleteRowAria")}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-500 hover:bg-red-100 disabled:opacity-30"
                      >
                        <Trash2 size={17} />
                      </button>
                      </td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
              </SmartTable>
            </div>
            <div className="mt-3 empty:hidden"><MaydonXatosi matn={fx.xato("items")} /></div>

            <div className="mt-4 flex flex-col gap-3 border-t border-orange-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={tanlanganlarniOchirish}
                disabled={tanlangan.size === 0}
                className="inline-flex items-center gap-2 self-start rounded-xl bg-red-50 px-4 py-2.5 text-xs font-black text-red-500 hover:bg-red-100 disabled:opacity-30"
              >
                <Trash2 size={14} /> {t("yangiKirim.deleteSelected", { count: tanlangan.size })}
              </button>
              <div className="text-right">
                <p className="text-xs font-black uppercase text-slate-400">{t("yangiKirim.totalLabel")}</p>
                <p className="mt-1 text-2xl font-black text-slate-950">{jamiMatni()}</p>
              </div>
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-orange-100 bg-white/75 px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
          <button type="button" data-modal-yopish onClick={onClose} className="h-12 rounded-2xl bg-slate-100 px-7 text-sm font-black text-slate-600 hover:bg-slate-200">
            {t("yangiKirim.cancel")}
          </button>
          <ActionButton busy={store.amalBajarilmoqda || saqlanmoqda} outline onClick={() => void saqlash(false)}>
            {t("yangiKirim.save")}
          </ActionButton>
          <ActionButton busy={store.amalBajarilmoqda || saqlanmoqda} onClick={() => void saqlash(true)}>
            {t("yangiKirim.saveAndConfirm")}
          </ActionButton>
        </footer>
      </div>

      {yaratishOchiqUchun && (
        <MahsulotYaratishPanel
          onClose={() => setYaratishOchiqUchun(null)}
          onYaratildi={(modification) => {
            const index = qatorlar.findIndex((row) => row.id === yaratishOchiqUchun);
            if (index >= 0) fx.tozala(`items.${index}`);
            mahsulotTanlash(yaratishOchiqUchun, modification.id);
            setYaratishOchiqUchun(null);
          }}
        />
      )}
    </AppModal>
  );
}

function MahsulotYaratishPanel({
  onClose,
  onYaratildi,
}: {
  onClose: () => void;
  onYaratildi: (modification: { id: string }) => void;
}) {
  const { t } = useTranslation("ombor_bosh");
  const store = useOmborStore();
  const [kategoriyalar, setKategoriyalar] = useState<Kategoriya[]>([]);
  const [birliklar, setBirliklar] = useState<OlchovBirligi[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState("");
  const fx = useMaydonXatolari(MAHSULOT_XATO_QOIDALARI);
  const [saqlanmoqda, setSaqlanmoqda] = useState(false);
  const [nomi, setNomi] = useState("");
  const [barcode, setBarcode] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [retailPrice, setRetailPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");

  useEffect(() => {
    let faol = true;
    async function yuklash() {
      try {
        const [k, b] = await Promise.all([kategoriyalarApi.royxat(), birliklarApi.royxat()]);
        if (!faol) return;
        setKategoriyalar(k);
        setBirliklar(b);
      } catch (error) {
        if (faol) setXato(getApiErrorMessage(error));
      } finally {
        if (faol) setYuklanmoqda(false);
      }
    }
    void yuklash();
    return () => {
      faol = false;
    };
  }, []);

  async function saqlash() {
    setXato("");
    fx.ornat({});
    if (!nomi.trim() || !barcode.trim() || !categoryId || !unitId) {
      // Bo'sh majburiy maydonlarning har biri o'z joyida belgilanadi.
      const majburiy = t("mahsulotYaratish.fieldErrors.required");
      fx.ornat({
        ...(!nomi.trim() ? { name: majburiy } : {}),
        ...(!barcode.trim() ? { barcode: majburiy } : {}),
        ...(!categoryId ? { categoryId: majburiy } : {}),
        ...(!unitId ? { unitId: majburiy } : {}),
      });
      return;
    }
    setSaqlanmoqda(true);
    try {
      // Server xatosi (validatsiya maydoni yoki kodi) shu oynaning maydoniga bog'lanadi.
      const modification = await fx.kuzat(async () => {
        const mahsulot = await mahsulotlarApi.yaratish({
          name: nomi.trim(),
          categoryId,
          unitId,
          barcode: barcode.trim(),
        });
        // Bir valyutali rejimda narxlar valyutasi aniq rejim valyutasida; ikki valyutada avvalgidek yuborilmaydi (backend defaultCurrency).
        const yagona = yagonaValyuta();
        return modifikatsiyalarApi.yaratish(mahsulot.id, {
          barcode: barcode.trim(),
          price: {
            costPrice: Number(costPrice || 0),
            retailPrice: Number(retailPrice || 0),
            wholesalePrice: Number(wholesalePrice || 0),
            ...(yagona ? { costCurrency: yagona, retailCurrency: yagona, wholesaleCurrency: yagona } : {}),
          },
        });
      });
      await store.malumotlarniYuklash();
      onYaratildi({ id: modification.id });
    } catch (error) {
      setXato(getApiErrorMessage(error));
    } finally {
      setSaqlanmoqda(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/30 p-4">
      <div className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black text-slate-950">{t("mahsulotYaratish.title")}</h3>
          <button aria-label={t("common:actions.close")} type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <X size={18} />
          </button>
        </div>

        {yuklanmoqda ? (
          <div className="flex h-40 items-center justify-center">
            <LoaderCircle className="animate-spin text-orange-500" size={28} />
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {(fx.tepadagi || (!fx.bor && xato)) && <div className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-600">{fx.tepadagi || t(xato)}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <XatoliMaydon xato={fx.xato("name")} className="sm:col-span-2">
                <label className="space-y-2 text-sm font-bold text-slate-500 sm:col-span-2">
                  <span>{t("mahsulotYaratish.nameLabel")}</span>
                  <input value={nomi} onChange={(event) => { fx.tozala("name"); setNomi(event.target.value); }} className={inputSm} placeholder={t("mahsulotYaratish.namePlaceholder")} />
                </label>
              </XatoliMaydon>
              <XatoliMaydon xato={fx.xato("barcode")}>
                <label className="space-y-2 text-sm font-bold text-slate-500">
                  <span>{t("mahsulotYaratish.barcodeLabel")}</span>
                  <input value={barcode} onChange={(event) => { fx.tozala("barcode"); setBarcode(event.target.value); }} className={inputSm} placeholder={t("mahsulotYaratish.barcodePlaceholder")} />
                </label>
              </XatoliMaydon>
              <SelectField label={t("mahsulotYaratish.categoryLabel")} value={categoryId} xato={fx.xato("categoryId")} onChange={(value) => { fx.tozala("categoryId"); setCategoryId(value); }} placeholder={t("mahsulotYaratish.selectPlaceholder")} options={kategoriyalar.map((item) => ({ id: item.id, name: item.name }))} />
              <SelectField label={t("mahsulotYaratish.unitLabel")} value={unitId} xato={fx.xato("unitId")} onChange={(value) => { fx.tozala("unitId"); setUnitId(value); }} placeholder={t("mahsulotYaratish.selectPlaceholder")} options={birliklar.map((item) => ({ id: item.id, name: item.shortName ? `${item.name} (${item.shortName})` : item.name }))} />
              <XatoliMaydon xato={fx.xato("costPrice")}>
                <label className="space-y-2 text-sm font-bold text-slate-500">
                  <span>{t("mahsulotYaratish.costPriceLabel")}</span>
                  <SummaMaydoni value={costPrice} kasr={TANNARX_KASRI} onChange={(qiymat) => { fx.tozala("costPrice"); setCostPrice(qiymat); }} className={inputSm} placeholder={t("mahsulotYaratish.pricePlaceholder")} />
                </label>
              </XatoliMaydon>
              <XatoliMaydon xato={fx.xato("retailPrice")}>
                <label className="space-y-2 text-sm font-bold text-slate-500">
                  <span>{t("mahsulotYaratish.retailPriceLabel")}</span>
                  <SummaMaydoni value={retailPrice} onChange={(qiymat) => { fx.tozala("retailPrice"); setRetailPrice(qiymat); }} className={inputSm} placeholder={t("mahsulotYaratish.pricePlaceholder")} />
                </label>
              </XatoliMaydon>
              <XatoliMaydon xato={fx.xato("wholesalePrice")}>
                <label className="space-y-2 text-sm font-bold text-slate-500">
                  <span>{t("mahsulotYaratish.wholesalePriceLabel")}</span>
                  <SummaMaydoni value={wholesalePrice} onChange={(qiymat) => { fx.tozala("wholesalePrice"); setWholesalePrice(qiymat); }} className={inputSm} placeholder={t("mahsulotYaratish.pricePlaceholder")} />
                </label>
              </XatoliMaydon>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} className="h-11 rounded-2xl bg-slate-100 px-5 text-sm font-bold text-slate-600">
                {t("mahsulotYaratish.cancel")}
              </button>
              <button
                type="button"
                onClick={() => void saqlash()}
                disabled={saqlanmoqda}
                className="inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-6 text-sm font-black text-white disabled:opacity-50"
              >
                {saqlanmoqda && <LoaderCircle size={16} className="animate-spin" />}
                {t("mahsulotYaratish.create")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="mb-4 flex items-center gap-2 border-b border-orange-100 pb-4 text-sm font-black uppercase tracking-wide text-slate-600">
      <span className="text-orange-500">{icon}</span>
      {text}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  placeholder,
  options,
  xato,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: Array<{ id: string; name: string }>;
  xato?: string;
}) {
  return (
    <XatoliMaydon xato={xato}>
    <label className="space-y-2 text-sm font-bold text-slate-500">
      <span>{label}</span>
      <div className="relative">
        <AppSelect value={value} onChange={(event) => onChange(event.target.value)} className={input}>
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </AppSelect>
      </div>
    </label>
    </XatoliMaydon>
  );
}

function ActionButton({
  children,
  busy,
  outline,
  onClick,
}: {
  children: React.ReactNode;
  busy: boolean;
  outline?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-7 text-sm font-black disabled:opacity-50 ${
        outline ? "border border-orange-300 bg-white text-orange-600" : "bg-orange-500 text-white shadow-lg shadow-orange-100 hover:bg-orange-600"
      }`}
    >
      {busy && <LoaderCircle size={17} className="animate-spin" />}
      {children}
    </button>
  );
}
