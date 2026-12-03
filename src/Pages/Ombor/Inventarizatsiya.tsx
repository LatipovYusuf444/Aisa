import SmartTable from "@/Components/common/smart-table/SmartTable";
import { StockQuantity } from "@/Components/common/NegativeStockBadge";
import AppSelect from "@/Components/ui/AppSelect";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, ClipboardList, FileSpreadsheet, FileText, Filter, Info, LoaderCircle, Lock, MessageSquareText, Package, Plus, ScanLine, Search, Settings, Trash2, Upload, UserRound, Warehouse, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { variantniKorsatish } from "@/lib/variantniKorsatish";
import AppModal from "@/Components/common/AppModal";
import { useOzgarishBormi } from "@/hooks/useOzgarishBormi";
import XatoliMaydon, { MaydonXatosi } from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import HujjatSanasiMaydoni, { KiritilganBelgisi } from "@/Components/common/HujjatSanasi";
import DateRangePicker from "@/Components/ui/DateRangePicker";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { omborQoldiqlari } from "@/api/omborApi";
import { useOmborStore } from "@/store/omborStore";
import { useSavdoStore } from "@/store/savdoStore";
import { inventarizatsiyaTahririMumkin, inventarizatsiyaTahrirSorovi, inventarizatsiyaTahrirTanlovlari } from "@/lib/inventarizatsiyaTahriri";
import { inventarizatsiyaImportiMumkin } from "@/lib/roles";
import { boshlangichQoldiqmi, isOpeningMaydoni } from "@/lib/boshlangichQoldiq";
import BoshlangichQoldiqBelgisi from "./BoshlangichQoldiqBelgisi";
import { bugungiToshkentKuni, kunMatni, tahrirSanasi, toshkentKuni, yangiHujjatSanasi } from "@/lib/hujjatSanasi";
import type { InventarizatsiyaHujjati, InventarizatsiyaSoroviQatori, InventarizatsiyaTuri, OmborQoldigi } from "@/types/ombor";
import { korobkaBirliklari, korobkaJamiMatni, korobkagaAjratish, korobkaSoroviQatori, saqlanganKorobka, type KorobkaBirligi, type KorobkaSanogi } from "@/lib/inventarizatsiyaKorobka";
import { tovarBirliklariniYangilash, useTovarBirliklari } from "@/hooks/useTovarBirliklari";
import { KorobkaMaydoni, KorobkaTugmasi } from "./InventarizatsiyaKorobka";
import { UmumiyBirlikPaneli } from "./HujjatBirligi";
import { umumiyBirlikVariantlari } from "@/lib/hujjatBirligi";
import { variantBirliklari } from "@/lib/kopBirlik";
import { holat, hujjatRaqami, mahsulotQidiruvi, modificationNomi, sana } from "./omborYordamchilari";
import InventoryHujjatModal from "./InventoryHujjatModal";
import KeyingiSanoqHavolasi from "./KeyingiSanoqHavolasi";
import { INVENTARIZATSIYA_OCHISH_HODISASI } from "@/lib/inventarizatsiyaOchish";
import { harakatMatni } from "@/api/xatoKodlari";
import { apiTiliniOlish } from "@/api/apiLanguage";
import HujjatStatistikaKartalari from "./HujjatStatistikaKartalari";
import OmborJadval from "./OmborJadval";
import TablePagination from "@/Components/common/TablePagination";
import HujjatOchirish from "@/Components/common/HujjatOchirish";
import TasdiqlashOynasi from "@/Components/common/TasdiqlashOynasi";

type InventarizatsiyaUstuni = "nomi" | "status" | "yaratilgan" | "ombor" | "masul" | "turi";

const INVENTARIZATSIYA_USTUNLARI: Array<{ id: InventarizatsiyaUstuni; nom: string }> = [
  { id: "nomi", nom: "inventarizatsiya.columns.nomi" },
  { id: "status", nom: "inventarizatsiya.columns.status" },
  { id: "yaratilgan", nom: "inventarizatsiya.columns.yaratilgan" },
  { id: "ombor", nom: "inventarizatsiya.columns.ombor" },
  { id: "masul", nom: "inventarizatsiya.columns.masul" },
  { id: "turi", nom: "inventarizatsiya.columns.turi" },
];

type FormaXatosi = { key: string; params?: Record<string, string | number> } | null;

// Yangi inventarizatsiyada faqat qidirib qo'shilgan mahsulotlar sanaladi, ombordagi qolganlarga tegilmaydi.
const YARATISH_TURI: InventarizatsiyaTuri = "PARTIAL";

// Server xatosi qaysi maydonga tegishli (kalit — so'rov tanasidagi backend nomi; qatorlar "items.N.actualQuantity").
const INVENTARIZATSIYA_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  warehouseId: { maydonlar: ["warehouseId"], kodlar: ["warehouse"] },
  date: { maydonlar: ["date"], kodlar: ["period_closed", "date_in_future"] },
  note: { maydonlar: ["note"] },
};

const INVENTORY_BLUE_THEME = {
  "--color-blue-50": "#EFF6FF",
  "--color-blue-100": "#DBEAFE",
  "--color-blue-200": "#BFDBFE",
  "--color-blue-300": "#93C5FD",
  "--color-blue-400": "#60A5FA",
  "--color-blue-500": "#3B82F6",
  "--color-blue-600": "#2563EB",
  "--color-blue-700": "#1D4ED8",
  "--color-blue-800": "#1E40AF",
} as CSSProperties;

// Backend hisoblaydigan umumiy qoldiq: rezerv qilingan miqdor ham kiradi (availableQuantity emas).
function tizimQoldigi(qoldiq: OmborQoldigi) {
  const raw = qoldiq as OmborQoldigi & { quantity?: number | string; balance?: number | string; availableQuantity?: number | string };
  const value = Number(raw.quantity ?? raw.balance ?? raw.availableQuantity ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export default function Inventarizatsiya() {
  const { t } = useTranslation("ombor_harakat");
  const store = useOmborStore();
  const malumotlarniYuklashAgarKerak = store.malumotlarniYuklashAgarKerak;
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);
  const [modal, setModal] = useState(false);
  const [tahrirHujjati, setTahrirHujjati] = useState<InventarizatsiyaHujjati | null>(null);
  // Qoralama (DRAFT) inventarizatsiya shu yaratish oynasida tahrirlanmoqda: oqim yaratish bilan bir xil (tekshirish, tasdiqlash), saqlash
  // PATCH /inventory/stock-takes/:id bilan; ombor qulflangan, sana o'zgartirilishi mumkin. Tasdiqlangan hujjat tahriri — `tahrirHujjati`.
  const [qoralamaHujjati, setQoralamaHujjati] = useState<InventarizatsiyaHujjati | null>(null);
  const [tahrirSaqlanmoqda, setTahrirSaqlanmoqda] = useState(false);
  const tahrirQulfi = useRef(false);
  const [tanlanganId, setTanlanganId] = useState<string | null>(null);
  // Yaratish oynasida "Excel'dan yuklash" bosilgan: qatorsiz qoralama yaratildi, uning oynasida yuklash oynasi darhol ochiladi.
  const [importUchunId, setImportUchunId] = useState<string | null>(null);
  useEffect(() => {
    const search = window.location?.search;
    if (!search) return;
    const documentId = new URLSearchParams(search).get("hujjat");
    if (documentId) setTanlanganId(documentId);
  }, []);
  // Sahifadagi xato havolasi (masalan, "INV-000070 da qayta sanalgan") — o'sha hujjat oynasini ochadi.
  useEffect(() => {
    const ochish = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (typeof id === "string" && id) setTanlanganId(id);
    };
    window.addEventListener(INVENTARIZATSIYA_OCHISH_HODISASI, ochish);
    return () => window.removeEventListener(INVENTARIZATSIYA_OCHISH_HODISASI, ochish);
  }, []);
  const [warehouseId, setWarehouseId] = useState("");
  const [responsibleId, setResponsibleId] = useState("");
  // Hujjat sanasi: bugun yoki o'tgan kun (kelajak yo'q); o'tgan kun tanlansa backend hujjatni shu kunning oxirida yozadi.
  const [hujjatSanasi, setHujjatSanasi] = useState(() => bugungiToshkentKuni());
  const [actuals, setActuals] = useState<Record<string, string>>({});
  // Korobkada sanalayotgan qatorlar (modificationId → korobka + ochiq qolgani). Jami har doim `actuals` ga ham yoziladi — sanoq xulosasi,
  // farq va tekshiruvlar o'zgarmaydi; so'rovda esa shu qatorlar closedUnitId/closedQuantity/openQuantity bilan ketadi.
  const [korobkalar, setKorobkalar] = useState<Record<string, KorobkaSanogi>>({});
  const [barcodeInput, setBarcodeInput] = useState("");
  const [scanFeedback, setScanFeedback] = useState("");
  const [reviewAction, setReviewAction] = useState<"save" | "confirm" | null>(null);
  const tekshiruvOchiq = reviewAction === "save";
  const [tanlanganModifikatsiyaIds, setTanlanganModifikatsiyaIds] = useState<string[]>([]);
  const [mahsulotQidiruv, setMahsulotQidiruv] = useState("");
  const [mahsulotDropdownOchiq, setMahsulotDropdownOchiq] = useState(false);
  // Ro'yxat pastga ochilsa `top`, yuqoriga ochilsa `bottom` bilan inputga bog'lanadi: natija kam bo'lsa ham input yonida turadi.
  const [mahsulotMenyuJoylashuvi, setMahsulotMenyuJoylashuvi] = useState<{ top?: number; bottom?: number; maxHeight?: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });
  const mahsulotSearchRef = useRef<HTMLDivElement | null>(null);
  const mahsulotMenyuRef = useRef<HTMLDivElement | null>(null);
  // Klaviatura bilan boshqarish: ro'yxatdagi faol variant, qidiruv/shtrix-kod maydonlari va jadval.
  const [mahsulotFaolIndeks, setMahsulotFaolIndeks] = useState(-1);
  const [fokusNavbati, setFokusNavbati] = useState(0);
  const mahsulotInputRef = useRef<HTMLInputElement | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const jadvalRef = useRef<HTMLDivElement | null>(null);
  const [note, setNote] = useState("");
  // "Boshlang'ich qoldiq" belgisi (isOpening): yangi hujjat va qoralamada; tasdiqlangan hujjat tahririda (revise) yuborilmaydi.
  const [boshlangich, setBoshlangich] = useState(false);
  const ozgarishBor = useOzgarishBormi({ warehouseId, hujjatSanasi, actuals, korobkalar, tanlanganModifikatsiyaIds, note, boshlangich }, modal);
  const [formaXatosi, setFormaXatosi] = useState<FormaXatosi>(null);
  const fx = useMaydonXatolari(INVENTARIZATSIYA_XATO_QOIDALARI);
  const [qoldiqYuklanmoqda, setQoldiqYuklanmoqda] = useState(false);
  const [qidiruv, setQidiruv] = useState("");
  const [sanaDan, setSanaDan] = useState("");
  const [sanaGacha, setSanaGacha] = useState("");
  const [holatFiltri, setHolatFiltri] = useState("ALL");
  const [omborFiltri, setOmborFiltri] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [ustunlarMenyusi, setUstunlarMenyusi] = useState(false);
  const [korinadiganUstunlar, setKorinadiganUstunlar] = useState<Set<InventarizatsiyaUstuni>>(
    () => new Set(INVENTARIZATSIYA_USTUNLARI.map((ustun) => ustun.id))
  );
  const [sozlamaJoylashuvi, setSozlamaJoylashuvi] = useState({ top: 0, left: 0 });
  const sozlamaTugmaRef = useRef<HTMLButtonElement | null>(null);
  const sozlamaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void malumotlarniYuklashAgarKerak();
  }, [malumotlarniYuklashAgarKerak]);

  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  // Inventarizatsiya hujjatining mas'ul shaxsi har doim tizimga real kirgan
  // foydalanuvchi bo'lishi kerak — boshqa xodimga o'tkazib bo'lmaydi.
  useEffect(() => {
    if (joriyProfil?.id && !tahrirHujjati && !qoralamaHujjati) setResponsibleId(joriyProfil.id);
  }, [joriyProfil, tahrirHujjati, qoralamaHujjati]);

  const mahsulotMenyuJoylashuviniYangilash = useCallback(() => {
    const rect = mahsulotSearchRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menyuBalandligi = 256;
    const pastgaTop = rect.bottom + 4;
    setMahsulotMenyuJoylashuvi(
      pastgaTop + menyuBalandligi <= window.innerHeight - 12
        ? { top: pastgaTop, left: rect.left, width: rect.width }
        : {
            bottom: window.innerHeight - rect.top + 4,
            maxHeight: Math.max(80, Math.min(menyuBalandligi, rect.top - 16)),
            left: rect.left,
            width: rect.width,
          }
    );
  }, []);

  useEffect(() => {
    if (!mahsulotDropdownOchiq) return;
    function tashqarigaBosish(event: MouseEvent) {
      const target = event.target as Node;
      if (
        !mahsulotSearchRef.current?.contains(target) &&
        !mahsulotMenyuRef.current?.contains(target)
      ) {
        setMahsulotDropdownOchiq(false);
      }
    }
    mahsulotMenyuJoylashuviniYangilash();
    document.addEventListener("pointerdown", tashqarigaBosish);
    window.addEventListener("resize", mahsulotMenyuJoylashuviniYangilash);
    window.addEventListener("scroll", mahsulotMenyuJoylashuviniYangilash, true);
    return () => {
      document.removeEventListener("pointerdown", tashqarigaBosish);
      window.removeEventListener("resize", mahsulotMenyuJoylashuviniYangilash);
      window.removeEventListener("scroll", mahsulotMenyuJoylashuviniYangilash, true);
    };
  }, [mahsulotDropdownOchiq, mahsulotMenyuJoylashuviniYangilash]);

  const sozlamaJoylashuviniYangilash = useCallback(() => {
    const rect = sozlamaTugmaRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menyuKengligi = 256;
    const menyuBalandligi = 330;
    const left = Math.min(window.innerWidth - menyuKengligi - 12, Math.max(12, rect.right - menyuKengligi));
    const pastgaTop = rect.bottom + 8;
    const top = pastgaTop + menyuBalandligi <= window.innerHeight - 12
      ? pastgaTop
      : Math.max(12, rect.top - menyuBalandligi - 8);
    setSozlamaJoylashuvi({ top, left });
  }, []);

  useEffect(() => {
    if (!ustunlarMenyusi) return;
    function tashqarigaBosish(event: MouseEvent) {
      const target = event.target as Node;
      if (!sozlamaRef.current?.contains(target) && !sozlamaTugmaRef.current?.contains(target)) {
        setUstunlarMenyusi(false);
      }
    }
    sozlamaJoylashuviniYangilash();
    document.addEventListener("pointerdown", tashqarigaBosish);
    window.addEventListener("resize", sozlamaJoylashuviniYangilash);
    window.addEventListener("scroll", sozlamaJoylashuviniYangilash, true);
    return () => {
      document.removeEventListener("pointerdown", tashqarigaBosish);
      window.removeEventListener("resize", sozlamaJoylashuviniYangilash);
      window.removeEventListener("scroll", sozlamaJoylashuviniYangilash, true);
    };
  }, [sozlamaJoylashuviniYangilash, ustunlarMenyusi]);

  const omborMap = useMemo(
    () => new Map(store.omborlar.map((ombor) => [ombor.id, ombor.name])),
    [store.omborlar]
  );
  const xodimMap = useMemo(
    () => new Map(store.xodimlar.map((xodim) => [xodim.id, xodim])),
    [store.xodimlar]
  );

  const qoldiqlar = useMemo(
    () =>
      store.qoldiqlar.filter(
        (qoldiq) =>
          Boolean(warehouseId) &&
          (qoldiq.warehouseId === warehouseId || qoldiq.warehouse?.id === warehouseId)
      ),
    [store.qoldiqlar, warehouseId]
  );
  // Omborda hali hech qachon qoldig'i bo'lmagan (Kirim qilinmagan) mahsulotlarni ham qidirib
  // qo'shish mumkin — boshlang'ich qoldiqni Kirimsiz kiritish uchun.
  // Tizimdagi qoldig'i 0 deb ko'rsatiladi, chunki stock-balance'da hali yozuvi yo'q.
  const barchaTanlovlar: OmborQoldigi[] = useMemo(() => {
    if (!warehouseId) return qoldiqlar;
    const qoldiqByModification = new Map(qoldiqlar.map((qoldiq) => [qoldiq.modificationId, qoldiq]));
    const yangilari: OmborQoldigi[] = store.modifikatsiyalar
      .filter((modifikatsiya) => !qoldiqByModification.has(modifikatsiya.id))
      .map((modifikatsiya) => ({
        modificationId: modifikatsiya.id,
        warehouseId,
        availableQuantity: 0,
        modification: modifikatsiya,
      }));
    const tanlovlar = [...qoldiqlar, ...yangilari];
    if (qoralamaHujjati) {
      // Qoralama qatorlari tizim qoldig'i — bugungi (jonli) qoldiq; katalogda topilmagan qator ham ro'yxatdan tushib qolmasin.
      const bor = new Set(tanlovlar.map((qoldiq) => qoldiq.modificationId));
      const qolganlari = (qoralamaHujjati.items ?? []).filter((item) => !bor.has(item.modificationId)).map((item) => ({
        modificationId: item.modificationId,
        warehouseId,
        availableQuantity: Number(item.expectedQuantity ?? 0) || 0,
        modification: item.modification,
      }));
      return [...tanlovlar, ...qolganlari];
    }
    return tahrirHujjati ? inventarizatsiyaTahrirTanlovlari(tahrirHujjati, tanlovlar) : tanlovlar;
  }, [qoldiqlar, store.modifikatsiyalar, warehouseId, tahrirHujjati, qoralamaHujjati]);

  // Jadvalda faqat qidirib (yoki shtrix-kod bilan) qo'shilgan mahsulotlar turadi: ombordagi
  // barcha qoldiq avtomatik chiqmaydi, backend ham faqat ro'yxatdagilarni tuzatadi.
  const inventarizatsiyaQatorlari = useMemo(() => {
    const tanlovByModification = new Map(barchaTanlovlar.map((qoldiq) => [qoldiq.modificationId, qoldiq]));
    return tanlanganModifikatsiyaIds
      .map((modificationId) => tanlovByModification.get(modificationId))
      .filter((qoldiq): qoldiq is OmborQoldigi => Boolean(qoldiq));
  }, [barchaTanlovlar, tanlanganModifikatsiyaIds]);

  // Korobkada sanash uchun tovar birliklari (Mahsulotlar → birliklar): faqat jadvaldagi tovarlarniki yuklanadi.
  const modifikatsiyaXaritasi = useMemo(() => new Map(store.modifikatsiyalar.map((item) => [item.id, item])), [store.modifikatsiyalar]);
  function qatorTovari(qoldiq: OmborQoldigi) {
    const katalog = modifikatsiyaXaritasi.get(qoldiq.modificationId);
    return qoldiq.modification?.productId ?? qoldiq.modification?.product?.id ?? katalog?.productId ?? katalog?.product?.id ?? "";
  }
  const tovarBirliklari = useTovarBirliklari(inventarizatsiyaQatorlari.map(qatorTovari));
  // Shu variantga qo'llanadigan birliklar: variantning o'z qatori (1 l: 1 blok = 8), bo'lmasa umumiy (1 blok = 12).
  function qatorBirliklariRoyxati(qoldiq: OmborQoldigi) {
    return variantBirliklari(tovarBirliklari[qatorTovari(qoldiq)], qoldiq.modificationId);
  }
  function qatorKorobkaBirliklari(qoldiq: OmborQoldigi): KorobkaBirligi[] {
    return korobkaBirliklari(qatorBirliklariRoyxati(qoldiq) ?? []);
  }
  function qatorAsosiyBirligi(qoldiq: OmborQoldigi) {
    const asosiy = (qatorBirliklariRoyxati(qoldiq) ?? []).find((birlik) => birlik.asosiy);
    return asosiy?.qisqa || asosiy?.nomi || t("inventarizatsiya.createModal.box.baseUnit");
  }
  // Asosiy birlik kasr emas (dona): korobka × koeffitsient + ochiq qolgani butun son bo'lishi shart (backend QUANTITY_NOT_WHOLE).
  function butunBirlikmi(birliklar: readonly { asosiy: boolean; kasr: boolean }[] | undefined) {
    const asosiy = birliklar?.find((birlik) => birlik.asosiy);
    return asosiy ? !asosiy.kasr : false;
  }
  function qatorButunmi(qoldiq: OmborQoldigi) {
    return butunBirlikmi(qatorBirliklariRoyxati(qoldiq));
  }
  // Qator korobkada sanalmoqda: saqlangan birlik tovarda hali bor bo'lsa (birliklar yuklanguncha — oddiy maydon, jami bilan).
  // Tahrirda ochilgan qatorning koeffitsienti o'shandan beri o'zgargan bo'lsa ham oddiy maydon: saqlangan jami o'zgarmay qoladi.
  function faolKorobka(qoldiq: OmborQoldigi) {
    const korobka = korobkalar[qoldiq.modificationId];
    if (!korobka) return null;
    const birlik = qatorKorobkaBirliklari(qoldiq).find((item) => item.unitId === korobka.unitId);
    if (!birlik) return null;
    if (korobka.koeff !== undefined && Math.abs(korobka.koeff - birlik.koeff) > 1e-9) return null;
    return { korobka, birlik };
  }

  function korobkaOzgardi(modificationId: string, sanoq: KorobkaSanogi, koeff: number, butun: boolean) {
    setFormaXatosi(null);
    // Qo'lda o'zgartirilgan sanoq hozirgi koeffitsient bilan hisoblanadi (saqlangan koeffitsient endi kerak emas).
    const yangi: KorobkaSanogi = { unitId: sanoq.unitId, yopiq: sanoq.yopiq, ochiq: sanoq.ochiq };
    setKorobkalar((oldingi) => ({ ...oldingi, [modificationId]: yangi }));
    setActuals((oldingi) => ({ ...oldingi, [modificationId]: korobkaJamiMatni(yangi, koeff, butun) }));
  }

  /**
   * Saqlashdan oldin korobkali qatorlarning birliklari serverdan qayta olinadi (backend korobka qatorini birlikning HOZIRGI koeffitsienti
   * bilan hisoblaydi). Ekrandagi koeffitsient eskirgan bo'lsa jami qayta hisoblanadi va saqlash to'xtatiladi — foydalanuvchi yangi jamini
   * ko'radi. Natija: modificationId → korobka so'rov qatori (null — oddiy actualQuantity); butun natija `null` — saqlash to'xtatildi.
   */
  async function korobkaQatorlariniTayyorlash(): Promise<Record<string, InventarizatsiyaSoroviQatori | null> | null> {
    const qatorlar = inventarizatsiyaQatorlari.filter((qoldiq) => korobkalar[qoldiq.modificationId]);
    if (!qatorlar.length) return {};
    const yangi = await tovarBirliklariniYangilash(qatorlar.map(qatorTovari));
    const natija: Record<string, InventarizatsiyaSoroviQatori | null> = {};
    const qaytaHisob: Record<string, string> = {};
    for (const qoldiq of qatorlar) {
      const id = qoldiq.modificationId;
      const korobka = korobkalar[id];
      const royxat = variantBirliklari(yangi[qatorTovari(qoldiq)] ?? [], id);
      const birlik = korobkaBirliklari(royxat).find((item) => item.unitId === korobka.unitId);
      const butun = butunBirlikmi(royxat);
      // Birlik o'chirilgan yoki saqlangan qatorning koeffitsienti o'zgargan: ekrandagi jami oddiy miqdor bo'lib ketadi.
      if (!birlik || (korobka.koeff !== undefined && Math.abs(korobka.koeff - birlik.koeff) > 1e-9)) {
        natija[id] = null;
        continue;
      }
      const ekrandagi = faolKorobka(qoldiq);
      if (ekrandagi && Math.abs(ekrandagi.birlik.koeff - birlik.koeff) > 1e-9) {
        qaytaHisob[id] = korobkaJamiMatni(korobka, birlik.koeff, butun);
        continue;
      }
      natija[id] = korobkaSoroviQatori(id, korobka, birlik.koeff, butun);
    }
    if (Object.keys(qaytaHisob).length) {
      setActuals((oldingi) => ({ ...oldingi, ...qaytaHisob }));
      setFormaXatosi({ key: "inventarizatsiya.createModal.box.factorChanged" });
      // Ko'rib chiqish bosqichidan sanoqqa qaytiladi: yangi jami jadvalda ko'rinadi.
      setReviewAction(null);
      return null;
    }
    return natija;
  }

  // "Sanash birligi" (umumiy birlik): hamma qatorni bir yo'la korobkada sanashga o'tkazish (shu birligi bor tovarlarda), "Asosiy birlik" —
  // hammasini oddiy sanashga qaytarish (jami saqlanadi). Keyin qo'shilgan tovarlar ham birliklari yuklangach shu birlikda ochiladi;
  // qatorda qo'lda o'chirilgani qayta yoqilmaydi.
  const [umumiySanash, setUmumiySanash] = useState<string | null>(null);
  const [umumiySanashXabari, setUmumiySanashXabari] = useState("");
  const umumiyQollangan = useRef(new Set<string>());
  const { t: tb } = useTranslation("ombor_kichik");
  const umumiySanashVariantlari = umumiyBirlikVariantlari(inventarizatsiyaQatorlari.map((qoldiq) => qatorBirliklariRoyxati(qoldiq)), (birlik) => birlik.koeff > 1);
  function umumiySanashniTozalash() {
    setUmumiySanash(null);
    setUmumiySanashXabari("");
    umumiyQollangan.current = new Set();
  }
  function umumiySanashniTanlash(unitId: string) {
    setUmumiySanash(unitId);
    // Birliklari hali yuklanmagan qatorlar belgilanmaydi: yuklangach effekt ularga ham qo'llaydi.
    umumiyQollangan.current = new Set(inventarizatsiyaQatorlari.filter((qoldiq) => qatorBirliklariRoyxati(qoldiq)).map((qoldiq) => qoldiq.modificationId));
    let qolgan = 0;
    for (const qoldiq of inventarizatsiyaQatorlari) {
      const id = qoldiq.modificationId;
      if (!unitId) {
        if (korobkalar[id]) korobkaniOchirish(id);
        continue;
      }
      if (!qatorBirliklariRoyxati(qoldiq)) continue;
      const birlik = qatorKorobkaBirliklari(qoldiq).find((item) => item.unitId === unitId);
      if (!birlik) {
        qolgan += 1;
        continue;
      }
      if (faolKorobka(qoldiq)?.korobka.unitId === unitId) continue;
      korobkaOzgardi(id, korobkagaAjratish(actuals[id], birlik), birlik.koeff, qatorButunmi(qoldiq));
    }
    const nom = umumiySanashVariantlari.find((variant) => variant.unitId === unitId)?.nom ?? "";
    setUmumiySanashXabari(unitId && qolgan > 0 ? tb("hujjatBirligi.umumiy.skipped", { count: qolgan, unit: nom }) : "");
  }
  // Keyin qo'shilgan qatorlar: tovar birliklari yuklangach bir marta (deps yo'q — har chizishda faqat yangi qatorlar tekshiriladi).
  useEffect(() => {
    const unitId = umumiySanash;
    if (!unitId) return;
    for (const qoldiq of inventarizatsiyaQatorlari) {
      const id = qoldiq.modificationId;
      if (umumiyQollangan.current.has(id)) continue;
      const royxat = qatorBirliklariRoyxati(qoldiq);
      if (!royxat) continue;
      umumiyQollangan.current.add(id);
      if (korobkalar[id]) continue;
      const birlik = korobkaBirliklari(royxat).find((item) => item.unitId === unitId);
      if (birlik) korobkaOzgardi(id, korobkagaAjratish(actuals[id], birlik), birlik.koeff, butunBirlikmi(royxat));
    }
  });

  function korobkaniOchirish(modificationId: string) {
    setKorobkalar((oldingi) => {
      const keyingi = { ...oldingi };
      delete keyingi[modificationId];
      return keyingi;
    });
    // Noto'g'ri korobka sanog'i oddiy maydonga "x" bo'lib o'tmasin.
    setActuals((oldingi) => (oldingi[modificationId] === "x" ? { ...oldingi, [modificationId]: "" } : oldingi));
  }

  const sanoqXulosasi = useMemo(() => {
    let counted = 0;
    let surplus = 0;
    let shortage = 0;
    const uncounted: string[] = [];
    const invalid: string[] = [];
    const variances: Array<{ id: string; name: string; system: number; actual: number; difference: number }> = [];
    for (const row of inventarizatsiyaQatorlari) {
      const raw = actuals[row.modificationId]?.trim();
      if (!raw) {
        uncounted.push(modificationNomi(row.modification));
        continue;
      }
      const actual = Number(raw);
      if (!Number.isFinite(actual) || actual < 0) {
        invalid.push(modificationNomi(row.modification));
        continue;
      }
      counted += 1;
      const system = tizimQoldigi(row);
      const difference = actual - system;
      if (difference > 0) surplus += difference;
      if (difference < 0) shortage += Math.abs(difference);
      // Faqat ortiqcha (musbat) farq qoldiqqa qo'shiladi; kamomad ombordan ayirilmaydi.
      if (difference > 0 || (tahrirHujjati && difference < 0)) variances.push({ id: row.modificationId, name: modificationNomi(row.modification), system, actual, difference });
    }
    return { counted, uncounted, invalid, surplus, shortage, variances };
  }, [actuals, inventarizatsiyaQatorlari, tahrirHujjati]);

  // "Mahsulot qo'shish" ro'yxatida hali qatorga kiritilmagan tanlovlar — FULL turida
  // avtomatik qoldiqlar ham hisobga olinadi (ularni qayta taklif qilmaslik uchun).
  const tanlanmaganTanlovlar = useMemo(() => {
    const kiritilganIds = new Set(inventarizatsiyaQatorlari.map((qoldiq) => qoldiq.modificationId));
    return barchaTanlovlar.filter((qoldiq) => !kiritilganIds.has(qoldiq.modificationId));
  }, [barchaTanlovlar, inventarizatsiyaQatorlari]);

  // Qidiruv maydoni ro'yxat ostida qotirilgan: yangi qator qo'shilganda ro'yxat pastiga siljiydi.
  useEffect(() => {
    const royxat = jadvalRef.current;
    if (royxat) royxat.scrollTop = royxat.scrollHeight;
  }, [inventarizatsiyaQatorlari.length]);

  // Qidiruv matniga mos tanlovlar — mahsulot nomi, shtrix-kod yoki artikul bo'yicha qidiriladi.
  // Tartib backend qidiruvi bilan bir xil (aniq mos kelgani birinchi), chunki Enter birinchi natijani qo'shadi.
  // Qidiruv matni bo'sh bo'lsa hech narsa ko'rsatilmaydi: ro'yxat faqat yozilgandan keyin chiqadi.
  const qidiruvYozilgan = mahsulotQidiruv.trim().length > 0;
  const mahsulotQidiruviMoslari = useMemo(
    () => (qidiruvYozilgan ? mahsulotQidiruvi(tanlanmaganTanlovlar, mahsulotQidiruv) : []),
    [qidiruvYozilgan, tanlanmaganTanlovlar, mahsulotQidiruv]
  );
  const mahsulotRoyxatiKorinadi = mahsulotDropdownOchiq && qidiruvYozilgan;

  function mahsulotQoshish(modificationId: string) {
    if (qoldiqYuklanmoqda) return;
    const qoldiq = barchaTanlovlar.find((item) => item.modificationId === modificationId);
    if (!qoldiq) return;
    // Tez-tez bosilgan Enter yoki ikki marta bosish bitta mahsulotni ikki marta qo'shmasin.
    if (inventarizatsiyaQatorlari.some((item) => item.modificationId === modificationId)) return;
    setFormaXatosi(null);
    fx.tozala("items");
    setTanlanganModifikatsiyaIds((oldingi) => (oldingi.includes(modificationId) ? oldingi : [...oldingi, modificationId]));
    setMahsulotQidiruv("");
    // Qidiruv matni tozalandi: keyingi mahsulot yozilmaguncha ro'yxat yopiq turadi.
    setMahsulotDropdownOchiq(false);
    setMahsulotFaolIndeks(-1);
    // Yangi qator qo'shilgach fokus yana mahsulot qidiruv maydoniga qaytadi (keyingi mahsulot uchun).
    setFokusNavbati((navbat) => navbat + 1);
  }

  // Qidiruv maydonida: ↑/↓ — ro'yxatda yurish, Enter — tanlangan mahsulotni qo'shish, Escape — ro'yxatni yopish.
  function mahsulotKlavishi(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    const moslar = mahsulotQidiruviMoslari;
    // ↑ ro'yxatning boshida (yoki ro'yxat yopiq bo'lsa) jadvalning oxirgi qatoriga, ya'ni miqdor maydoniga o'tadi:
    // yuqoridagi xatoni sichqonsiz tuzatish uchun. Yozilgan qidiruv matni saqlanadi.
    if (event.key === "ArrowUp" && (!mahsulotRoyxatiKorinadi || mahsulotFaolIndeks <= 0)) {
      const maydonlar = jadvalRef.current?.querySelectorAll<HTMLInputElement>("input[data-inventory-qty]");
      const oxirgi = maydonlar?.[maydonlar.length - 1];
      if (oxirgi) {
        event.preventDefault();
        setMahsulotDropdownOchiq(false);
        setMahsulotFaolIndeks(-1);
        oxirgi.focus();
        oxirgi.select();
        return;
      }
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      // Hali hech narsa yozilmagan: ro'yxat ochilmaydi.
      if (moslar.length === 0) {
        if (qidiruvYozilgan) setMahsulotDropdownOchiq(true);
        return;
      }
      const pastga = event.key === "ArrowDown";
      let keyingi: number;
      if (!mahsulotDropdownOchiq) keyingi = pastga ? 0 : moslar.length - 1;
      else if (pastga) keyingi = (mahsulotFaolIndeks + 1) % moslar.length;
      else keyingi = mahsulotFaolIndeks <= 0 ? moslar.length - 1 : mahsulotFaolIndeks - 1;
      setMahsulotDropdownOchiq(true);
      setMahsulotFaolIndeks(keyingi);
      window.requestAnimationFrame(() => {
        { const variant = document.getElementById(`inventory-product-option-${keyingi}`); variantniKorsatish(variant?.closest<HTMLElement>('[role="listbox"]'), variant); }
      });
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (!mahsulotDropdownOchiq) {
        // Ro'yxat Escape bilan yopilgan bo'lsa, Enter uni qayta ochadi (mahsulot qo'shilmaydi).
        if (mahsulotQidiruv.trim()) {
          setMahsulotDropdownOchiq(true);
          setMahsulotFaolIndeks(0);
        }
        return;
      }
      const tanlangan = moslar[mahsulotFaolIndeks];
      if (tanlangan) mahsulotQoshish(tanlangan.modificationId);
      return;
    }
    if (event.key === "Escape" && mahsulotRoyxatiKorinadi) {
      event.preventDefault();
      event.stopPropagation();
      setMahsulotDropdownOchiq(false);
      setMahsulotFaolIndeks(-1);
      return;
    }
    if (event.key === "Tab") setMahsulotDropdownOchiq(false);
  }

  // Miqdor maydonlari orasida Excel kabi yurish: ↓/Enter — keyingi qator, ↑/Shift+Enter — oldingi qator.
  // Oxirgi qatordan pastga mahsulot qidiruviga o'tadi; birinchi qatordan yuqoriga o'tilmaydi.
  function miqdorKlaviaturasi(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      miqdorlarOrasidaYurish(event.currentTarget, event.shiftKey ? -1 : 1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      // Sonni oshirib-kamaytirish o'rniga qatorlar orasida yuriladi (sichqoncha bilan spinner ishlaydi).
      event.preventDefault();
      miqdorlarOrasidaYurish(event.currentTarget, event.key === "ArrowDown" ? 1 : -1);
    }
  }

  function miqdorlarOrasidaYurish(joriy: HTMLInputElement, yonalish: 1 | -1) {
    const maydonlar = Array.from(jadvalRef.current?.querySelectorAll<HTMLInputElement>("input[data-inventory-qty]") ?? []);
    const keyingi = maydonlar[maydonlar.indexOf(joriy) + yonalish];
    if (keyingi) {
      keyingi.focus();
      keyingi.select();
      return;
    }
    if (yonalish === 1) mahsulotInputRef.current?.focus();
  }

  useEffect(() => {
    if (fokusNavbati === 0) return;
    const qidiruv = mahsulotInputRef.current;
    if (qidiruv) {
      if (document.activeElement !== qidiruv) qidiruv.focus({ preventScroll: true });
      qidiruv.scrollIntoView({ block: "nearest" });
      // Qidiruv qatori pastga siljigan: ochiq ro'yxat yangi joyga ko'chadi.
      mahsulotMenyuJoylashuviniYangilash();
      return;
    }
    // Barcha mahsulotlar qo'shib bo'lingan: qidiruv qatori yo'q, oxirgi miqdor maydoniga o'tamiz.
    const maydonlar = jadvalRef.current?.querySelectorAll<HTMLInputElement>("input[data-inventory-qty]");
    maydonlar?.[maydonlar.length - 1]?.focus();
  }, [fokusNavbati, mahsulotMenyuJoylashuviniYangilash]);

  function barcodeSanash() {
    const code = barcodeInput.trim().toLowerCase();
    if (!warehouseId || !code) return;
    const matches = barchaTanlovlar.filter((row) => row.modification?.barcode?.trim().toLowerCase() === code);
    if (matches.length !== 1) {
      setScanFeedback(t(matches.length ? "inventarizatsiya.createModal.scanAmbiguous" : "inventarizatsiya.createModal.scanNotFound"));
      // Keyingi skan xato kod bilan qo'shilib ketmasligi uchun matn belgilab qo'yiladi (yangi skan uni almashtiradi).
      barcodeInputRef.current?.select();
      return;
    }
    const row = matches[0];
    if (!inventarizatsiyaQatorlari.some((item) => item.modificationId === row.modificationId)) {
      fx.tozala("items");
      setTanlanganModifikatsiyaIds((previous) => previous.includes(row.modificationId) ? previous : [...previous, row.modificationId]);
    }
    const korobkadaSanalmoqda = faolKorobka(row);
    if (korobkadaSanalmoqda) {
      // Korobkada sanalayotgan qatorda skan ochiq qolganiga 1 qo'shadi (jami ham shunga mos).
      const { korobka, birlik } = korobkadaSanalmoqda;
      const ochiq = Number(korobka.ochiq.trim() || 0);
      korobkaOzgardi(row.modificationId, { ...korobka, ochiq: String((Number.isFinite(ochiq) && ochiq >= 0 ? ochiq : 0) + 1) }, birlik.koeff, qatorButunmi(row));
    } else {
      // Ko'rinmayotgan (birliklar yuklanmagan yoki koeffitsienti o'zgargan) korobka sanog'i so'rovga ketib, skanni yo'qotmasin.
      if (korobkalar[row.modificationId]) korobkaniOchirish(row.modificationId);
      setActuals((previous) => {
      const current = previous[row.modificationId]?.trim();
      const number = current && Number.isFinite(Number(current)) && Number(current) >= 0 ? Number(current) : 0;
      return { ...previous, [row.modificationId]: String(number + 1) };
    });
    }
    setBarcodeInput("");
    setScanFeedback(t("inventarizatsiya.createModal.scanSuccess", { name: modificationNomi(row.modification) }));
    setFormaXatosi(null);
    // "Sanash" tugmasi bosilgan bo'lsa ham fokus shtrix-kod maydonida qoladi — keyingi skanga tayyor.
    barcodeInputRef.current?.focus();
  }

  const inventarizatsiyaStatistikasi = useMemo(() => {
    const jami = store.inventarizatsiyalar.length;
    const tugallangan = store.inventarizatsiyalar.filter((item) => String(item.status ?? "").toUpperCase() === "CONFIRMED").length;
    const bekorQilingan = store.inventarizatsiyalar.filter((item) => ["CANCELLED", "CANCELED"].includes(String(item.status ?? "").toUpperCase())).length;
    const jarayonda = store.inventarizatsiyalar.filter((item) => !["CONFIRMED", "CANCELLED", "CANCELED"].includes(String(item.status ?? "").toUpperCase())).length;
    return { jami, tugallangan, jarayonda, bekorQilingan };
  }, [store.inventarizatsiyalar]);

  const korinadiganHujjatlar = useMemo(() => {
    const query = qidiruv.trim().toLowerCase();
    return store.inventarizatsiyalar.filter((item) => {
      const masul = item.responsible ?? (item.responsibleId ? xodimMap.get(item.responsibleId) : undefined);
      const matnMos = !query || [
        hujjatRaqami(item),
        item.warehouse?.name ?? omborMap.get(item.warehouseId),
        masul?.fullName ?? masul?.username ?? masul?.name,
        holat(item.status),
        item.type === "PARTIAL" ? t("inventarizatsiya.typePartial") : t("inventarizatsiya.typeFull"),
        boshlangichQoldiqmi(item) ? t("opening.badge", { ns: "ombor_hujjat" }) : "",
        sana(item.date ?? item.createdAt),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
      const status = String(item.status ?? "DRAFT").toUpperCase();
      // Hujjat sanasi (`date`, Toshkent kuni); eski yozuvlarda — yaratilgan kun.
      const hujjatKuni = toshkentKuni(item.date ?? item.createdAt);
      return matnMos &&
        (holatFiltri === "ALL" || status === holatFiltri || (holatFiltri === "CANCELLED" && status === "CANCELED")) &&
        (omborFiltri === "ALL" || item.warehouseId === omborFiltri) &&
        (!sanaDan || Boolean(hujjatKuni && hujjatKuni >= sanaDan)) &&
        (!sanaGacha || Boolean(hujjatKuni && hujjatKuni <= sanaGacha));
    });
  }, [holatFiltri, omborFiltri, omborMap, qidiruv, sanaDan, sanaGacha, store.inventarizatsiyalar, t, xodimMap]);
  const sahifadagiHujjatlar = useMemo(() => korinadiganHujjatlar.slice((page - 1) * pageSize, page * pageSize), [korinadiganHujjatlar, page, pageSize]);
  useEffect(() => setPage(1), [korinadiganHujjatlar, pageSize]);

  const faolUstunlar = INVENTARIZATSIYA_USTUNLARI.filter((ustun) => korinadiganUstunlar.has(ustun.id));
  const sanalmaganXato = formaXatosi?.key === "inventarizatsiya.createModal.errors.uncounted";

  function ustunniAlmashtirish(id: InventarizatsiyaUstuni) {
    setKorinadiganUstunlar((oldingi) => {
      const keyingi = new Set(oldingi);
      if (keyingi.has(id)) {
        if (keyingi.size > 1) keyingi.delete(id);
      } else {
        keyingi.add(id);
      }
      return keyingi;
    });
  }

  function jadvalKatagi(item: (typeof store.inventarizatsiyalar)[number], ustun: InventarizatsiyaUstuni, tartibRaqami: number): ReactNode {
    const status = String(item.status ?? "DRAFT").toUpperCase();
    const masul = item.responsible ?? (item.responsibleId ? xodimMap.get(item.responsibleId) : undefined);
    if (ustun === "nomi") return <span className="whitespace-nowrap font-black text-slate-900">№{tartibRaqami}</span>;
    if (ustun === "status") {
      return (
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${
          status === "CONFIRMED"
            ? "bg-emerald-50 text-emerald-600"
            : status === "CANCELLED" || status === "CANCELED"
              ? "bg-red-50 text-red-500"
              : "bg-slate-100 text-slate-500"
        }`}>
          {holat(item.status)}
        </span>
      );
    }
    if (ustun === "yaratilgan") {
      return (
        <span className="whitespace-nowrap">
          {sana(item.date ?? item.createdAt)}
          <KiritilganBelgisi date={item.date} createdAt={item.createdAt} />
        </span>
      );
    }
    if (ustun === "ombor") return item.warehouse?.name ?? omborMap.get(item.warehouseId) ?? t("inventarizatsiya.unknownWarehouse");
    if (ustun === "masul") return masul?.fullName ?? masul?.username ?? masul?.name ?? t("inventarizatsiya.unassigned");
    const turi = item.type === "PARTIAL" ? t("inventarizatsiya.typePartial") : t("inventarizatsiya.typeFull");
    // Ro'yxatda filtr yo'q: belgi qatorning o'zidan (isOpening) chiziladi.
    return boshlangichQoldiqmi(item)
      ? <span className="inline-flex flex-wrap items-center gap-1.5">{turi}<BoshlangichQoldiqBelgisi /></span>
      : turi;
  }

  function formaniOchish() {
    store.xatolikniTozalash();
    // "Excel'dan yuklash" bir martalik: hujjat oynasi boshqa yo'l bilan tark etilsa (tahrir), keyingi ochilishda yuklash o'zi ochilmasin.
    setImportUchunId(null);
    setTahrirHujjati(null);
    setQoralamaHujjati(null);
    setWarehouseId("");
    setResponsibleId(joriyProfil?.id ?? "");
    setHujjatSanasi(bugungiToshkentKuni());
    setActuals({});
    setKorobkalar({});
    umumiySanashniTozalash();
    setBarcodeInput("");
    setScanFeedback("");
    setReviewAction(null);
    setTanlanganModifikatsiyaIds([]);
    setMahsulotQidiruv("");
    setMahsulotDropdownOchiq(false);
    setMahsulotFaolIndeks(-1);
    setNote("");
    setBoshlangich(false);
    setFormaXatosi(null);
    fx.ornat({});
    setModal(true);
  }

  function formaniYopish() {
    if (store.amalBajarilmoqda || tahrirQulfi.current) return;
    setModal(false);
    if (tahrirHujjati) setTanlanganId(tahrirHujjati.id);
    setTahrirHujjati(null);
    setFormaXatosi(null);
    fx.ornat({});
    store.xatolikniTozalash();
  }

  async function omborTanlash(id: string) {
    if (tahrirHujjati || qoralamaHujjati) return;
    setWarehouseId(id);
    setActuals({});
    setKorobkalar({});
    umumiySanashniTozalash();
    setBarcodeInput("");
    setScanFeedback("");
    setReviewAction(null);
    setTanlanganModifikatsiyaIds([]);
    setMahsulotQidiruv("");
    setMahsulotDropdownOchiq(false);
    setMahsulotFaolIndeks(-1);
    setFormaXatosi(null);
    fx.ornat({});
    store.xatolikniTozalash();
    if (!id) return;

    setQoldiqYuklanmoqda(true);
    await store.qoldiqlarniYuklash(id);
    setQoldiqYuklanmoqda(false);
  }

  async function tahrirlashniOchish(hujjat: InventarizatsiyaHujjati) {
    if (!inventarizatsiyaTahririMumkin(hujjat, joriyProfil?.role)) return;
    formaniOchish();
    setTahrirHujjati(hujjat);
    setTanlanganId(null);
    setWarehouseId(hujjat.warehouseId);
    setHujjatSanasi(toshkentKuni(hujjat.date ?? hujjat.createdAt));
    setResponsibleId(hujjat.responsibleId ?? "");
    setNote(hujjat.note ?? "");
    setTanlanganModifikatsiyaIds((hujjat.items ?? []).map(row => row.modificationId));
    setActuals(Object.fromEntries((hujjat.items ?? []).map(row => [row.modificationId, String(row.actualQuantity)])));
    // Korobkada sanalgan qatorlar shu ko'rinishda ochiladi ("5 korobka + 3").
    umumiySanashniTozalash();
    setKorobkalar(Object.fromEntries((hujjat.items ?? []).flatMap(row => {
      const korobka = saqlanganKorobka(row);
      return korobka ? [[row.modificationId, korobka]] : [];
    })));
    setQoldiqYuklanmoqda(true);
    try { await store.qoldiqlarniYuklash(hujjat.warehouseId); }
    finally { setQoldiqYuklanmoqda(false); }
  }

  // Qoralamani tahrirlash: yaratish oynasi saqlangan qiymatlar bilan to'ldiriladi (korobkali qatorlar korobka ko'rinishida).
  async function qoralamaniOchish(hujjat: InventarizatsiyaHujjati) {
    if (String(hujjat.status ?? "").toUpperCase() !== "DRAFT") return;
    formaniOchish();
    setQoralamaHujjati(hujjat);
    setTanlanganId(null);
    setWarehouseId(hujjat.warehouseId);
    setHujjatSanasi(toshkentKuni(hujjat.date ?? hujjat.createdAt));
    setResponsibleId(hujjat.responsibleId ?? joriyProfil?.id ?? "");
    setNote(hujjat.note ?? "");
    setBoshlangich(boshlangichQoldiqmi(hujjat));
    setTanlanganModifikatsiyaIds((hujjat.items ?? []).map(row => row.modificationId));
    setActuals(Object.fromEntries((hujjat.items ?? []).map(row => [row.modificationId, String(Number(row.actualQuantity))])));
    umumiySanashniTozalash();
    setKorobkalar(Object.fromEntries((hujjat.items ?? []).flatMap(row => {
      const korobka = saqlanganKorobka(row);
      return korobka ? [[row.modificationId, korobka]] : [];
    })));
    setQoldiqYuklanmoqda(true);
    try { await store.qoldiqlarniYuklash(hujjat.warehouseId); }
    finally { setQoldiqYuklanmoqda(false); }
  }

  async function tahrirniSaqlash() {
    if (!tahrirHujjati || tahrirQulfi.current || !inventarizatsiyaTahririMumkin(tahrirHujjati, joriyProfil?.role)) return;
    setFormaXatosi(null);
    fx.ornat({});
    store.xatolikniTozalash();
    if (!inventarizatsiyaQatorlari.length) {
      // Ro'yxat darajasidagi xato: mahsulotlar jadvali ustida ko'rsatiladi.
      fx.ornat({ items: t("inventarizatsiya.createModal.errors.selectAtLeastOne") });
      return;
    }
    if (sanoqXulosasi.uncounted.length) {
      setFormaXatosi({ key: "inventarizatsiya.createModal.errors.uncounted", params: { count: sanoqXulosasi.uncounted.length } });
      return;
    }
    if (sanoqXulosasi.invalid.length) {
      setFormaXatosi({ key: "inventarizatsiya.createModal.errors.invalidQuantity", params: { name: sanoqXulosasi.invalid[0] } });
      return;
    }
    tahrirQulfi.current = true;
    setTahrirSaqlanmoqda(true);
    try {
      const korobkaQatorlari = await korobkaQatorlariniTayyorlash();
      if (!korobkaQatorlari) return;
      const payload = inventarizatsiyaTahrirSorovi(tahrirHujjati, { ids: tanlanganModifikatsiyaIds, actuals, note, korobkalar: korobkaQatorlari });
      const hujjat = await fx.kuzat(() => store.inventarizatsiyaTahrirlash(tahrirHujjati.id, payload));
      if (!hujjat) return;
      // Savdo/POS ham alohida qoldiq keshini yuritadi.
      await useSavdoStore.getState().qoldiqlarniYuklash(hujjat.warehouseId);
      setModal(false);
      setTahrirHujjati(null);
      setTanlanganId(hujjat.id);
    } finally {
      tahrirQulfi.current = false;
      setTahrirSaqlanmoqda(false);
    }
  }

  function koribChiqish(action: "save" | "confirm") {
    setFormaXatosi(null);
    fx.ornat({});
    store.xatolikniTozalash();
    // Ombor va mahsulotlar ro'yxati xatosi maydonning o'zida (ombor tanlovi ostida, jadval ustida) ko'rsatiladi.
    if (!warehouseId) {
      fx.ornat({ warehouseId: t("inventarizatsiya.createModal.errors.selectWarehouse") });
      return;
    }
    if (inventarizatsiyaQatorlari.length === 0) {
      // Yangi qoralama qatorsiz ham saqlanadi (backend: items: []) — keyin Excel'dan to'ldiriladi. Tasdiqlash uchun qator shart.
      if (action === "save" && !qoralamaHujjati) {
        void boshQoralamaYaratish(false);
        return;
      }
      // Qatorsiz qoralama (masalan, Excel'dan yuklash uchun yaratilgan) ham saqlanadi — "Boshlang'ich qoldiq" belgisi, izoh, sana.
      if (action === "save" && qoralamaHujjati) {
        void boshQoralamaniSaqlash(qoralamaHujjati);
        return;
      }
      fx.ornat({ items: t("inventarizatsiya.createModal.errors.selectAtLeastOne") });
      return;
    }
    if (sanoqXulosasi.uncounted.length > 0) {
      setFormaXatosi({ key: "inventarizatsiya.createModal.errors.uncounted", params: { count: sanoqXulosasi.uncounted.length } });
      return;
    }
    if (sanoqXulosasi.invalid.length > 0) {
      setFormaXatosi({ key: "inventarizatsiya.createModal.errors.invalidQuantity", params: { name: sanoqXulosasi.invalid[0] } });
      return;
    }
    setReviewAction(action);
  }

  // Qatorsiz qoralamani saqlash (PATCH, items: []): belgi faqat o'zgargan bo'lsa yuboriladi; saqlangach hujjat oynasi qayta ochiladi.
  async function boshQoralamaniSaqlash(qoralama: InventarizatsiyaHujjati) {
    if (store.amalBajarilmoqda) return;
    const saqlandi = await fx.kuzat(() => store.inventarizatsiyaYangilash(qoralama.id, {
      ...tahrirSanasi(hujjatSanasi, toshkentKuni(qoralama.date ?? qoralama.createdAt)),
      warehouseId,
      type: qoralama.type === "FULL" ? "FULL" : "PARTIAL",
      responsibleId: responsibleId || undefined,
      note: note.trim(),
      ...isOpeningMaydoni(boshlangich, qoralama),
      items: [],
    }));
    if (!saqlandi) return;
    setModal(false);
    setQoralamaHujjati(null);
    setWarehouseId("");
    setNote("");
    setTanlanganId(qoralama.id);
  }

  // Qatorsiz qoralama (POST /inventory/stock-takes, items: []): ombor va sana bilan yaratiladi, hujjat oynasi ochiladi; `importBilan` bo'lsa
  // darhol "Excel'dan yuklash" oynasi ham ochiladi (yuklash faqat mavjud qoralamani to'ldiradi).
  async function boshQoralamaYaratish(importBilan: boolean) {
    if (store.amalBajarilmoqda) return;
    setFormaXatosi(null);
    fx.ornat({});
    store.xatolikniTozalash();
    if (!warehouseId) {
      fx.ornat({ warehouseId: t("inventarizatsiya.createModal.errors.selectWarehouse") });
      return;
    }
    const hujjat = await fx.kuzat(() => store.inventarizatsiyaYaratish({
      ...yangiHujjatSanasi(hujjatSanasi),
      warehouseId,
      type: YARATISH_TURI,
      responsibleId: responsibleId || undefined,
      note: note.trim() || undefined,
      ...isOpeningMaydoni(boshlangich),
      items: [],
    }));
    if (!hujjat) return;
    setModal(false);
    setWarehouseId("");
    setActuals({});
    setKorobkalar({});
    umumiySanashniTozalash();
    setNote("");
    setImportUchunId(importBilan ? hujjat.id : null);
    setTanlanganId(hujjat.id);
  }

  async function yaratish() {
    if (!reviewAction) return;
    setFormaXatosi(null);
    fx.ornat({});
    store.xatolikniTozalash();
    if (sanoqXulosasi.uncounted.length > 0) {
      setFormaXatosi({ key: "inventarizatsiya.createModal.errors.uncounted", params: { count: sanoqXulosasi.uncounted.length } });
      return;
    }
    if (sanoqXulosasi.invalid.length > 0) {
      setFormaXatosi({ key: "inventarizatsiya.createModal.errors.invalidQuantity", params: { name: sanoqXulosasi.invalid[0] } });
      return;
    }
    // Ombor qoldig'i hech qachon kamaytirilmaydi: backend farqni (haqiqiy - tizim) bo'yicha FIFO
    // tuzatish qiladi, shuning uchun haqiqiy miqdor eng kamida joriy tizim qoldig'iga tenglashtiriladi.
    // Sotuvlar tufayli o'zgargan bo'lishi mumkinligi uchun qoldiq yuborishdan oldin qayta olinadi.
    const joriyQoldiq = new Map<string, number>();
    for (const qoldiq of inventarizatsiyaQatorlari) joriyQoldiq.set(qoldiq.modificationId, tizimQoldigi(qoldiq));
    try {
      const yangiQoldiqlar = await omborQoldiqlari(warehouseId);
      const yigindi = new Map<string, number>();
      for (const qoldiq of yangiQoldiqlar) {
        yigindi.set(qoldiq.modificationId, (yigindi.get(qoldiq.modificationId) ?? 0) + tizimQoldigi(qoldiq));
      }
      for (const [modificationId, miqdor] of yigindi) {
        joriyQoldiq.set(modificationId, Math.max(miqdor, joriyQoldiq.get(modificationId) ?? 0));
      }
    } catch {
      // Yangilab bo'lmasa, ekrandagi qoldiq bilan davom etiladi
    }

    const korobkaQatorlari = await korobkaQatorlariniTayyorlash();
    if (!korobkaQatorlari) return;
    const itemMap = new Map<string, InventarizatsiyaSoroviQatori>();
    for (const qoldiq of inventarizatsiyaQatorlari) {
      const kiritilgan = actuals[qoldiq.modificationId]?.trim();
      if (!kiritilgan) {
        setFormaXatosi({ key: "inventarizatsiya.createModal.errors.uncounted", params: { count: sanoqXulosasi.uncounted.length } });
        return;
      }
      const actualQuantity = Number(kiritilgan);
      if (!Number.isFinite(actualQuantity) || actualQuantity < 0) {
        setFormaXatosi({
          key: "inventarizatsiya.createModal.errors.invalidQuantity",
          params: { name: modificationNomi(qoldiq.modification) },
        });
        return;
      }
      const joriy = joriyQoldiq.get(qoldiq.modificationId) ?? 0;
      // Korobkada sanalgan qator korobka ko'rinishida yuboriladi; jami joriy qoldiqdan kam bo'lsa (qoldiq kamaytirilmaydi) — oddiy miqdor.
      const korobkaQatori = korobkaQatorlari[qoldiq.modificationId] ?? null;
      itemMap.set(qoldiq.modificationId, korobkaQatori && actualQuantity >= joriy ? korobkaQatori : {
        modificationId: qoldiq.modificationId,
        actualQuantity: Math.max(actualQuantity, joriy),
      });
    }

    if (qoralamaHujjati) {
      // Qoralama: PATCH (sana faqat o'zgargan bo'lsa yuboriladi), keyin "Saqlash va tasdiqlash" bo'lsa tasdiqlanadi.
      const qoralamaId = qoralamaHujjati.id;
      const saqlandi = await fx.kuzat(() => store.inventarizatsiyaYangilash(qoralamaId, {
        ...tahrirSanasi(hujjatSanasi, toshkentKuni(qoralamaHujjati.date ?? qoralamaHujjati.createdAt)),
        warehouseId,
        type: qoralamaHujjati.type === "FULL" ? "FULL" : "PARTIAL",
        responsibleId: responsibleId || undefined,
        note: note.trim(),
        ...isOpeningMaydoni(boshlangich, qoralamaHujjati),
        items: Array.from(itemMap.values()),
      }));
      if (!saqlandi) return;
      // Tasdiq rad etilsa (masalan, boshlang'ich qoldiqdagi kamomad) hujjat oynasi ochilmaydi: u yuklanishda xatoni tozalaydi —
      // xato ro'yxat ustidagi bannerda qoladi (yangi hujjatdagi kabi).
      const tasdiqlandi = reviewAction !== "confirm" || (await store.inventarizatsiyaTasdiqlash(qoralamaId));
      setModal(false);
      setQoralamaHujjati(null);
      setWarehouseId("");
      setActuals({});
      setKorobkalar({});
      umumiySanashniTozalash();
      setNote("");
      // Yangilangan hujjat ko'rish oynasida qayta ochiladi.
      if (tasdiqlandi) setTanlanganId(qoralamaId);
      return;
    }

    const hujjat = await fx.kuzat(() => store.inventarizatsiyaYaratish({
      ...yangiHujjatSanasi(hujjatSanasi),
      warehouseId,
      type: YARATISH_TURI,
      responsibleId: responsibleId || undefined,
      note: note.trim() || undefined,
      ...isOpeningMaydoni(boshlangich),
      items: Array.from(itemMap.values()),
    }));
    if (!hujjat) return;

    if (reviewAction === "confirm") {
      const tasdiqlandi = await store.inventarizatsiyaTasdiqlash(hujjat.id);
      if (!tasdiqlandi) {
        setModal(false);
        return;
      }
    }

    setModal(false);
    setWarehouseId("");
    setActuals({});
    setKorobkalar({});
    umumiySanashniTozalash();
    setNote("");
  }

  return (
    <div className="space-y-5" style={INVENTORY_BLUE_THEME}>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-200"><FileText size={23} /></span>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-950">{t("inventarizatsiya.pageTitle")}</h1>
            <p className="mt-1 text-sm text-slate-500">{t("inventarizatsiya.pageSubtitle")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={formaniOchish}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 font-black text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"
        >
          <Plus size={18} /> {t("inventarizatsiya.createButton")}
        </button>
      </header>

      <HujjatStatistikaKartalari
        labels={[t("inventarizatsiya.stats.total"), t("inventarizatsiya.stats.completed"), t("inventarizatsiya.stats.inProgress"), t("inventarizatsiya.stats.cancelled")]}
        values={[inventarizatsiyaStatistikasi.jami, inventarizatsiyaStatistikasi.tugallangan, inventarizatsiyaStatistikasi.jarayonda, inventarizatsiyaStatistikasi.bekorQilingan]}
        selected={holatFiltri}
        onSelect={(holat) => { setHolatFiltri(holat); setPage(1); }}
        ariaLabel={t("inventarizatsiya.pageTitle")}
        loading={store.yuklanmoqda && store.inventarizatsiyalar.length === 0}
        loadingText={t("inventarizatsiya.loadingDocuments")}
      />

      <section className="grid gap-3 rounded-2xl border border-blue-100 bg-white p-3 shadow-[0_2px_8px_rgba(37,99,235,.05)] sm:grid-cols-2 @min-[890px]:grid-cols-[minmax(240px,1fr)_minmax(260px,1.1fr)_minmax(150px,.55fr)_minmax(170px,.65fr)] @min-[890px]:items-center">
        <label className="relative block min-w-0">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-blue-700" />
          <input
            value={qidiruv}
            onChange={(event) => setQidiruv(event.target.value)}
            placeholder={t("inventarizatsiya.searchPlaceholder")}
            className="h-12 w-full rounded-2xl border border-blue-100 bg-white pl-11 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
          />
        </label>
        <DateRangePicker
          from={sanaDan}
          to={sanaGacha}
          onChange={(from, to) => { setSanaDan(from); setSanaGacha(to); }}
          className="min-w-0"
          compact
        />
        <div className="flex h-12 items-center gap-2 px-1">
          <Filter size={17} className="shrink-0 text-blue-700" />
          <AppSelect value={holatFiltri} onChange={(event) => setHolatFiltri(event.target.value)} aria-label={t("inventarizatsiya.filters.status")} className="h-full min-w-0 flex-1 rounded-xl text-sm text-slate-600 [&_svg]:!text-blue-600 [&>button]:px-2">
            <option value="ALL">{t("inventarizatsiya.filters.allStatuses")}</option><option value="DRAFT">{t("inventarizatsiya.stats.inProgress")}</option><option value="CONFIRMED">{t("inventarizatsiya.stats.completed")}</option><option value="CANCELLED">{t("inventarizatsiya.stats.cancelled")}</option>
          </AppSelect>
        </div>
        <div className="flex h-12 items-center gap-2 px-1">
          <Package size={17} className="shrink-0 text-blue-700" />
          <AppSelect value={omborFiltri} onChange={(event) => setOmborFiltri(event.target.value)} aria-label={t("inventarizatsiya.filters.warehouse")} className="h-full min-w-0 flex-1 rounded-xl text-sm text-slate-600 [&_svg]:!text-blue-600 [&>button]:px-2">
            <option value="ALL">{t("inventarizatsiya.filters.allWarehouses")}</option>{store.omborlar.map((ombor) => <option key={ombor.id} value={ombor.id}>{ombor.name}</option>)}
          </AppSelect>
        </div>
      </section>

      {store.xatolik && !modal && (
        <div className="rounded-2xl bg-red-50 p-4 font-bold text-red-600">
          {store.xatolik}
          <div><KeyingiSanoqHavolasi /></div>
        </div>
      )}

      <OmborJadval className="border-blue-100 shadow-[0_3px_14px_rgba(37,99,235,.06)] [&_thead]:!bg-[#F4F8FF] [&_thead]:!text-blue-800 [&_thead_th]:!border-blue-100 [&_tbody]:!divide-blue-100 [&>div:last-child]:!border-blue-100 [&>div:last-child>button]:!border-blue-100 [&>div:last-child>button]:!text-blue-600 [&>div:last-child>button:hover]:!bg-blue-50 [&>div:last-child>div]:!bg-blue-50 [&>div:last-child>div>div]:!bg-blue-500">
        <SmartTable tableId="Ombor/Inventarizatsiya/table-1" replaceColumnControls><table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-black uppercase text-slate-500">
            <tr>
              {faolUstunlar.map((ustun) => <th data-column-id={"h1:" + (ustun.id)} key={ustun.id}>{t(ustun.nom)}</th>)}
              <th data-column-id="h2" className="sticky right-0 z-10 w-20 min-w-20 bg-[#F8FAFC] px-5 py-3 text-right">
                <button data-table-control
                  ref={sozlamaTugmaRef}
                  type="button"
                  onClick={() => {
                    if (!ustunlarMenyusi) sozlamaJoylashuviniYangilash();
                    setUstunlarMenyusi((oldingi) => !oldingi);
                  }}
                  aria-label={t("inventarizatsiya.columnsMenuAria")}
                  aria-expanded={ustunlarMenyusi}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-blue-600 transition hover:bg-blue-100"
                >
                  <Settings size={18} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-100">
            {sahifadagiHujjatlar.map((item, index) => {
              return (
              <tr key={item.id} onClick={() => setTanlanganId(item.id)} className="cursor-pointer text-slate-600 transition hover:bg-blue-50/60">
                {faolUstunlar.map((ustun) => <td key={ustun.id}>{jadvalKatagi(item, ustun.id, (page - 1) * pageSize + index + 1)}</td>)}
                <td className="sticky right-0 bg-white px-5 py-4 text-right group-hover:bg-blue-50/60">
                  <HujjatOchirish
                    guruh="ombor"
                    status={item.status}
                    nom={hujjatRaqami(item)}
                    izoh={String(item.status ?? "").toUpperCase() === "DRAFT" ? t("hujjatOchirish.freezeNote", { ns: "common" }) : undefined}
                    onTasdiq={() => store.inventarizatsiyaOchirish(item.id)}
                    onTiklash={() => store.inventarizatsiyaTiklash(item.id)}
                  />
                </td>
              </tr>
            );})}
            {store.yuklanmoqda && store.inventarizatsiyalar.length === 0 && (
              <tr>
                <td colSpan={faolUstunlar.length + 1} className="py-14 text-center text-gray-400">
                  <LoaderCircle size={22} className="mx-auto mb-2 animate-spin text-blue-600" />
                  <span className="block">{t("inventarizatsiya.loadingDocuments")}</span>
                </td>
              </tr>
            )}
            {!store.yuklanmoqda && korinadiganHujjatlar.length === 0 && (
              <tr>
                <td colSpan={faolUstunlar.length + 1} className="py-14 text-center text-gray-400">
                  <p>{qidiruv || sanaDan || sanaGacha || holatFiltri !== "ALL" || omborFiltri !== "ALL" ? t("inventarizatsiya.emptySearch") : t("inventarizatsiya.emptyList")}</p>
                </td>
              </tr>
            )}
          </tbody>
        </table></SmartTable>
      </OmborJadval>
      {!store.yuklanmoqda && <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_2px_8px_rgba(37,99,235,.05)] [&>div]:!border-0"><TablePagination accent="blue" page={page} pageSize={pageSize} totalItems={korinadiganHujjatlar.length} onPageChange={setPage} onPageSizeChange={setPageSize} /></div>}

      {ustunlarMenyusi &&
        createPortal(
          <div
            ref={sozlamaRef}
            role="menu"
            className="fixed z-[99990] w-64 overflow-hidden rounded-2xl border border-blue-100 bg-white p-2 text-left text-slate-600 shadow-2xl"
            style={{ ...INVENTORY_BLUE_THEME, top: sozlamaJoylashuvi.top, left: sozlamaJoylashuvi.left }}
          >
            {INVENTARIZATSIYA_USTUNLARI.map((ustun) => (
              <label key={ustun.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold hover:bg-blue-50">
                <input
                  type="checkbox"
                  checked={korinadiganUstunlar.has(ustun.id)}
                  onChange={() => ustunniAlmashtirish(ustun.id)}
                  className="h-4 w-4 accent-blue-600"
                />
                {t(ustun.nom)}
              </label>
            ))}
          </div>,
          document.body
        )}

      {modal && (
        <AppModal onClose={formaniYopish} ozgarishBor={ozgarishBor} className="p-3 sm:p-5">
          <div role="dialog" aria-modal="true" aria-labelledby="inventory-create-title" className="flex max-h-[min(94dvh,940px)] w-full max-w-[1360px] flex-col overflow-hidden rounded-[26px] border border-slate-200 bg-slate-50 shadow-[0_28px_90px_-24px_rgba(15,23,42,.45)]" style={INVENTORY_BLUE_THEME}>
            <header className="shrink-0 border-b border-blue-100 bg-gradient-to-r from-blue-50 via-white to-blue-50/50 px-5 py-5 sm:px-6">
              <div className="flex items-center gap-3 sm:gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-200 bg-white text-blue-600 shadow-sm"><ClipboardList size={24} strokeWidth={2} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 id="inventory-create-title" className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">{t(tahrirHujjati ? "inventarizatsiya.editModal.title" : qoralamaHujjati ? "inventarizatsiya.draftEdit.title" : "inventarizatsiya.createModal.title")}</h2>
                    <span className="rounded-lg border border-blue-200 bg-blue-100/60 px-2.5 py-1 text-[11px] font-bold text-blue-700">{tahrirHujjati ? hujjatRaqami(tahrirHujjati) : qoralamaHujjati ? `${hujjatRaqami(qoralamaHujjati)} · ${t("inventarizatsiya.draftEdit.badge")}` : t(tekshiruvOchiq ? "inventarizatsiya.createModal.reviewBadge" : "inventarizatsiya.createModal.newBadge")}</span>
                  </div>
                  {(warehouseId || hujjatSanasi) && (
                    <p className="mt-1 truncate text-xs font-medium text-slate-500">
                      {[omborMap.get(warehouseId), kunMatni(hujjatSanasi)].filter(Boolean).join("  ·  ")}
                    </p>
                  )}
                </div>
                {!tahrirHujjati && <ol className="hidden shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white/90 px-4 py-3 lg:flex" aria-label={t("inventarizatsiya.createModal.steps.aria")}>
                  {(["fill", "review"] as const).map((qadam, indeks) => {
                    const faol = indeks === 0 ? !tekshiruvOchiq : tekshiruvOchiq;
                    const tugagan = indeks === 0 && tekshiruvOchiq;
                    return (
                      <li key={qadam} className="flex items-center gap-2.5" aria-current={faol ? "step" : undefined}>
                        {indeks > 0 && <span className={`h-px w-6 ${tekshiruvOchiq ? "bg-blue-300" : "bg-slate-200"}`} aria-hidden />}
                        <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${tugagan ? "bg-emerald-100 text-emerald-700" : faol ? "bg-blue-600 text-white shadow-sm" : "bg-slate-100 text-slate-500"}`}>
                          {tugagan ? <Check size={14} strokeWidth={3} /> : indeks + 1}
                        </span>
                        <span className={`text-xs font-semibold ${faol ? "text-blue-700" : "text-slate-500"}`}>{t(`inventarizatsiya.createModal.steps.${qadam}`)}</span>
                      </li>
                    );
                  })}
                </ol>}
                <button type="button" data-modal-yopish onClick={formaniYopish} aria-label={t("inventarizatsiya.createModal.closeAria")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><X size={20} /></button>
              </div>
            </header>

            {(fx.tepadagi || formaXatosi || (!fx.bor && store.xatolik)) && (
              <div id="inventory-form-error" role="alert" aria-atomic="true" className={`mx-4 mt-4 flex shrink-0 items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm sm:mx-6 ${sanalmaganXato ? "border-amber-200 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-700"}`}>
                <AlertTriangle size={19} className="mt-0.5 shrink-0" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-6">{fx.tepadagi && !formaXatosi ? fx.tepadagi : formaXatosi ? t(formaXatosi.key, formaXatosi.params) : tahrirHujjati && store.inventarizatsiyaTahrirXatosi?.code === "errors.inventory.movements_after_stock_take" ? t("inventarizatsiya.editModal.movementsError") : store.xatolik}</p>
                  {tahrirHujjati && store.inventarizatsiyaTahrirXatosi?.movements && store.inventarizatsiyaTahrirXatosi.movements.length > 0 && (
                    <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-xs font-medium">
                      {store.inventarizatsiyaTahrirXatosi.movements.map((movement, index) => <li key={index} className="break-words">{harakatMatni(movement, apiTiliniOlish() === "ru" ? "ru" : "uz") || `${movement.type} · ${sana(movement.date)} · ${movement.quantity}`}</li>)}
                    </ul>
                  )}
                  {tahrirHujjati && <KeyingiSanoqHavolasi />}
                  {sanalmaganXato && <p className="mt-1 line-clamp-2 text-xs font-medium leading-5">{sanoqXulosasi.uncounted.slice(0, 3).join(", ")}{sanoqXulosasi.uncounted.length > 3 ? "…" : ""}</p>}
                </div>
                <button type="button" aria-label={t("inventarizatsiya.createModal.closeAria")} onClick={() => { setFormaXatosi(null); fx.ornat({}); store.xatolikniTozalash(); }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"><X size={16} /></button>
              </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent">
              {!tekshiruvOchiq ? <>
              <div className="grid shrink-0 gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
                <aside className="min-w-0">
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div role="heading" aria-level={3} className="mb-4 flex items-center gap-2.5 text-sm font-bold text-slate-800">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600"><ClipboardList size={15} /></span>
                      {t("inventarizatsiya.createModal.aboutTitle")}
                    </div>
                    <div className="grid gap-3.5">
                      <XatoliMaydon xato={fx.xato("warehouseId")}>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">{t("inventarizatsiya.createModal.warehouseLabel")}</span>
                        <AppSelect
                          value={warehouseId}
                          disabled={Boolean(tahrirHujjati || qoralamaHujjati)}
                          onChange={(event) => void omborTanlash(event.target.value)}
                          className="h-11 rounded-xl text-sm font-medium text-slate-800 [&>button]:px-3.5"
                        >
                          <option value="">{t("inventarizatsiya.createModal.selectWarehouse")}</option>
                          {store.omborlar.map((ombor) => (
                            <option key={ombor.id} value={ombor.id}>{ombor.name}</option>
                          ))}
                        </AppSelect>
                      </label>
                      </XatoliMaydon>
                      <XatoliMaydon xato={fx.xato("date")}>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">{t("inventarizatsiya.createModal.dateLabel")}</span>
                        <HujjatSanasiMaydoni
                          value={hujjatSanasi}
                          disabled={Boolean(tahrirHujjati)}
                          onChange={(kun) => { fx.tozala("date"); setHujjatSanasi(kun); }}
                          aria-label={t("inventarizatsiya.createModal.dateLabel")}
                          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                      </label>
                      </XatoliMaydon>
                      {tahrirHujjati && <p className="flex items-start gap-1.5 text-xs leading-5 text-blue-700"><Lock size={13} className="mt-1 shrink-0" />{t("inventarizatsiya.editModal.lockedFields")}</p>}
                      {qoralamaHujjati && <p data-qoralama-izoh className="flex items-start gap-1.5 text-xs leading-5 text-blue-700"><Lock size={13} className="mt-1 shrink-0" />{t("inventarizatsiya.draftEdit.warehouseLocked")}</p>}
                      <div className="block">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">{t("inventarizatsiya.createModal.responsibleLabel")}</span>
                        <div className="flex h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600"><UserRound size={14} /></span>
                          <span className="min-w-0 flex-1 truncate">
                            {tahrirHujjati ? (tahrirHujjati.responsible?.fullName ?? tahrirHujjati.responsible?.username ?? xodimMap.get(responsibleId)?.fullName ?? t("inventarizatsiya.createModal.unknownEmployee")) : qoralamaHujjati ? (qoralamaHujjati.responsible?.fullName ?? qoralamaHujjati.responsible?.username ?? xodimMap.get(responsibleId)?.fullName ?? joriyProfil?.fullName ?? t("inventarizatsiya.createModal.unknownEmployee")) : (joriyProfil?.fullName ?? joriyProfil?.username ?? t("inventarizatsiya.createModal.unknownEmployee"))}
                          </span>
                          <Lock size={14} className="shrink-0 text-slate-400" />
                        </div>
                      </div>
                      {tahrirHujjati ? (
                        boshlangichQoldiqmi(tahrirHujjati) && <div data-boshlangich-qulf className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold leading-5 text-emerald-800"><Lock size={13} className="mt-0.5 shrink-0" />{t("opening.lockedHint", { ns: "ombor_hujjat" })}</div>
                      ) : (
                        <label data-boshlangich-qoldiq className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition ${boshlangich ? "border-emerald-300 bg-emerald-50/70" : "border-slate-200 hover:border-slate-300"}`}>
                          <input type="checkbox" checked={boshlangich} onChange={(event) => { setBoshlangich(event.target.checked); store.xatolikniTozalash(); }} className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600" />
                          <span className="min-w-0">
                            <span className={`block text-sm font-bold ${boshlangich ? "text-emerald-800" : "text-slate-800"}`}>{t("opening.checkbox", { ns: "ombor_hujjat" })}</span>
                            <span className="mt-0.5 block text-xs leading-5 text-slate-500">{t("opening.checkboxHint", { ns: "ombor_hujjat" })}</span>
                          </span>
                        </label>
                      )}
                      <label className="block">
                        <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><MessageSquareText size={13} className="text-slate-400" />{t("inventarizatsiya.createModal.noteTitle")}</span>
                        <XatoliMaydon xato={fx.xato("note")}>
                        <textarea
                          value={note}
                          onChange={(event) => { fx.tozala("note"); setNote(event.target.value); }}
                          rows={3}
                          className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                          placeholder={t("inventarizatsiya.createModal.notePlaceholder")}
                        />
                        </XatoliMaydon>
                        <p className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-5 text-slate-500">
                          <Info size={12} className="mt-px shrink-0" />
                          {t(tahrirHujjati ? "inventarizatsiya.editModal.noteHelper" : "inventarizatsiya.createModal.noteHelper")}
                        </p>
                      </label>
                    </div>
                  </section>

                  {warehouseId && !qoldiqYuklanmoqda && (
                    <section className="mt-4 overflow-hidden rounded-2xl border border-blue-200 bg-blue-50 p-4">
                      <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-blue-200/20 blur-2xl" />
                      <div className="relative grid grid-cols-2 gap-x-4 gap-y-3">
                        {[
                          ["totalRows", inventarizatsiyaQatorlari.length, "text-slate-900"],
                          ["counted", sanoqXulosasi.counted, "text-emerald-700"],
                          ["surplus", `+${sanoqXulosasi.surplus}`, "text-blue-700"],
                          ["shortage", sanoqXulosasi.shortage ? `-${sanoqXulosasi.shortage}` : "0", "text-red-600"],
                        ].map(([key, value, rang]) => (
                          <div key={key}>
                            <p className="text-xs font-semibold text-slate-500">{t(`inventarizatsiya.createModal.${key}`)}</p>
                            <p className={`mt-0.5 text-xl font-black tabular-nums ${rang}`}>{value}</p>
                          </div>
                        ))}
                      </div>
                      <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={inventarizatsiyaQatorlari.length}
                        aria-valuenow={sanoqXulosasi.counted}
                        className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-blue-100"
                      >
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all duration-300"
                          style={{ width: `${inventarizatsiyaQatorlari.length ? Math.round((sanoqXulosasi.counted / inventarizatsiyaQatorlari.length) * 100) : 0}%` }}
                        />
                      </div>
                    </section>
                  )}
                </aside>

                <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-5">
                    <div className="min-w-0">
                      <div role="heading" aria-level={3} className="flex items-center gap-2.5 text-sm font-bold text-slate-800">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600"><Package size={15} /></span>
                        {t("inventarizatsiya.createModal.itemsTitle")}
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-500">{t("inventarizatsiya.createModal.itemsSubtitle")}</p>
                    </div>
                    {warehouseId && !qoldiqYuklanmoqda && (
                      <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700">{t("inventarizatsiya.createModal.itemsCount", { count: inventarizatsiyaQatorlari.length })}</span>
                    )}
                  </div>

                  {warehouseId && !qoldiqYuklanmoqda && (
                    <div className="shrink-0 space-y-2.5 px-5 pb-3">
                      <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                          <label htmlFor="inventory-barcode" className="flex items-center gap-2 text-xs font-bold text-blue-700"><ScanLine size={15} />{t("inventarizatsiya.createModal.scanTitle")}</label>
                          <p className="text-[11px] font-medium leading-4 text-slate-500">{t("inventarizatsiya.createModal.scanHint")}</p>
                        </div>
                        <div className="mt-2.5 flex gap-2.5"><input id="inventory-barcode" ref={barcodeInputRef} autoComplete="off" value={barcodeInput} onChange={(event) => setBarcodeInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (!event.nativeEvent.isComposing) barcodeSanash(); } }} placeholder={t("inventarizatsiya.createModal.scanPlaceholder")} className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-semibold text-slate-800 outline-none transition placeholder:font-medium placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" /><button type="button" onClick={barcodeSanash} disabled={!barcodeInput.trim()} className="h-11 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none">{t("inventarizatsiya.createModal.scanButton")}</button></div>
                        {scanFeedback && <p role="status" className="mt-2 text-xs font-bold text-[#1B2E6E]">{scanFeedback}</p>}
                      </div>
                      <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-bold leading-4 text-amber-800 ring-1 ring-amber-200/70">
                        <AlertTriangle size={13} className="mt-px shrink-0" />
                        {t("inventarizatsiya.createModal.addOnlyNote")}
                      </p>
                      {!tahrirHujjati && !qoralamaHujjati && inventarizatsiyaImportiMumkin(joriyProfil) && (
                        <div data-excel-yaratish className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-3">
                          <p className="min-w-0 flex-1 text-xs font-semibold leading-5 text-emerald-900">
                            <FileSpreadsheet size={14} className="mr-1.5 inline -mt-0.5 text-emerald-600" />
                            {t(inventarizatsiyaQatorlari.length ? "stockTakeImport.createHintWithRows" : "stockTakeImport.createHint", { ns: "ombor_hujjat" })}
                          </p>
                          {inventarizatsiyaQatorlari.length === 0 && (
                            <button type="button" data-excel-yaratish-tugma onClick={() => void boshQoralamaYaratish(true)} disabled={store.amalBajarilmoqda} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50">
                              {store.amalBajarilmoqda ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}
                              {t("stockTakeImport.openButton", { ns: "ombor_hujjat" })}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {qoldiqYuklanmoqda ? (
                    <div className="m-5 mt-2 flex min-h-48 flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-sm font-bold text-slate-400">
                      <LoaderCircle size={24} className="animate-spin text-[#1B2E6E]" />
                      {t("inventarizatsiya.createModal.stockLoading")}
                    </div>
                  ) : !warehouseId ? (
                    <div className="m-5 mt-2 flex min-h-48 flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-blue-200 bg-gradient-to-b from-blue-50/60 to-slate-50/80 px-6 text-center text-sm font-semibold text-slate-600">
                      <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-100 bg-white text-blue-600 shadow-sm"><Warehouse size={24} /></span>
                      {t("inventarizatsiya.createModal.selectWarehouseHint")}
                    </div>
                  ) : (
                    <>
                      {tanlanmaganTanlovlar.length > 0 && (
                        <div className="shrink-0 px-5 pb-4">
                          <div ref={mahsulotSearchRef} className="relative">
                            <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#1B2E6E]/60" />
                            <input
                              ref={mahsulotInputRef}
                              value={mahsulotQidiruv}
                              onChange={(event) => {
                                setMahsulotQidiruv(event.target.value);
                                setMahsulotFaolIndeks(event.target.value.trim() ? 0 : -1);
                                setMahsulotDropdownOchiq(true);
                              }}
                              // Bo'sh maydonni bosganda ro'yxat ochilmaydi; avval yozilgan qidiruv matni bo'lsa, natijalari qayta chiqadi.
                              onFocus={() => { if (qidiruvYozilgan) setMahsulotDropdownOchiq(true); }}
                              onKeyDown={mahsulotKlavishi}
                              autoComplete="off"
                              role="combobox"
                              aria-expanded={mahsulotRoyxatiKorinadi}
                              aria-controls="inventory-product-list"
                              aria-autocomplete="list"
                              aria-activedescendant={mahsulotRoyxatiKorinadi && mahsulotFaolIndeks >= 0 ? `inventory-product-option-${mahsulotFaolIndeks}` : undefined}
                              aria-label={t("inventarizatsiya.createModal.table.product")}
                              placeholder={t("inventarizatsiya.createModal.selectProduct")}
                              className="h-12 w-full rounded-2xl border border-slate-300 bg-white pl-11 pr-4 text-[15px] font-semibold text-slate-800 shadow-[0_8px_20px_-14px_rgba(15,23,42,.4)] outline-none transition placeholder:font-medium placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                          {mahsulotRoyxatiKorinadi &&
                            createPortal(
                              <div
                                ref={mahsulotMenyuRef}
                                id="inventory-product-list"
                                role="listbox"
                                className="fixed z-100000 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_22px_54px_-12px_rgba(15,23,42,.32)]"
                                style={{ top: mahsulotMenyuJoylashuvi.top, bottom: mahsulotMenyuJoylashuvi.bottom, maxHeight: mahsulotMenyuJoylashuvi.maxHeight, left: mahsulotMenyuJoylashuvi.left, width: Math.max(mahsulotMenyuJoylashuvi.width, 256) }}
                              >
                                {mahsulotQidiruviMoslari.map((qoldiq, optionIndex) => (
                                  <button
                                    key={qoldiq.modificationId}
                                    id={`inventory-product-option-${optionIndex}`}
                                    role="option"
                                    aria-selected={optionIndex === mahsulotFaolIndeks}
                                    type="button"
                                    tabIndex={-1}
                                    // Sichqoncha bilan tanlaganda qidiruv maydoni fokusini yo'qotmasin (keyingi mahsulotni darrov yozish uchun).
                                    onMouseDown={(event) => event.preventDefault()}
                                    onPointerMove={(event) => {
                                      // Faqat sichqoncha: iPad/planshetda bosish paytida mazmun o'zgarsa Safari "click"ni yubormaydi.
                                      if (event.pointerType !== "mouse") return;
                                      if (optionIndex !== mahsulotFaolIndeks) setMahsulotFaolIndeks(optionIndex);
                                    }}
                                    onClick={() => mahsulotQoshish(qoldiq.modificationId)}
                                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-bold text-slate-700 hover:bg-slate-50 ${optionIndex === mahsulotFaolIndeks ? "bg-slate-100" : ""}`}
                                  >
                                    <span className="truncate">{modificationNomi(qoldiq.modification)}</span>
                                    {qoldiq.modification?.barcode && (
                                      <span className="shrink-0 text-xs font-semibold text-slate-400">{qoldiq.modification.barcode}</span>
                                    )}
                                  </button>
                                ))}
                                {mahsulotQidiruviMoslari.length === 0 && (
                                  <p role="status" className="px-3 py-2.5 text-xs font-semibold text-slate-400">{t("inventarizatsiya.createModal.searchEmpty")}</p>
                                )}
                              </div>,
                              document.body
                            )}
                          <p className="mt-2 px-1 text-xs font-medium leading-5 text-slate-500">{t("inventarizatsiya.createModal.addNextProductHint")}</p>
                        </div>
                      )}
                      <UmumiyBirlikPaneli
                        className="mx-5 mb-3 shrink-0"
                        variantlar={umumiySanashVariantlari}
                        tanlangan={umumiySanash}
                        onTanlash={umumiySanashniTanlash}
                        xabar={umumiySanashXabari}
                        sarlavha={t("inventarizatsiya.createModal.box.umumiyLabel")}
                        izoh={t("inventarizatsiya.createModal.box.umumiyHint")}
                      />
                      {fx.xato("items") && <div className="mx-5 mb-3 shrink-0"><MaydonXatosi matn={fx.xato("items")} /></div>}
                      {/* Jadval sarlavhasi 40px, oddiy qator 80px: 5 qatorgacha to'liq ko'rinadi. Korobka paneli qatorni balandlatadi, shuning uchun
                          scroll qatorlar soniga emas, balandlikka bog'liq: sig'masa doim yuqoriga-pastga aylantirish mumkin (sarlavha yopishqoq). */}
                      <div ref={jadvalRef} data-inventory-jadval className="mx-5 mb-5 box-content max-h-[720px] min-h-40 shrink-0 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white sm:max-h-[440px] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300">
                        {inventarizatsiyaQatorlari.length > 0 ? (
                          <>
                            <div className="sticky top-0 z-10 hidden h-10 grid-cols-[32px_minmax(0,1fr)_88px_136px_104px_36px] items-center gap-x-3 border-b border-blue-100 bg-blue-50/95 px-4 text-[11px] font-semibold text-slate-600 backdrop-blur sm:grid">
                              <span>{t("inventarizatsiya.createModal.table.number")}</span>
                              <span>{t("inventarizatsiya.createModal.table.product")}</span>
                              <span className="text-right">{t("inventarizatsiya.createModal.table.systemShort")}</span>
                              <span>{t("inventarizatsiya.createModal.table.actualQuantity")}</span>
                              <span>{t("inventarizatsiya.createModal.table.difference")}</span>
                              <span />
                            </div>
                            <div className="divide-y divide-slate-100">
                              {inventarizatsiyaQatorlari.map((qoldiq, index) => {
                                const tizim = tizimQoldigi(qoldiq);
                                const haqiqiyRaw = actuals[qoldiq.modificationId] ?? "";
                                const haqiqiy = Number(haqiqiyRaw);
                                const sanaldi = haqiqiyRaw.trim() !== "" && Number.isFinite(haqiqiy) && haqiqiy >= 0;
                                const miqdorXato = (sanalmaganXato && !haqiqiyRaw.trim()) || (formaXatosi?.key === "inventarizatsiya.createModal.errors.invalidQuantity" && !sanaldi);
                                const farq = sanaldi ? haqiqiy - tizim : null;
                                // So'rovdagi qator raqami: tahrirda tanlangan id'lar tartibi, yaratishda jadval tartibi.
                                const serverIndeks = tahrirHujjati ? tanlanganModifikatsiyaIds.indexOf(qoldiq.modificationId) : index;
                                const serverXatosi = fx.xato(`items.${serverIndeks}.actualQuantity`) ?? fx.xato(`items.${serverIndeks}.modificationId`)
                                  ?? fx.xato(`items.${serverIndeks}.closedQuantity`) ?? fx.xato(`items.${serverIndeks}.openQuantity`) ?? fx.xato(`items.${serverIndeks}.closedUnitId`);
                                const korobkaBirliklariRoyxati = qatorKorobkaBirliklari(qoldiq);
                                const korobkaHolati = faolKorobka(qoldiq);
                                const asosiyBirlik = qatorAsosiyBirligi(qoldiq);
                                const farqChipi = (
                                  <span
                                    title={farq != null && farq < 0 ? t("inventarizatsiya.createModal.notDeducted") : undefined}
                                    className={`inline-flex min-w-11 items-center justify-center rounded-full px-2.5 py-1 text-xs font-black tabular-nums ring-1 ${farq == null || farq === 0 ? "bg-slate-50 text-slate-400 ring-slate-200" : farq > 0 ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-amber-200"}`}
                                  >
                                    {farq == null ? "—" : farq > 0 ? `+${farq}` : farq}
                                  </span>
                                );
                                return (
                                  <div key={`${qoldiq.modificationId}-${index}`} className="grid min-h-36 grid-cols-[24px_minmax(0,1fr)_36px] items-center gap-x-3 gap-y-2.5 px-4 py-3 transition hover:bg-slate-50/80 sm:min-h-20 sm:grid-cols-[32px_minmax(0,1fr)_88px_136px_104px_36px] sm:gap-y-0">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[11px] font-black tabular-nums text-slate-500">{index + 1}</span>
                                    <div className="min-w-0">
                                      <p className="line-clamp-2 text-[15px] font-bold leading-snug text-slate-900" title={modificationNomi(qoldiq.modification)}>{modificationNomi(qoldiq.modification)}</p>
                                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tracking-wide text-slate-400">
                                        <span className="truncate">{qoldiq.modification?.barcode ?? "—"}</span>
                                        {korobkaBirliklariRoyxati.length > 0 && (
                                          <KorobkaTugmasi
                                            faol={Boolean(korobkaHolati)}
                                            onYoqish={() => {
                                              const birlik = korobkaBirliklariRoyxati[0];
                                              fx.tozala(`items.${serverIndeks}`);
                                              korobkaOzgardi(qoldiq.modificationId, korobkagaAjratish(actuals[qoldiq.modificationId], birlik), birlik.koeff, qatorButunmi(qoldiq));
                                            }}
                                            onOchirish={() => korobkaniOchirish(qoldiq.modificationId)}
                                          />
                                        )}
                                        <span className="flex items-center gap-1.5 sm:hidden">
                                          <span className="text-slate-300">·</span>
                                          {t("inventarizatsiya.createModal.table.systemShort")}: <b className="text-slate-600">{<StockQuantity value={tizim} />}</b>
                                          {farqChipi}
                                        </span>
                                      </p>
                                    </div>
                                    <span className="hidden text-right text-[15px] font-bold tabular-nums text-slate-600 sm:block">{<StockQuantity value={tizim} />}</span>
                                    <XatoliMaydon xato={serverXatosi} className="col-[2/4] row-start-2 sm:col-auto sm:row-auto">
                                    {korobkaHolati ? (
                                      <div
                                        data-korobka-miqdor
                                        title={t("inventarizatsiya.createModal.box.totalTitle")}
                                        className={`flex h-11 w-full items-center justify-between gap-1 rounded-xl border px-3.5 text-[15px] font-black tabular-nums ${miqdorXato ? "border-amber-400 bg-amber-50 text-amber-700" : "border-blue-200 bg-blue-100/60 text-blue-800"}`}
                                      >
                                        <span>{sanaldi ? haqiqiy : "—"}</span>
                                        <span className="truncate text-[11px] font-bold text-blue-500">{asosiyBirlik}</span>
                                      </div>
                                    ) : (
                                    <input
                                      type="number"
                                      min="0"
                                      step="any"
                                      data-inventory-qty
                                      value={haqiqiyRaw}
                                      placeholder={t("inventarizatsiya.createModal.quantityPlaceholder")}
                                      onChange={(event) => {
                                        setFormaXatosi(null);
                                        fx.tozala(`items.${serverIndeks}`);
                                        setActuals((oldingi) => ({ ...oldingi, [qoldiq.modificationId]: event.target.value }));
                                        // Oddiy miqdor yozildi: (birliklar yuklanmaganda turgan) eski korobka sanog'i so'rovga ketmasin.
                                        if (korobkalar[qoldiq.modificationId]) korobkaniOchirish(qoldiq.modificationId);
                                      }}
                                      onKeyDown={miqdorKlaviaturasi}
                                      className={`col-[2/4] row-start-2 h-11 w-full rounded-xl border px-3.5 text-[15px] font-bold tabular-nums text-slate-900 outline-none transition placeholder:font-medium placeholder:text-slate-300 focus:ring-4 sm:col-auto sm:row-auto ${miqdorXato ? "border-amber-400 bg-amber-50 ring-2 ring-amber-100 focus:border-amber-500 focus:ring-amber-100" : "border-blue-200 bg-blue-50/40 hover:border-slate-300 focus:border-blue-500 focus:ring-blue-100"}`}
                                      aria-invalid={miqdorXato || undefined}
                                      aria-describedby={miqdorXato ? "inventory-form-error" : undefined}
                                      aria-label={t("inventarizatsiya.createModal.actualQuantityAria", { name: modificationNomi(qoldiq.modification) })}
                                    />
                                    )}
                                    </XatoliMaydon>
                                    <div className="hidden sm:block">{farqChipi}</div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFormaXatosi(null);
                                        fx.tozala("items");
                                        setTanlanganModifikatsiyaIds((oldingi) => oldingi.filter((id) => id !== qoldiq.modificationId));
                                        // Qayta qo'shilsa "Sanash birligi" unga yana qo'llanadi.
                                        umumiyQollangan.current.delete(qoldiq.modificationId);
                                        korobkaniOchirish(qoldiq.modificationId);
                                        setActuals((oldingi) => {
                                          const keyingi = { ...oldingi };
                                          delete keyingi[qoldiq.modificationId];
                                          return keyingi;
                                        });
                                      }}
                                      className="col-start-3 row-start-1 flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:bg-red-50 hover:text-red-500 sm:col-auto sm:row-auto"
                                      aria-label={t("inventarizatsiya.createModal.removeRowAria")}
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                    {korobkaHolati && (
                                      <div className="col-span-full sm:col-[2/-1] sm:mt-2.5">
                                        <KorobkaMaydoni
                                          mahsulotNomi={modificationNomi(qoldiq.modification)}
                                          birliklar={korobkaBirliklariRoyxati}
                                          asosiyNomi={asosiyBirlik}
                                          butun={qatorButunmi(qoldiq)}
                                          sanoq={korobkaHolati.korobka}
                                          xato={miqdorXato || Boolean(serverXatosi)}
                                          onChange={(sanoq) => {
                                            fx.tozala(`items.${serverIndeks}`);
                                            const birlik = korobkaBirliklariRoyxati.find((item) => item.unitId === sanoq.unitId) ?? korobkaHolati.birlik;
                                            korobkaOzgardi(qoldiq.modificationId, sanoq, birlik.koeff, qatorButunmi(qoldiq));
                                          }}
                                          onKeyDown={miqdorKlaviaturasi}
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <div className="flex min-h-40 flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-300 ring-1 ring-slate-100"><Package size={22} /></span>
                            <p className="text-sm font-semibold text-slate-400">{t("inventarizatsiya.createModal.itemsSubtitle")}</p>
                          </div>
                        )}
                      </div>

                    </>
                  )}
                </section>
              </div>
              </> : <div className="mx-auto w-full max-w-3xl space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="text-lg font-black text-slate-900">{t("inventarizatsiya.createModal.reviewTitle")}</h3>
                  <div aria-hidden className="mt-2 h-px w-16 bg-gradient-to-r from-blue-500 to-transparent" />
                  <p className="mt-2 text-xs font-semibold text-slate-500">{omborMap.get(warehouseId)} · {t("inventarizatsiya.typePartial")}</p>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      ["totalRows", inventarizatsiyaQatorlari.length, "text-slate-900", "bg-slate-400"],
                      ["counted", sanoqXulosasi.counted, "text-emerald-700", "bg-emerald-500"],
                      ["uncounted", sanoqXulosasi.uncounted.length + sanoqXulosasi.invalid.length, "text-amber-700", "bg-amber-500"],
                      ["surplus", `+${sanoqXulosasi.surplus}`, "text-emerald-700", "bg-emerald-500"],
                      ["shortage", sanoqXulosasi.shortage ? `-${sanoqXulosasi.shortage}` : "0", "text-red-600", "bg-red-500"],
                    ].map(([key, value, color, nuqta]) => (
                      <div key={key} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
                        <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${nuqta}`} />{t(`inventarizatsiya.createModal.${key}`)}</p>
                        <p className={`mt-1.5 text-2xl font-black tabular-nums ${color}`}>{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                {sanoqXulosasi.uncounted.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-black">{t("inventarizatsiya.createModal.uncountedWarning", { count: sanoqXulosasi.uncounted.length })}</p><p className="mt-2 leading-6">{sanoqXulosasi.uncounted.join(", ")}</p><p className="mt-2 text-xs">{t("inventarizatsiya.createModal.uncountedBackendHint")}</p></div>}
                {sanoqXulosasi.invalid.length > 0 && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{t("inventarizatsiya.createModal.errors.invalidQuantity", { name: sanoqXulosasi.invalid[0] })}</div>}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div role="heading" aria-level={3} className="text-sm font-bold text-slate-800">{t("inventarizatsiya.createModal.varianceTitle")}</div>
                  {sanoqXulosasi.variances.length === 0 ? <p className="mt-3 text-sm font-medium text-slate-500">{t("inventarizatsiya.createModal.noVariance")}</p> : <div className="mt-3 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100">{sanoqXulosasi.variances.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm"><span className="min-w-0 truncate font-semibold text-slate-700">{item.name} <span className="font-normal text-slate-400">({item.system} → {item.actual})</span></span><span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-black tabular-nums ${item.difference > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>{item.difference > 0 ? "+" : ""}{item.difference}</span></div>)}</div>}
                  {sanoqXulosasi.variances.length > 0 && <><label htmlFor="inventory-variance-reason" className="mt-4 block text-xs font-semibold text-slate-600">{t("inventarizatsiya.createModal.varianceReason")}</label><XatoliMaydon xato={fx.xato("note")}><textarea id="inventory-variance-reason" value={note} onChange={(event) => { fx.tozala("note"); setNote(event.target.value); }} rows={2} placeholder={t("inventarizatsiya.createModal.varianceReasonPlaceholder")} className="mt-1.5 w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" /></XatoliMaydon><p className="mt-1.5 text-xs font-medium leading-5 text-slate-500">{t("inventarizatsiya.createModal.variancePolicyHint")}</p></>}
                </div>
              </div>}
            </div>

            <footer className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-slate-200/70 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
              <button
                type="button"
                data-modal-yopish
                onClick={formaniYopish}
                disabled={store.amalBajarilmoqda}
                className="h-12 rounded-2xl px-5 text-sm font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 sm:mr-auto"
              >
                {t("inventarizatsiya.createModal.cancel")}
              </button>
              {tahrirHujjati ? (
                <button type="button" onClick={() => void tahrirniSaqlash()} disabled={store.amalBajarilmoqda || tahrirSaqlanmoqda || qoldiqYuklanmoqda} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none">
                  {(store.amalBajarilmoqda || tahrirSaqlanmoqda) && <LoaderCircle size={17} className="animate-spin" />}
                  {t("inventarizatsiya.editModal.save")}
                </button>
              ) : tekshiruvOchiq ? <>
              <button type="button" onClick={() => { setReviewAction(null); setFormaXatosi(null); }} disabled={store.amalBajarilmoqda} className="h-12 rounded-2xl border border-blue-200 bg-blue-50 px-5 text-sm font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400">{t("inventarizatsiya.createModal.backToCount")}</button>
              <button type="button" onClick={() => void yaratish()} disabled={store.amalBajarilmoqda || sanoqXulosasi.uncounted.length > 0 || sanoqXulosasi.invalid.length > 0} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none">{store.amalBajarilmoqda && <LoaderCircle size={17} className="animate-spin" />}{t(qoralamaHujjati ? "inventarizatsiya.draftEdit.saveFinal" : "inventarizatsiya.createModal.saveFinal")}</button>
              </> : <>
              <button
                type="button"
                onClick={() => koribChiqish("save")}
                disabled={store.amalBajarilmoqda || qoldiqYuklanmoqda || !warehouseId}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 text-sm font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
              >
                {store.amalBajarilmoqda && <LoaderCircle size={17} className="animate-spin" />}
                {t(qoralamaHujjati ? "inventarizatsiya.draftEdit.save" : "inventarizatsiya.createModal.save")}
              </button>
              <button
                type="button"
                onClick={() => koribChiqish("confirm")}
                disabled={store.amalBajarilmoqda || qoldiqYuklanmoqda || !warehouseId}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
              >
                {store.amalBajarilmoqda && <LoaderCircle size={17} className="animate-spin" />}
                {t("inventarizatsiya.createModal.saveAndConfirm")}
              </button>
              </>}
            </footer>
          </div>
        </AppModal>
      )}

      {modal && reviewAction === "confirm" && (
        <TasdiqlashOynasi
          ohang="kok"
          ikonka={<ClipboardList size={26} />}
          sarlavha={t("inventarizatsiya.createModal.confirmation.title")}
          nom={[omborMap.get(warehouseId), kunMatni(hujjatSanasi)].filter(Boolean).join(" · ")}
          tavsif={t(qoralamaHujjati ? "inventarizatsiya.draftEdit.confirmDescription" : "inventarizatsiya.createModal.confirmation.description")}
          ortgaMatni={t("inventarizatsiya.createModal.confirmation.no")}
          tasdiqMatni={t("inventarizatsiya.createModal.confirmation.yes")}
          jarayonMatni={t("inventarizatsiya.createModal.confirmation.pending")}
          onTasdiq={yaratish}
          onYopish={() => setReviewAction(null)}
        />
      )}

      {tanlanganId && (
        <InventoryHujjatModal
          key={tanlanganId}
          tur="inventarizatsiya"
          id={tanlanganId}
          onTasdiqlanganTahrir={tahrirlashniOchish}
          onQoralamaTahrir={qoralamaniOchish}
          importniOchish={importUchunId === tanlanganId}
          onClose={() => { setTanlanganId(null); setImportUchunId(null); }}
        />
      )}
    </div>
  );
}
