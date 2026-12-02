import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import OutletPendingBadge from "@/Components/common/OutletPendingBadge";
import { useInventorySettingsStore } from "@/store/inventorySettingsStore";
import { oziValyutadaMatn, pulMatni, useValyutaStore } from "@/lib/valyuta";
import { yaxlitHalfUp } from "@/lib/yaxlitlash";
import { TANNARX_KASRI } from "@/Pages/Ombor/kirimValyuta";
import i18n from "i18next";
import SummaMaydoni from "@/Components/common/SummaMaydoni";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  Banknote,
  LoaderCircle,
  Minus,
  Paperclip,
  Pencil,
  Plus,
  Save,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
  WalletCards,
  Warehouse,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import AppModal from "@/Components/common/AppModal";
import TasdiqlashOynasi from "@/Components/common/TasdiqlashOynasi";
import AppSelect from "@/Components/ui/AppSelect";
import SotuvTafsilotlariModal from "@/Pages/Savdo/SotuvTafsilotlariModal";
import {
  mijozlarRoyxatiniOlish,
  omborlarRoyxatiniOlish,
  oxirgiKirimNarxlariniOlish,
  xodimlarRoyxatiniOlish,
} from "@/api/savdoApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { savatchaChegirma, savatchaNarxTuri, savatchaSotuvNarxi, savatchaUstama, usePosStore, type CartItem } from "@/store/posStore";
import { sotuvBirliklari } from "@/lib/kopBirlik";
import { yaratishValyutasi } from "@/lib/mijozValyutasi";
import { tolovIkonkaUslubi, tolovRangi } from "@/lib/tolovTuriRanglari";
import { mijozMosmi, telefonKorinishi } from "@/lib/mijozQidiruvi";
import { qidiruvKorinishi } from "@/lib/kategoriyaQidiruvi";
import SotuvNarxiMaydoni from "./SotuvNarxiMaydoni";
import SavatchaMiqdoriMaydoni from "./SavatchaMiqdoriMaydoni";
import { doimiySotuvniModalgaTayyorlash } from "./doimiySotuv";
import SavatchaMahsulotTahriri from "./SavatchaMahsulotTahriri";
import { MahsulotQoshishFormasi } from "./SavatchaJadvali";
import { foydalanuvchiAdminmi, sahifagaRuxsatBormi } from "@/lib/roles";
import { aralashTolovniTaqsimlash, dollarNarxi, dollarniSomga, narxTuriKodi, posQaytimi, posTolovYaroqli, rejimSotuvQatori } from "./aralashTolov";
import { useSavdoStore } from "@/store/savdoStore";
import { useKassaNarxTurlari } from "@/store/savdoSozlamalariStore";
import type { MijozTanlovi, OmborTanlovi, OxirgiKirimNarxi, Sotuv, SotuvTolovi, TolovTuri, XodimTanlovi } from "@/types/savdo";
import XaridorModal from "@/Pages/XaridorUchot/XaridorModal";
import { kompaniyaniUiGa } from "@/Pages/XaridorUchot/backendAdapters";
import type { Xaridor, XaridorKompaniyasi } from "@/Pages/XaridorUchot/types";
import { mijozKompaniyalariApi, mijozlarApi } from "@/api/partnersApi";
import { enterTolovniTasdiqlaydimi, POS_SAVATCHAGA_OTISH, posQidiruvigaFokus, posQidiruvigaFokusKeyin } from "@/lib/skanerFokusi";
import ObyektTanlovi from "@/Pages/Savdo/ObyektTanlovi";
import SavdoSelect from "@/Pages/Savdo/SavdoSelect";
import { useMijozObyektlari } from "@/hooks/useMijozObyektlari";
import { obyektFaolmi, obyektMaydoni, yagonaFaolObyekt } from "@/lib/sotuvObyekti";
import { mijozQarzlariniOlish } from "@/api/mijozQarzlariApi";
import type { MijozQarzlari } from "@/types/qarzTaqsimoti";

type CustomerType = "donalik" | "doimiy";

type PaymentType = {
  label: string;
  apiTuri: TolovTuri;
  kalit: "payme" | "click" | "cash" | "bank" | "card";
};

// To'lov oynasidagi tezkor raqamlar: 1 Naqd, 2 Karta, 3 Bank, 4 Click, 5 Payme.
const TOLOV_TEZKOR_TARTIBI = ["cash", "card", "bank", "click", "payme"] as const;

const quickDiscounts = [15, 30, 50, 75];
// Yorliq maydon chegarasi ustida "suzib" turadi (Mahsulot qo'shish formasidagi formaYorligi bilan bir xil).
const suzuvchiYorliq = "pointer-events-none absolute -top-[7px] left-2 z-20 block max-w-[calc(100%-1rem)] truncate bg-white px-1 text-[11px] font-medium leading-[14px] text-slate-500";
const ixchamMaydon = "h-9 w-full min-w-0 rounded border border-slate-300 bg-white px-3 text-[13px] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-gold-500 focus:ring-2 focus:ring-gold-100";
const posSavatUstunlari = "@min-[600px]/cart:grid-cols-[24px_minmax(110px,1.8fr)_minmax(92px,0.9fr)_minmax(54px,0.65fr)_minmax(80px,1fr)_minmax(90px,1.1fr)_32px]";

function formatSumma(value: number) {
  return pulMatni(Number(value) || 0, "UZS", true, i18n.t("bosh_sahifa:customer.currency"));
}

// Pul summasi tiyin/sent aniqligida (backend Decimal ROUND_HALF_UP bilan bir xil); butun so'mgacha yaxlitlanmaydi.
const pul = (son: number) => yaxlitHalfUp(son, 2);

// Oxirgi kirim narxi xarid valyutasida ko'rsatiladi (dollarda olingan tovar so'mga o'girilmaydi).
// Kirim narxi 4 xonagacha saqlanadi ($2.375, $0.5625) — dollarda 2 xonaga qisqartirilmaydi.
// Formatlovchi birinchi chaqiruvda bir marta yaratiladi (modul yuklanishida emas).
let kirimNarxiUsdFormati: Intl.NumberFormat | undefined;
function kirimNarxiMatni(summa: string, valyuta: "UZS" | "USD") {
  if (valyuta !== "USD") return oziValyutadaMatn(Number(summa), valyuta);
  const son = Number(summa);
  kirimNarxiUsdFormati ??= new Intl.NumberFormat("uz-UZ", { maximumFractionDigits: TANNARX_KASRI });
  return `$${kirimNarxiUsdFormati.format(Number.isFinite(son) ? son : 0)}`;
}

function readNumber(value: unknown, fallback = 0) {
  const numberValue =
    typeof value === "number" ? value : Number(String(value ?? "").replace(/\s/g, ""));

  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function mijozNomi(mijoz?: MijozTanlovi | null) {
  if (!mijoz) return "";
  const ism = [mijoz.firstName, mijoz.lastName].filter(Boolean).join(" ").trim();
  return mijoz.fullName || ism || mijoz.name || mijoz.phone || mijoz.id;
}

function xatoMatni(error: unknown, fallback: string) {
  return getApiErrorMessage(error) || fallback;
}

export default function BoshSahifa() {
  const { t } = useTranslation("bosh_sahifa");
  const canSellNegative = useInventorySettingsStore((s) => s.canSellNegative);
  const customerSearchRef = useRef<HTMLInputElement>(null);
  const cart = usePosStore((state) => state.cart);
  const updateCartQuantity = usePosStore((state) => state.updateQuantity);
  const setBirlik = usePosStore((state) => state.setBirlik);
  const updatePriceType = usePosStore((state) => state.updatePriceType);
  const setSotuvNarxi = usePosStore((state) => state.setSotuvNarxi);
  const removeFromCart = usePosStore((state) => state.removeFromCart);
  const clearPosCart = usePosStore((state) => state.clearCart);
  const yangiSotuvYaratish = useSavdoStore((state) => state.yangiSotuvYaratish);
  const sotuvniTasdiqlash = useSavdoStore((state) => state.sotuvniTasdiqlash);
  // Doimiy mijoz savdosi: Savdo bo'limidagi sotuv oynasi shu store ma'lumotlari bilan ishlaydi.
  const tanlanganSotuv = useSavdoStore((state) => state.tanlanganSotuv);
  const savdoXodimlar = useSavdoStore((state) => state.xodimlar);
  const savdoQoldiqlar = useSavdoStore((state) => state.qoldiqlar);
  const amalBajarilmoqda = useSavdoStore((state) => state.amalBajarilmoqda);
  const savdoXatoligi = useSavdoStore((state) => state.xatolik);
  const sotuvniYangilash = useSavdoStore((state) => state.sotuvniYangilash);
  const sotuvgaTolovQoshish = useSavdoStore((state) => state.sotuvgaTolovQoshish);
  const sotuvniBekorQilish = useSavdoStore((state) => state.sotuvniBekorQilish);
  const tanlanganSotuvniTozalash = useSavdoStore((state) => state.tanlanganSotuvniTozalash);
  const mijozlarniOldindanYuklash = useSavdoStore((state) => state.mijozlarniOldindanYuklash);
  const xatolikniTozalash = useSavdoStore((state) => state.xatolikniTozalash);
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);

  const paymentTypes: PaymentType[] = useMemo(
    () => [
      { label: t("paymentTypes.payme"), apiTuri: "CARD", kalit: "payme" },
      { label: t("paymentTypes.click"), apiTuri: "CARD", kalit: "click" },
      { label: t("paymentTypes.cash"), apiTuri: "CASH", kalit: "cash" },
      { label: t("paymentTypes.bank"), apiTuri: "BANK", kalit: "bank" },
      { label: t("paymentTypes.card"), apiTuri: "CARD", kalit: "card" },
    ],
    [t]
  );

  const [omborlar, setOmborlar] = useState<OmborTanlovi[]>([]);
  const [mijozlar, setMijozlar] = useState<MijozTanlovi[]>([]);
  const [posXodimlar, setPosXodimlar] = useState<XodimTanlovi[]>([]);
  const [tanlanganXodimId, setTanlanganXodimId] = useState("");
  const xodimlar = useMemo(() => {
    if (!joriyProfil || posXodimlar.some((item) => item.id === joriyProfil.id)) return posXodimlar;
    return [{ id: joriyProfil.id, fullName: joriyProfil.fullName ?? undefined, username: joriyProfil.username }, ...posXodimlar];
  }, [joriyProfil, posXodimlar]);
  const responsibleId = tanlanganXodimId || joriyProfil?.id;
  const [warehouseId, setWarehouseId] = useState("");
  const [qoldiqYangilash, setQoldiqYangilash] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  // Umumiy chegirma so'mda yoki foizda kiritiladi; foiz har doim so'mga aylantirib, shu summa backendga yuboriladi.
  const [chegirmaTuri, setChegirmaTuri] = useState<"sum" | "foiz">("sum");
  const [paymentType, setPaymentType] = useState(t("paymentTypes.payme"));
  const [customerName, setCustomerName] = useState("");
  // Donalik mijozning ixtiyoriy telefoni (backendda walkInCustomerPhone).
  const [customerPhone, setCustomerPhone] = useState("");
  const [donalikMalumotOchiq, setDonalikMalumotOchiq] = useState(false);
  const [mijozTuri, setMijozTuri] = useState<CustomerType>("donalik");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const tanlanganMijoz = mijozlar.find((item) => String(item.id) === selectedCustomerId);
  const [tanlanganMijozQarzi, setTanlanganMijozQarzi] = useState<{ id: string; data: MijozQarzlari } | null>(null);
  useEffect(() => {
    if (!selectedCustomerId || mijozTuri !== "doimiy") return;
    let faol = true;
    void mijozQarzlariniOlish(selectedCustomerId, true).then((data) => {
      if (faol) setTanlanganMijozQarzi({ id: selectedCustomerId, data });
    }).catch(() => {
      if (faol) setTanlanganMijozQarzi(null);
    });
    return () => { faol = false; };
  }, [selectedCustomerId, mijozTuri]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [mijozRoyxatiOchiq, setMijozRoyxatiOchiq] = useState(false);
  const [faolMijozIndeksi, setFaolMijozIndeksi] = useState(-1);
  // Doimiy mijoz obyekti (qurilish joyi): faqat mijozning faol obyekti bo'lsa tanlanadi va yaratiladigan sotuvlarga `obyektId` bo'lib
  // ketadi (tasdiqlashda majburiy). Boshqa mijozning obyekti faol ro'yxatda bo'lmagani uchun mijoz almashsa tanlov o'zi bekor bo'ladi;
  // yagona faol obyekt o'zi tanlanadi. Obyekti yo'q mijozda hech narsa ko'rinmaydi va yuborilmaydi.
  const [posObyektTanlovi, setPosObyektTanlovi] = useState("");
  const [posObyektXatosi, setPosObyektXatosi] = useState("");
  const posObyektlari = useMijozObyektlari(mijozTuri === "doimiy" && selectedCustomerId ? selectedCustomerId : null);
  const posFaolObyektlar = posObyektlari?.faolObyektlar ?? [];
  const posObyektId = obyektFaolmi(posObyektTanlovi, posFaolObyektlar) ? posObyektTanlovi : yagonaFaolObyekt(posFaolObyektlar) || "";
  // Faol obyekti bor mijozda obyekt tanlanmaguncha sotuv yaratilmaydi (aks holda tasdiqlash errors.obyekt.required bilan to'xtaydi).
  const posObyektKerak = posFaolObyektlar.length > 0 && !posObyektId;
  const [mijozQoshishOchiq, setMijozQoshishOchiq] = useState(false);
  // "Yangi xaridor" oynasi qayerdan ochilgani va qidiruvga yozilgan matn (oyna shu matn bilan to'ladi): "donalik" — Donalik mijoz ismi
  // takliflaridan, "doimiy" — Doimiy mijozlar qidiruvidan. Saqlangach mijoz Doimiy mijozlarga tanlangan bo'lib tushadi.
  const [mijozQoshishManbasi, setMijozQoshishManbasi] = useState<{ joy: CustomerType; matn: string }>({ joy: "doimiy", matn: "" });
  // Donalik mijoz ismi ostidagi bazadagi mijoz takliflari (2 ta belgidan keyin).
  const [nomTaklifiOchiq, setNomTaklifiOchiq] = useState(false);
  const [nomTaklifiFaol, setNomTaklifiFaol] = useState(-1);
  const [mijozKompaniyalari, setMijozKompaniyalari] = useState<XaridorKompaniyasi[]>([]);
  const mijozSaqlanmoqda = useRef(false);
  const narxTuri = usePosStore((state) => state.narxTuri);
  const setNarxTuri = updatePriceType;
  // Sozlamalar → Sotuv: faqat yoqilgan narx turlari tanlanadi (o'chirilgan turni backend rad etadi).
  const narxRuxsati = useKassaNarxTurlari();
  // Doimiy mijoz uchun yaratilgan qoralama sotuvning oynasi ochiqmi.
  const [doimiySotuvOchiq, setDoimiySotuvOchiq] = useState(false);
  const [doimiySotuvAmali, setDoimiySotuvAmali] = useState<"tolov" | "ombordanChiqarish" | "qoralama">("tolov");
  const doimiySotuvYaratilmoqda = useRef(false);
  // Savatcha bir nechta ombordan bo'lsa har ombor uchun alohida qoralama yaratiladi: birinchisi darrov ochiladi, qolganlari shu navbatda
  // turadi va oldingi oyna yopilgach xuddi shu amal (to'lov / ombordan chiqarish) bilan ketma-ket ochiladi.
  const doimiySotuvNavbati = useRef<{ sotuvlar: Sotuv[]; cart: typeof cart }>({ sotuvlar: [], cart: [] });
  // Savatchada nomi bosilgan mahsulot: Mahsulotlar bo'limidagi tahrirlash oynasi ochiladi (huquq bo'lmasa — faqat ko'rish).
  const [tahrirQatori, setTahrirQatori] = useState<CartItem | null>(null);
  const mahsulotTahrirRuxsati = sahifagaRuxsatBormi(joriyProfil, "/mahsulotlar");
  // Oxirgi kirim narxi (GET /catalog/modifications/last-purchase) — Savdo oynasidagi kabi faqat ADMIN va DIREKTORga;
  // kassir/omborchida so'rov yuborilmaydi. Savatchadagi variantlar o'zgarganda bitta so'rov bilan yangilanadi.
  const kirimNarxiEgasi = foydalanuvchiAdminmi(joriyProfil) ? `${joriyProfil?.workspaceId ?? ""}:${joriyProfil?.id ?? ""}` : "";
  const kirimVariantlari = kirimNarxiEgasi
    ? [...new Set(cart.map((item) => item.modificationId).filter(Boolean))].sort().join(",")
    : "";
  const [oxirgiKirimlar, setOxirgiKirimlar] = useState<{ egasi: string; variantlar: string; narxlar: Map<string, OxirgiKirimNarxi> } | null>(null);
  useEffect(() => {
    if (!kirimNarxiEgasi || !kirimVariantlari) return;
    const controller = new AbortController();
    oxirgiKirimNarxlariniOlish(kirimVariantlari.split(","), controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      // Oldingi natija saqlanadi: yangi mahsulot qo'shilganda boshqa qatorlardagi narx "—" ga sakramaydi.
      setOxirgiKirimlar((oldingi) => {
        const narxlar = new Map(oldingi?.egasi === kirimNarxiEgasi ? oldingi.narxlar : []);
        for (const item of items) narxlar.set(item.modificationId, item);
        return { egasi: kirimNarxiEgasi, variantlar: kirimVariantlari, narxlar };
      });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [kirimNarxiEgasi, kirimVariantlari]);
  const joriyKirimNarxlari = oxirgiKirimlar?.egasi === kirimNarxiEgasi ? oxirgiKirimlar.narxlar : null;
  const kirimYuklandi = oxirgiKirimlar?.egasi === kirimNarxiEgasi && oxirgiKirimlar.variantlar === kirimVariantlari;
  // "Narx" havolasi bosilgan qator: narx tafsiloti shu qator ostida ochiladi.
  const [narxOchiqQator, setNarxOchiqQator] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string; savdolarLinki?: boolean } | null>(null);
  const [tolovModalOchiq, setTolovModalOchiq] = useState(false);
  // "Kechiktirish" savatni tozalaydi: mahsulot bo'lsa avval so'raladi (K5).
  const [kechiktirishOchiq, setKechiktirishOchiq] = useState(false);
  // Savatchani klaviatura bilan boshqarish (TZ 13.11, 4-bag): tanlangan qator, o'chirilganlarni qaytarish (Ctrl+Z), tezkor tugmalar ro'yxati.
  const [faolSavatQatori, setFaolSavatQatori] = useState<number | null>(null);
  const [savatQidiruvi, setSavatQidiruvi] = useState("");
  const [tezkorTugmalarOchiq, setTezkorTugmalarOchiq] = useState(false);
  const savatRef = useRef<HTMLDivElement | null>(null);
  const posSahifaRef = useRef<HTMLDivElement>(null);
  const savatKartasiRef = useRef<HTMLElement>(null);
  const donalikNomRef = useRef<HTMLInputElement | null>(null);
  const ochirilganQatorlar = useRef<Array<{ item: CartItem; indeks: number }>>([]);
  const [tolovSummasi, setTolovSummasi] = useState("");
  // Dollarda qabul qilinadigan to'lov ($). Faqat valyuta rejimi yoqilgan va bugungi kurs kiritilgan bo'lsa ishlatiladi.
  const [dollarTolovi, setDollarTolovi] = useState("");
  // Dollar qatnashganda qaytim mingtagacha yaxlitlanadi (backend `roundChange`, standart yoqilgan); tanga oladigan mijoz uchun o'chiriladi.
  const [qaytimYaxlitlash, setQaytimYaxlitlash] = useState(true);
  const kurs = useValyutaStore((holat) => holat.kurs);
  // Alohida dollar qismi faqat ikki valyuta rejimida (rejimYoniq = DUAL) va kurs bo'lsa.
  const dollarTolovMumkin = useValyutaStore((holat) => holat.rejimYoniq && holat.kursBor && holat.kurs > 0);
  // Bir valyutali rejim (Faqat so'm / Faqat dollar): sotuv, qatorlar va to'lovlar shu valyutada ketadi, kurs so'ralmaydi.
  // "Faqat dollar"da savatcha dollarda hisoblanadi (narxlar o'girilmaydi). Ikki valyuta rejimida — `null`, avvalgidek.
  const yagonaValyuta = useValyutaStore((holat): "UZS" | "USD" | null =>
    holat.rejim === "USD_ONLY" ? "USD" : holat.rejim === "UZS_ONLY" ? "UZS" : null
  );
  const dollarSavat = yagonaValyuta === "USD";
  const savatValyutasi: "UZS" | "USD" = dollarSavat ? "USD" : "UZS";
  const valyutaYuklandi = useValyutaStore((holat) => holat.yuklandi);

  // POS ochilganda fokus skaner uchun sarlavhadagi qidiruv maydonida turadi.
  useEffect(() => {
    posQidiruvigaFokus();
  }, []);

  // Rejim shu seansda backenddan o'qilsin (navbardagi valyuta ko'rsatkichi bir valyutali rejimda yashirin bo'lishi mumkin).
  useEffect(() => {
    const { yuklandi, kursniYuklash } = useValyutaStore.getState();
    if (!yuklandi) void kursniYuklash();
  }, []);

  // Valyuta rejimi almashgan bo'lsa (masalan "Faqat dollar"ga o'tilgan), eski valyutadagi savatcha tozalanadi: so'mdagi narxlar
  // dollar sifatida (yoki aksincha) yuborilib ketmasin. Rejim backenddan o'qilgach tekshiriladi.
  useEffect(() => {
    if (!valyutaYuklandi) return;
    if (usePosStore.getState().savatValyutasiniMoslash(savatValyutasi)) {
      setMessage({ type: "error", text: t("errors.cartCurrencyChanged") });
    }
  }, [valyutaYuklandi, savatValyutasi, t]);

  useEffect(() => {
    if (!mijozQoshishOchiq) return;
    let active = true;
    void mijozKompaniyalariApi.royxat().then((items) => {
      if (active) setMijozKompaniyalari(items.map(kompaniyaniUiGa));
    }).catch(() => {
      // Kompaniyasiz mijoz qo'shish mumkin; API xato xabarini o'zi ko'rsatadi.
    });
    return () => { active = false; };
  }, [mijozQoshishOchiq]);

  useEffect(() => {
    let active = true;
    const loadBase = async () => {
      setLoading(true);
      try {
        const [warehouses, customers] = await Promise.all([
          omborlarRoyxatiniOlish(),
          mijozlarRoyxatiniOlish(),
        ]);
        if (!active) return;
        setOmborlar(warehouses);
        setMijozlar((current) => [
          ...customers,
          ...current.filter((item) => !customers.some((customer) => customer.id === item.id)),
        ]);
        setWarehouseId((oldValue) => oldValue || String(warehouses[0]?.id ?? ""));
      } catch (error) {
        if (active) setMessage({ type: "error", text: xatoMatni(error, t("errors.loadFailed")) });
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadBase();
    return () => {
      active = false;
    };
  }, [t]);

  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  useEffect(() => {
    let faol = true;
    void xodimlarRoyxatiniOlish().then((royxat) => {
      if (faol) setPosXodimlar(royxat);
    }).catch(() => undefined);
    return () => { faol = false; };
  }, []);

  // Doimiy mijozning sotuv oynasi (to'lov, tasdiqlash) mijoz nomini saqlab qolishi uchun mijozlar savdo do'koniga ham yuklanadi.
  useEffect(() => {
    void mijozlarniOldindanYuklash();
  }, [mijozlarniOldindanYuklash]);

  // Faqat o'z narx turi yo'q (eski) qatorlar umumiy turga tenglashadi; qatorning o'zi tanlagan turi (Mahsulot tanlash oynasida) saqlanadi.
  useEffect(() => {
    updatePriceType(narxTuri, true);
  }, [narxTuri, updatePriceType]);

  // Katalog narxlarida jami; kassir sotuv narxini pasaytirgan bo'lsa, farqi avtomatik "narx chegirmasi" bo'ladi.
  // Summalar butun so'mgacha yaxlitlanmaydi (dollar narxli $3.50 tovar $4 bo'lib qolmasin) — faqat tiyin/sent aniqligida (2 xona).
  const total = pul(cart.reduce((sum, item) => sum + item.narx * item.soni, 0));
  const avtoChegirma = pul(cart.reduce((sum, item) => sum + savatchaChegirma(item), 0));
  // Kassir narxni katalogdan baland qo'ysa, farqi ustama bo'lib jamiga qo'shiladi.
  const ustama = pul(cart.reduce((sum, item) => sum + savatchaUstama(item), 0));
  const sotuvNarxlaridaJami = pul(total - avtoChegirma + ustama);
  // Qo'shimcha umumiy chegirma (so'm yoki %) sotuv narxlaridagi summadan hisoblanadi.
  const percentDiscountSum = pul((sotuvNarxlaridaJami * discountPercent) / 100);
  const discountSum = Math.min(sotuvNarxlaridaJami, discountAmount || percentDiscountSum);
  const jamiChegirma = pul(avtoChegirma + discountSum);
  const payableTotal = Math.max(pul(sotuvNarxlaridaJami - discountSum), 0);
  const selectedPayment = paymentTypes.find((item) => item.label === paymentType) ?? paymentTypes[0];
  const cartPiecesCount = cart.reduce((sum, item) => sum + item.soni, 0);

  // To'lov: so'mdagi qism + dollardagi qism (kurs bo'yicha so'mga o'girilib jamlanadi). Qaytim so'mda beriladi.
  const somTolovi = readNumber(tolovSummasi);
  const dollarTiyin = dollarTolovMumkin ? Math.max(Math.round(readNumber(dollarTolovi) * 100), 0) : 0;
  const dollarSomda = dollarTiyin > 0 ? dollarniSomga(dollarTiyin, kurs) : 0;
  const qabulJami = somTolovi + dollarSomda;
  const qaytim = Math.max(qabulJami - payableTotal, 0);
  // Dollar qatnashsa backend qaytimni so'mda eng yaqin minggacha yaxlitlaydi (roundChange standart holatda yoqilgan): kassir shu summani beradi.
  const qaytimBerish = posQaytimi({ qabul: qabulJami, jami: payableTotal, dollarBor: dollarTiyin > 0, yaxlitlash: qaytimYaxlitlash });
  const qarzQoldi = Math.max(payableTotal - qabulJami, 0);
  // Naqd so'mda ortiqcha berish mumkin (qaytim); dollar bilan to'langanda so'm qismi qolgan summadan oshmaydi.
  const tolovYaroqli = posTolovYaroqli({ som: somTolovi, dollarSomda, jami: payableTotal, naqd: selectedPayment.apiTuri === "CASH" });
  // "Faqat dollar"da to'lov summalari dollarda (sentgacha).
  const somMatni = (qiymat: number) => (dollarSavat ? pulMatni(qiymat, "USD") : `${Math.round(qiymat).toLocaleString("uz-UZ")} uzs`);

  function dollarOzgardi(qiymat: string) {
    setDollarTolovi(qiymat);
    const tiyin = Math.max(Math.round(readNumber(qiymat) * 100), 0);
    // So'm qismi avtomatik qolgan summaga to'ldiriladi (kassir xohlasa o'zgartiradi).
    setTolovSummasi(String(Math.max(pul(payableTotal - (tiyin > 0 ? dollarniSomga(tiyin, kurs) : 0)), 0)));
  }

  // Qidiruv kirill ↔ lotin bir xil ("жам" → JAMSHID) va telefon raqami qismi bo'yicha ("77777").
  const filteredCustomers = useMemo(() => {
    const value = customerSearch.trim();

    if (!value) return mijozlar.slice(0, 50);

    return mijozlar.filter((customer) =>
      mijozMosmi([mijozNomi(customer), customer.email, customer.address], customer.phone, value)
    ).slice(0, 50);
  }, [customerSearch, mijozlar]);

  // Donalik mijoz ismi: 2 ta harf (yoki raqam) yozilgach bazadagi mos mijozlar taklif qilinadi (eng ko'pi 8 ta).
  const nomTakliflari = useMemo(() => {
    const soz = customerName.trim();
    if (qidiruvKorinishi(soz).length < 2) return [];
    return mijozlar
      .filter((customer) => mijozMosmi([mijozNomi(customer), customer.email, customer.address], customer.phone, soz))
      .slice(0, 8);
  }, [customerName, mijozlar]);
  const nomTaklifiKorinadi = nomTaklifiOchiq && qidiruvKorinishi(customerName.trim()).length >= 2;

  function mijozQoshishniOchish(joy: CustomerType, matn: string) {
    setNomTaklifiOchiq(false);
    setMijozRoyxatiOchiq(false);
    setMijozQoshishManbasi({ joy, matn: matn.trim() });
    setMijozQoshishOchiq(true);
  }

  function mijozniTanlash(customer: MijozTanlovi) {
    const id = String(customer.id);
    if (selectedCustomerId !== id) setPosObyektTanlovi("");
    setPosObyektXatosi("");
    setMijozRoyxatiOchiq(false);
    setFaolMijozIndeksi(-1);
    setCustomerSearch(mijozNomi(customer));
    setSelectedCustomerId(id);
    setMijozTuri("doimiy");
  }

  // Donalik mijoz ismidan bazadagi mijoz tanlandi: sotuv mijozga biriktiriladi.
  function nomTaklifiniTanlash(customer: MijozTanlovi) {
    setNomTaklifiOchiq(false);
    setNomTaklifiFaol(-1);
    setCustomerName("");
    setCustomerPhone("");
    mijozniTanlash(customer);
  }

  async function mijozQoshish(xaridor: Xaridor) {
    if (mijozSaqlanmoqda.current) return;
    mijozSaqlanmoqda.current = true;
    try {
      const customFields = {
        ...(xaridor.customFields ?? {}),
        position: xaridor.lavozim.trim() || undefined,
        whatsapp: xaridor.ijtimoiy.whatsapp.trim() || undefined,
        instagram: xaridor.ijtimoiy.instagram.trim() || undefined,
        extraPhones: xaridor.telefonlar.slice(1).map((item) => item.trim()).filter(Boolean),
      };
      if (new TextEncoder().encode(JSON.stringify(customFields)).byteLength > 2048) {
        throw new Error(t("root.customFieldsTooLarge", { ns: "xaridor_uchot" }));
      }
      const saved = await mijozlarApi.yaratish({
        firstName: xaridor.ism.trim(),
        lastName: xaridor.familiya.trim() || undefined,
        phone: xaridor.telefonlar.find((item) => item.trim())?.trim() ?? "",
        address: xaridor.manzil.trim() || undefined,
        telegramId: xaridor.ijtimoiy.telegram.trim() || undefined,
        companyId: xaridor.kompaniyaId || undefined,
        ...yaratishValyutasi(xaridor.valyuta),
        customFields,
      });
      const mijoz: MijozTanlovi = {
        id: saved.id, firstName: saved.firstName, lastName: saved.lastName,
        phone: saved.phone, address: saved.address ?? undefined,
        companyId: saved.companyId, balance: saved.balance, balanceCurrency: saved.balanceCurrency,
      };
      setMijozlar((current) => [mijoz, ...current.filter((item) => item.id !== mijoz.id)]);
      useSavdoStore.getState().mijozMalumotiniYangilash(mijoz);
      mijozniTanlash(mijoz);
      // Donalik mijoz ismidan qo'shilgan mijoz ham Doimiy mijozlarga tanlangan bo'lib tushadi (savatcha joyida qoladi).
      if (mijozQoshishManbasi.joy === "donalik") {
        setCustomerName("");
        setCustomerPhone("");
      }
      setMijozQoshishOchiq(false);
    } finally {
      mijozSaqlanmoqda.current = false;
    }
  }

  function updateQuantity(productId: string, nextQuantity: number) {
    updateCartQuantity(productId, nextQuantity);
  }

  // ── Savatchani klaviatura bilan boshqarish ──
  const savatSorovi = qidiruvKorinishi(savatQidiruvi.trim());
  const savatQatorlari = cart
    .map((item, indeks) => ({ item, indeks }))
    .filter(({ item }) => !savatSorovi || qidiruvKorinishi(item.nom).includes(savatSorovi));
  const faolIndeks = savatQatorlari.some(({ indeks }) => indeks === faolSavatQatori) ? faolSavatQatori : null;

  function savatchagaOtish(indeks = 0) {
    const chegara = (savatQatorlari.find((qator) => qator.indeks >= indeks) ?? savatQatorlari.at(-1))?.indeks;
    if (chegara === undefined) return false;
    setFaolSavatQatori(chegara);
    savatRef.current?.focus({ preventScroll: true });
    window.requestAnimationFrame(() => {
      savatRef.current?.querySelector(`[data-savat-qator="${chegara}"]`)?.scrollIntoView({ block: "nearest" });
    });
    return true;
  }

  function savatQatoriniOchirish(indeks: number) {
    const item = cart[indeks];
    if (!item) return;
    ochirilganQatorlar.current.push({ item, indeks });
    removeFromCart(item.id);
    if (cart.length <= 1) {
      setFaolSavatQatori(null);
      posQidiruvigaFokus();
      return;
    }
    const keyingi = savatQatorlari.find((qator) => qator.indeks > indeks);
    setFaolSavatQatori(keyingi ? keyingi.indeks - 1 : savatQatorlari.filter((qator) => qator.indeks < indeks).at(-1)?.indeks ?? null);
  }

  // Ctrl+Z: oxirgi o'chirilgan qator o'z joyiga qaytadi (miqdori, narxi va birligi bilan).
  function ochirilganniQaytarish() {
    const oxirgi = ochirilganQatorlar.current.pop();
    if (!oxirgi) return false;
    usePosStore.setState((holat) => {
      if (holat.cart.some((qator) => qator.id === oxirgi.item.id)) return holat;
      const yangi = [...holat.cart];
      yangi.splice(Math.min(oxirgi.indeks, yangi.length), 0, oxirgi.item);
      return { cart: yangi };
    });
    window.requestAnimationFrame(() => {
      const qator = savatRef.current?.querySelector(`[data-savat-qator="${oxirgi.indeks}"]`);
      if (!qator) return;
      setFaolSavatQatori(oxirgi.indeks);
      savatRef.current?.focus({ preventScroll: true });
      qator.scrollIntoView({ block: "nearest" });
    });
    return true;
  }

  function qatorMaydoni(indeks: number, belgi: "data-savat-miqdor" | "data-savat-narx") {
    return savatRef.current?.querySelector<HTMLInputElement>(`[data-savat-qator="${indeks}"] [${belgi}] input`) ?? null;
  }

  // Savatcha ro'yxatidagi tugmalar (fokus ro'yxatning o'zida): ↑/↓ yurish, +/− miqdor, raqam — miqdorga yozish, F4/P — narx,
  // Delete — o'chirish, Esc — qidiruvga. Qator ichidagi maydonda Enter/Esc ro'yxatga qaytaradi.
  function savatKlavishi(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || event.altKey || event.metaKey) return;
    const nishon = event.target as HTMLElement;
    if (nishon !== event.currentTarget) {
      if ((event.key === "Enter" || event.key === "Escape") && nishon.tagName === "INPUT") {
        if (event.key === "Escape") event.preventDefault();
        savatRef.current?.focus({ preventScroll: true });
      }
      return;
    }
    if (event.ctrlKey) return;
    const indeks = faolIndeks ?? savatQatorlari[0]?.indeks;
    if (indeks === undefined) return;
    const item = cart[indeks];
    if (!item) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const orin = savatQatorlari.findIndex((qator) => qator.indeks === indeks);
      const keyingi = Math.min(Math.max(orin + (event.key === "ArrowDown" ? 1 : -1), 0), savatQatorlari.length - 1);
      savatchagaOtish(savatQatorlari[keyingi].indeks);
    } else if (event.key === "+" || event.key === "=" || event.key === "Add") {
      event.preventDefault();
      if (canSellNegative || item.soni < item.qoldiq) updateQuantity(item.id, item.soni + 1);
    } else if (event.key === "-" || event.key === "Subtract") {
      event.preventDefault();
      if (item.soni > 1) updateQuantity(item.id, item.soni - 1);
    } else if (event.key === "Delete") {
      event.preventDefault();
      savatQatoriniOchirish(indeks);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setFaolSavatQatori(null);
      posQidiruvigaFokus();
    } else if (event.key === "F4" || event.key === "p" || event.key === "P") {
      event.preventDefault();
      const maydon = qatorMaydoni(indeks, "data-savat-narx");
      maydon?.focus();
      maydon?.select();
    } else if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      const maydon = qatorMaydoni(indeks, "data-savat-miqdor");
      if (!maydon || maydon.disabled) return;
      maydon.focus();
      // Raqam maydonga yoziladi (React onChange orqali, miqdor savatchada darhol yangilanadi); keyingi raqamlar davom etadi.
      const qiymatniYozish = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      qiymatniYozish?.call(maydon, event.key);
      maydon.dispatchEvent(new Event("input", { bubbles: true }));
      maydon.setSelectionRange(maydon.value.length, maydon.value.length);
    }
  }

  // To'lov oynasidagi tezkor to'lov turi: summa maydonida emas — raqam, istalgan joyda — Alt + raqam (1 Naqd ... 5 Payme).
  function tolovTuriTezkor(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null }) {
    if (event.ctrlKey || event.metaKey || !/^[1-5]$/.test(event.key)) return null;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (!event.altKey && (tag === "INPUT" || tag === "TEXTAREA")) return null;
    const kalit = TOLOV_TEZKOR_TARTIBI[Number(event.key) - 1];
    return paymentTypes.find((item) => item.kalit === kalit) ?? null;
  }

  function mijozMaydonigaOtish() {
    if (mijozTuri === "doimiy") customerSearchRef.current?.focus();
    else {
      setDonalikMalumotOchiq(true);
      window.requestAnimationFrame(() => donalikNomRef.current?.focus());
    }
  }

  // Sarlavhadagi qidiruvda (bo'sh) ↓ — savatchaga o'tish.
  useEffect(() => {
    function savatchaga(hodisa: Event) {
      if (savatchagaOtish(0)) hodisa.preventDefault();
    }
    window.addEventListener(POS_SAVATCHAGA_OTISH, savatchaga);
    return () => window.removeEventListener(POS_SAVATCHAGA_OTISH, savatchaga);
  });

  // Istalgan joyda: F2 — to'lash, F3 — mijoz maydoni, F8 — kechiktirish, Ctrl+/ — tezkor tugmalar, Ctrl+Z — o'chirilgan qatorni qaytarish.
  // Ochiq oyna (to'lov, tasdiq, mahsulot va h.k.) bo'lsa F-tugmalar ishlamaydi.
  useEffect(() => {
    function tugma(hodisa: KeyboardEvent) {
      if (hodisa.defaultPrevented || hodisa.isComposing) return;
      if (hodisa.ctrlKey && (hodisa.key === "/" || hodisa.code === "Slash")) {
        hodisa.preventDefault();
        setTezkorTugmalarOchiq((joriy) => !joriy);
        return;
      }
      if (tolovModalOchiq) {
        // To'lov oynasi: 1–5 to'lov turi; fokus oyna ichida bo'lmasa (masalan, ochilgach hech narsa bosilmagan) Enter ham to'lovni yakunlaydi.
        const tolovTuri = tolovTuriTezkor(hodisa);
        if (tolovTuri) {
          hodisa.preventDefault();
          setPaymentType(tolovTuri.label);
        } else if (hodisa.key === "Enter" && (hodisa.target === document.body || hodisa.target === document.documentElement) && tolovYaroqli && !saving) {
          hodisa.preventDefault();
          void tolovniTasdiqlash();
        }
        return;
      }
      if (doimiySotuvOchiq || document.querySelector(".app-modal-compact, [aria-modal='true']")) return;
      if (hodisa.key === "F2") {
        hodisa.preventDefault();
        if (mijozTuri === "doimiy") void handleNextCustomer("tolov");
        else handlePay();
      } else if (hodisa.key === "F3") {
        hodisa.preventDefault();
        mijozMaydonigaOtish();
      } else if (hodisa.key === "F8") {
        hodisa.preventDefault();
        if (cart.length > 0) setKechiktirishOchiq(true);
      } else if (hodisa.ctrlKey && !hodisa.shiftKey && (hodisa.key === "z" || hodisa.key === "Z")) {
        const tag = (hodisa.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (ochirilganniQaytarish()) hodisa.preventDefault();
      }
    }
    window.addEventListener("keydown", tugma);
    return () => window.removeEventListener("keydown", tugma);
  });

  function clearCart() {
    clearPosCart();
    setDiscountPercent(0);
    setDiscountAmount(0);
    setCustomerName("");
    setCustomerPhone("");
    setDonalikMalumotOchiq(false);
    setSelectedCustomerId("");
    setCustomerSearch("");
    setSavatQidiruvi("");
    setMijozRoyxatiOchiq(false);
    setTanlanganXodimId("");
    setPosObyektTanlovi("");
    setPosObyektXatosi("");
    setNote("");
    setMessage(null);
  }

  function handlePay() {
    if (saving || doimiySotuvYaratilmoqda.current) return;
    setMessage(null);
    if (!warehouseId) {
      setMessage({ type: "error", text: t("errors.warehouseNotFound") });
      return;
    }
    if (cart.length === 0) {
      setMessage({ type: "error", text: t("errors.cartEmpty") });
      return;
    }
    if (savatRejimgaMosEmas()) return;
    setTolovSummasi(String(payableTotal));
    setDollarTolovi("");
    setQaytimYaxlitlash(true);
    setTolovModalOchiq(true);
  }

  function posObyektiniTekshirish() {
    if (mijozTuri !== "doimiy" || !selectedCustomerId) return true;
    if (posObyektlari.yuklanmoqda || posObyektlari.xato) {
      setMessage({ type: "error", text: t(posObyektlari.xato ? "common:obyekt.loadFailed" : "common:obyekt.loading") });
      return false;
    }
    if (!posObyektKerak) return true;
    setPosObyektXatosi(t("common:obyekt.required"));
    setMessage({ type: "error", text: t("errors.selectObyekt") });
    return false;
  }

  // Sotuv yuborishdan oldin: savatcha boshqa valyutada qolgan bo'lsa (rejim almashgan) — tozalanadi; "Faqat dollar"da narxsiz
  // qator (masalan ulgurji narx so'mda bo'lgani uchun 0) bo'lsa — yuborilmaydi. `true` — davom etib bo'lmaydi (xabar ko'rsatilgan).
  function savatRejimgaMosEmas() {
    if (usePosStore.getState().savatValyutasiniMoslash(savatValyutasi)) {
      setMessage({ type: "error", text: t("errors.cartCurrencyChanged") });
      return true;
    }
    // "Faqat dollar": ulgurji narxi so'mda belgilangan qator ulgurji turida sotilmaydi (so'mdagi yozuvni backend rad etadi).
    const somdagiUlgurji = dollarSavat ? cart.find((item) => item.ulgurjiSomda && savatchaNarxTuri(item, narxTuri) === "ulgurji") : undefined;
    if (somdagiUlgurji) {
      setMessage({ type: "error", text: t("errors.somPriceInCart", { name: somdagiUlgurji.nom }) });
      return true;
    }
    const narxsiz = dollarSavat ? cart.find((item) => !(savatchaSotuvNarxi(item) > 0)) : undefined;
    if (narxsiz) {
      setMessage({ type: "error", text: t("errors.noPriceInCart", { name: narxsiz.nom }) });
      return true;
    }
    return false;
  }

  // Savatcha qatorlari backendga ketadigan ko'rinishda: katalog narxi (`price`) va umumiy chegirma (`discount`).
  // Avtomatik narx chegirmasi + qo'shimcha umumiy chegirmaning shu qatorga to'g'ri kelgan ulushi.
  function savatchaQatorlari() {
    const rawTotal = sotuvNarxlaridaJami;
    let remainingDiscount = Math.min(discountSum, rawTotal);
    return cart.map((item, index) => {
      const narxChegirmasi = savatchaChegirma(item);
      const qatorUstamasi = savatchaUstama(item);
      // Sotuv narxi katalogdan baland bo'lsa qator jami aynan sotuv narxi × miqdor.
      const lineTotal = pul(qatorUstamasi > 0 ? item.soni * savatchaSotuvNarxi(item) : item.narx * item.soni - narxChegirmasi);
      const lineDiscount =
        index === cart.length - 1
          ? remainingDiscount
          : Math.min(rawTotal > 0 ? pul((discountSum * lineTotal) / rawTotal) : 0, remainingDiscount);
      remainingDiscount = pul(remainingDiscount - lineDiscount);

      return {
        cartId: item.id,
        omborId: item.warehouseId || warehouseId,
        modificationId: item.modificationId || item.id,
        quantity: item.soni,
        // Katalogdan qimmatroq sotilsa qo'lda kiritilgan narx yuboriladi (backend `price`ni qo'lda narx sifatida qabul qiladi),
        // chegirma esa faqat umumiy chegirma ulushi. Bunday qator so'mda ketadi (dollar narx katalog narxiga bog'langan).
        price: qatorUstamasi > 0 ? savatchaSotuvNarxi(item) : item.narx,
        discount: narxChegirmasi + lineDiscount,
        sof: pul(lineTotal - lineDiscount),
        dollar: qatorUstamasi > 0 ? null : dollarNarxi(item, savatchaNarxTuri(item, narxTuri)),
        priceType: narxTuriKodi(savatchaNarxTuri(item, narxTuri)),
        unitId: item.birlikId || undefined,
      };
    });
  }

  async function tolovniTasdiqlash() {
    if (savatRejimgaMosEmas()) return;
    const somQismi = readNumber(tolovSummasi);
    const usdSent = dollarTolovMumkin ? Math.max(Math.round(readNumber(dollarTolovi) * 100), 0) : 0;
    const usdSomda = usdSent > 0 ? dollarniSomga(usdSent, kurs) : 0;
    const qabulQilinadiganSumma = somQismi + usdSomda;
    if (!posTolovYaroqli({ som: somQismi, dollarSomda: usdSomda, jami: payableTotal, naqd: selectedPayment.apiTuri === "CASH" })) {
      setMessage({ type: "error", text: t("errors.amountRange", { max: formatSumma(payableTotal) }) });
      return;
    }
    if (
      qabulQilinadiganSumma < payableTotal &&
      (mijozTuri !== "doimiy" || !selectedCustomerId)
    ) {
      setMessage({ type: "error", text: t("errors.selectDebtCustomer") });
      return;
    }
    // Doimiy mijozning faol obyekti bo'lsa sotuv obyektsiz tasdiqlanmaydi (errors.obyekt.required).
    const doimiyObyekt = mijozTuri === "doimiy" && selectedCustomerId ? obyektMaydoni(selectedCustomerId, posObyektId) : {};
    if (!posObyektiniTekshirish()) return;

    const qatorlar = savatchaQatorlari();

    // Backend bitta sotuvni bitta ombor bilan yaratadi, shuning uchun savatcha omborlar bo'yicha
    // bo'linadi: har ombor uchun alohida sotuv yaratilib tasdiqlanadi va qoldiq aynan shu ombordan chiqadi.
    const omborGuruhlari = new Map<string, typeof qatorlar>();
    qatorlar.forEach((qator) => {
      omborGuruhlari.set(qator.omborId, [...(omborGuruhlari.get(qator.omborId) ?? []), qator]);
    });
    if (!warehouseId && omborGuruhlari.has("")) {
      setMessage({ type: "error", text: t("errors.warehouseNotFound") });
      return;
    }
    const guruhlar = Array.from(omborGuruhlari.entries());
    const guruhSoflari = guruhlar.map(([, qatorlarRoyxati]) => pul(qatorlarRoyxati.reduce((sum, qator) => sum + qator.sof, 0)));
    const guruhSoflariJami = guruhSoflari.reduce((sum, qiymat) => sum + qiymat, 0) || 1;
    // Sotuv valyutasi (UZS), so'm to'lovlari va dollar to'lovi har doim o'z valyutasi bilan ketadi (dollar mahsulot qatori o'zida USD).
    const aralashTaqsimot = usdSent > 0 ? aralashTolovniTaqsimlash(guruhSoflari, somQismi, usdSent, kurs) : null;

    setSaving(true);
    setMessage(null);
    let tasdiqlanganlar = 0;
    let qabulQilinganQism = 0;
    try {
      for (let index = 0; index < guruhlar.length; index += 1) {
        const [omborId, qatorlarRoyxati] = guruhlar[index];
        // To'lov summasi omborlar orasida sotuv summasiga mutanosib taqsimlanadi (oxirgisiga qoldiq).
        const ulush =
          index === guruhlar.length - 1
            ? pul(qabulQilinadiganSumma - qabulQilinganQism)
            : Math.min(pul((qabulQilinadiganSumma * guruhSoflari[index]) / guruhSoflariJami), guruhSoflari[index]);
        qabulQilinganQism = pul(qabulQilinganQism + ulush);

        // Dollarda to'lov bo'lsa: so'm qismi tanlangan usulda, dollar qismi naqd (CASH) va USD valyutasida; aks holda avvalgidek.
        const ulushi = aralashTaqsimot?.[index];
        // Bir valyutali rejimda to'lov shu valyutada ("Faqat dollar"da — USD); aralash (so'm + $) to'lov faqat ikki valyuta rejimida.
        const tolovlar: SotuvTolovi[] = ulushi
          ? [
              ...(ulushi.uzs > 0 ? [{ paymentType: selectedPayment.apiTuri, amount: ulushi.uzs, currency: "UZS" }] : []),
              ...(ulushi.usdSent > 0 ? [{ paymentType: "CASH" as const, amount: ulushi.usdSent / 100, currency: "USD" }] : []),
            ]
          : ulush > 0
            ? [{ paymentType: selectedPayment.apiTuri, amount: ulush, currency: savatValyutasi }]
            : [];

        const sale = await yangiSotuvYaratish({
          warehouseId: omborId,
          customerId: mijozTuri === "doimiy" && selectedCustomerId ? selectedCustomerId : undefined,
          saleType: mijozTuri === "doimiy" ? "CLIENT" : "QUICK",
          ...doimiyObyekt,
          // Tanlov berilmagan bo'lsa, joriy foydalanuvchi mas'ul bo'ladi.
          responsibleId,
          // Donalik savdoda kassir yozgan ism sotuvga alohida maydon sifatida saqlanadi (izohga yozilmaydi).
          // Doimiy mijoz rejimida (customerId bilan) yuborilmaydi.
          walkInCustomerName: mijozTuri === "donalik" && customerName.trim() ? customerName.trim().slice(0, 200) : undefined,
          walkInCustomerPhone: mijozTuri === "donalik" && customerPhone.trim() ? customerPhone.trim().slice(0, 50) : undefined,
          note: note.trim() || undefined,
          // Savdo valyutasi har doim aniq yuboriladi: berilmasa backend valyuta rejimida mijozli savdoni USD deb oladi va
          // so'mdagi narx/to'lovlar dollar sifatida o'qilib qolardi. Kassa hisob-kitobi so'mda, dollar qatorlari o'z valyutasi bilan ketadi.
          // "Faqat dollar" rejimida savatcha dollarda — savdo, qatorlar va to'lov USD da.
          currency: savatValyutasi,
          ...(usdSent > 0 && !qaytimYaxlitlash ? { roundChange: false } : {}),
          // Ortiqcha naqd pul kassir ko'rsatgan qaytim bo'lib qaytadi (mijozning eski qarzlariga o'tib ketmaydi).
          ...(qabulQilinadiganSumma > payableTotal && mijozTuri === "doimiy" && selectedCustomerId ? { applyExcessToDebt: false } : {}),
          items: qatorlarRoyxati.map(({ modificationId, quantity, price, discount, dollar, priceType, unitId }) =>
            rejimSotuvQatori({ modificationId, quantity, price, discount, dollar, priceType, unitId }, yagonaValyuta)
          ),
          payments: tolovlar,
        });
        if (!sale) throw new Error(useSavdoStore.getState().xatolik || t("errors.createDraftFailed"));
        const tasdiqlandi = await sotuvniTasdiqlash(sale.id);
        if (!tasdiqlandi) {
          throw new Error(useSavdoStore.getState().xatolik || t("errors.confirmFailed"));
        }
        tasdiqlanganlar += 1;
        // Tasdiqlangan ombor mahsulotlari savatchadan olib tashlanadi.
        qatorlarRoyxati.forEach((qator) => {
          removeFromCart(qator.cartId);
        });
      }
      clearCart();
      setTolovModalOchiq(false);
      setMessage({ type: "success", text: t("errors.paymentSuccess") });
      posQidiruvigaFokusKeyin();
    } catch (error) {
      const xato = xatoMatni(error, t("errors.finalizeFailed"));
      setMessage({
        type: "error",
        text: tasdiqlanganlar > 0 ? t("errors.partialSuccess", { done: tasdiqlanganlar, total: guruhlar.length, error: xato }) : xato,
      });
    } finally {
      if (tasdiqlanganlar > 0) setQoldiqYangilash((n) => n + 1);
      setSaving(false);
    }
  }

  // Omborlar bo'yicha qoralama yaratadi. To'lov va chiqarish tanlansa, sotuv oynasini ham ochadi.
  async function handleNextCustomer(amal: "tolov" | "ombordanChiqarish" | "qoralama") {
    if (doimiySotuvYaratilmoqda.current) return;
    const doimiy = mijozTuri === "doimiy";
    setMessage(null);
    if (doimiy && !selectedCustomerId) {
      setMessage({ type: "error", text: t("errors.selectCustomerFirst") });
      return;
    }
    if (doimiy && !mijozlar.some((item) => String(item.id) === selectedCustomerId)) return;
    if (!warehouseId) {
      setMessage({ type: "error", text: t("errors.warehouseNotFound") });
      return;
    }
    if (cart.length === 0) {
      setMessage({ type: "error", text: t("errors.cartEmpty") });
      return;
    }
    if (savatRejimgaMosEmas()) return;
    if (!posObyektiniTekshirish()) return;

    const qatorlar = savatchaQatorlari();
    // Backend bitta sotuvni bitta ombor bilan yaratadi: savatcha omborlar bo'yicha bo'linadi.
    const omborGuruhlari = new Map<string, typeof qatorlar>();
    qatorlar.forEach((qator) => {
      omborGuruhlari.set(qator.omborId, [...(omborGuruhlari.get(qator.omborId) ?? []), qator]);
    });
    const guruhlar = Array.from(omborGuruhlari.entries());

    doimiySotuvYaratilmoqda.current = true;
    doimiySotuvNavbati.current = { sotuvlar: [], cart: [] };
    const savatNusxasi = cart;
    tanlanganSotuvniTozalash();
    setDoimiySotuvAmali(amal);
    setDoimiySotuvOchiq(true);
    setSaving(true);
    const yaratilganlar: Sotuv[] = [];
    let xato = "";
    try {
      for (const [omborId, qatorlarRoyxati] of guruhlar) {
        const sale = await yangiSotuvYaratish({
          warehouseId: omborId,
          customerId: doimiy ? selectedCustomerId : undefined,
          saleType: doimiy ? "CLIENT" : "QUICK",
          ...(doimiy ? obyektMaydoni(selectedCustomerId, posObyektId) : {}),
          responsibleId,
          walkInCustomerName: !doimiy ? customerName.trim().slice(0, 200) || undefined : undefined,
          walkInCustomerPhone: !doimiy ? customerPhone.trim().slice(0, 50) || undefined : undefined,
          note: note.trim() || undefined,
          // Savdo valyutasi har doim aniq yuboriladi: berilmasa backend valyuta rejimida mijozli savdoni USD deb oladi va
          // so'mdagi narx/to'lovlar dollar sifatida o'qilib qolardi. Kassa hisob-kitobi so'mda, dollar qatorlari o'z valyutasi bilan ketadi.
          // "Faqat dollar" rejimida savatcha dollarda — savdo va qatorlar USD da.
          currency: savatValyutasi,
          items: qatorlarRoyxati.map(({ modificationId, quantity, price, discount, dollar, priceType, unitId }) =>
            rejimSotuvQatori({ modificationId, quantity, price, discount, dollar, priceType, unitId }, yagonaValyuta)
          ),
        });
        if (!sale) throw new Error(useSavdoStore.getState().xatolik || t("errors.createDraftFailed"));
        yaratilganlar.push(sale);
        // Qoralamaga o'tgan mahsulotlar savatchadan olib tashlanadi.
        qatorlarRoyxati.forEach((qator) => removeFromCart(qator.cartId));
      }
    } catch (error) {
      xato = xatoMatni(error, t("errors.createDraftFailed"));
    }

    try {
      if (yaratilganlar.length > 0 && amal !== "qoralama") {
        const savdo = useSavdoStore.getState();
        const modalXodimlar = xodimlar.length > 0 ? xodimlar : savdo.xodimlar;
        // Modal POST javobi kelishi bilan ochiladi: barcha sotuvlar/katalog va takroriy detail GET kutilmaydi.
        const birinchi = doimiySotuvniModalgaTayyorlash(yaratilganlar[0], { mijozlar, omborlar, xodimlar: modalXodimlar, cart: savatNusxasi });
        doimiySotuvNavbati.current = { sotuvlar: yaratilganlar.slice(1), cart: savatNusxasi };
        useSavdoStore.setState({
          tanlanganSotuv: birinchi,
          mijozlar: savdo.mijozlar.length ? savdo.mijozlar : mijozlar,
          omborlar: savdo.omborlar.length ? savdo.omborlar : omborlar,
          xodimlar: modalXodimlar,
        });
        // Qo'shimcha tahrir/to'lov amallari uchun ma'lumotlar fonda yangilanadi. Qoralama omborga tegmaydi, shuning uchun qoldiq keshi
        // (30 s) yetarli; katalog o'z keshidan olinadi — har sotuvdan keyin butun katalog qayta yuklanmaydi.
        void savdo.qoldiqlarniYuklash(birinchi.warehouseId, { kesh: true });
      } else {
        setDoimiySotuvOchiq(false);
        if (amal === "qoralama") tanlanganSotuvniTozalash();
      }
      if (!xato) {
        clearCart();
        if (amal === "qoralama") {
          setMessage({ type: "success", text: t("saleDetails.draftsSaved", { count: yaratilganlar.length }) });
        } else if (yaratilganlar.length > 1) {
          setMessage({ type: "success", text: t("doimiySotuv.extraDrafts", { count: yaratilganlar.length - 1 }) });
        }
      } else {
        setMessage({
          type: "error",
          text: yaratilganlar.length > 0
            ? t("doimiySotuv.partialDrafts", { done: yaratilganlar.length, total: guruhlar.length, error: xato })
            : xato,
        });
      }
    } finally {
      doimiySotuvYaratilmoqda.current = false;
      setSaving(false);
    }
  }

  function doimiySotuvniYopish() {
    // Navbatda boshqa ombor qoralamasi bo'lsa oyna yopilmaydi: keyingi qoralama xuddi shu amal bilan ochiladi.
    const keyingi = doimiySotuvNavbati.current.sotuvlar.shift();
    if (keyingi) {
      const savdo = useSavdoStore.getState();
      useSavdoStore.setState({
        tanlanganSotuv: doimiySotuvniModalgaTayyorlash(keyingi, { mijozlar, omborlar, xodimlar: savdo.xodimlar, cart: doimiySotuvNavbati.current.cart }),
      });
      void savdo.qoldiqlarniYuklash(keyingi.warehouseId, { kesh: true });
      xatolikniTozalash();
      return true;
    }
    setDoimiySotuvOchiq(false);
    tanlanganSotuvniTozalash();
    xatolikniTozalash();
    return false;
  }

  function ombordanChiqarildi() {
    setQoldiqYangilash((n) => n + 1);
    if (doimiySotuvniYopish()) return;
    if (usePosStore.getState().cart.length === 0) {
      clearCart();
      setMijozTuri("donalik");
    }
    setMessage((joriy) => joriy?.type === "error"
      ? { ...joriy, savdolarLinki: true }
      : { type: "success", text: t("doimiySotuv.released"), savdolarLinki: true });
    posSahifaRef.current?.scrollIntoView({ block: "start" });
    posQidiruvigaFokusKeyin();
  }

  async function doimiySotuvniBekorQilish(sotuvId: string) {
    if (!(await tasdiqSorash(t("doimiySotuv.confirmCancel"))).rozi) return;
    if (await sotuvniBekorQilish(sotuvId)) {
      doimiySotuvniYopish();
      setMessage({ type: "success", text: t("doimiySotuv.cancelled") });
    }
  }

  const narxTuriTanlovi = (
    <div className="grid grid-cols-2 rounded bg-slate-100 p-0.5">
      <button
        onClick={() => setNarxTuri("chakana")}
        disabled={!narxRuxsati.chakana}
        className={[
          "min-h-7 rounded-sm px-1.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
          narxTuri === "chakana"
            ? "bg-white text-gold-700 shadow-sm ring-1 ring-slate-200"
            : "text-[#64748B] hover:text-gold-600",
        ].join(" ")}
      >
        {t("customer.retailPrice")}
      </button>
      <button
        onClick={() => setNarxTuri("ulgurji")}
        disabled={!narxRuxsati.ulgurji}
        className={[
          "min-h-7 rounded-sm px-1.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
          narxTuri === "ulgurji"
            ? "bg-white text-gold-700 shadow-sm ring-1 ring-slate-200"
            : "text-[#64748B] hover:text-gold-600",
        ].join(" ")}
      >
        {t("customer.wholesalePrice")}
      </button>
    </div>
  );

  return (
    <div ref={posSahifaRef} className="@container/pos w-full min-w-0 scroll-mt-3">
      <h1 className="mb-2.5 text-lg font-bold tracking-tight text-slate-950">{t("pageTitle")}</h1>

        {message && (
          <div
            className={[
              "mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm font-semibold",
              message.type === "success"
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-600",
            ].join(" ")}
          >
            <span role={message.type === "error" ? "alert" : "status"}>{message.text}</span>
            <div className="flex flex-wrap items-center gap-3">
              {message.savdolarLinki && <Link to="/savdo" className="font-bold underline underline-offset-2">{t("doimiySotuv.salesList")}</Link>}
              <button type="button" onClick={() => setMessage(null)} className="font-bold">{t("cart.close")}</button>
            </div>
          </div>
        )}

      <section aria-label={t("saleDetails.title")} className="mb-2.5 grid min-w-0 items-start gap-x-2.5 gap-y-4 rounded-md border border-(--yp-chegara) bg-white px-3 pb-3 pt-5 shadow-sm sm:grid-cols-2 @min-[900px]/pos:grid-cols-[minmax(170px,0.8fr)_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="relative min-w-0">
          <span className={suzuvchiYorliq}>{t("saleDetails.customerType")}</span>
          {mijozTuri === "donalik" && (
            <button type="button" aria-expanded={donalikMalumotOchiq}
              onClick={() => setDonalikMalumotOchiq((ochiq) => !ochiq)}
              className="absolute -top-[7px] right-2 z-20 bg-white px-1 text-[11px] font-semibold leading-[14px] text-gold-700 hover:underline">
              {t("saleDetails.walkInDetails")}
            </button>
          )}
          <button
            key="donalik"
            type="button"
            aria-pressed={mijozTuri === "donalik"}
            onClick={() => {
              setMijozTuri("donalik");
              setMijozRoyxatiOchiq(false);
              setCustomerSearch("");
              setSelectedCustomerId("");
              setPosObyektTanlovi("");
              setPosObyektXatosi("");
            }}
            className={`h-9 w-full rounded border px-2 text-[13px] font-semibold transition ${mijozTuri === "donalik"
              ? "border-gold-400 bg-gold-50 text-gold-700" : "border-slate-300 bg-white text-slate-600 hover:border-gold-400"}`}
          >
            {t("customerType.donalik")}
          </button>
        </div>

        <div
          className="relative min-w-0"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMijozRoyxatiOchiq(false);
          }}
        >
          <label htmlFor="pos-mijoz" className={suzuvchiYorliq}>{t("customer.label")}</label>
          <div className="flex h-9 items-center gap-1 rounded border border-slate-300 bg-white transition hover:border-slate-400 focus-within:border-gold-500 focus-within:ring-2 focus-within:ring-gold-100">
            <input
              id="pos-mijoz"
              ref={customerSearchRef}
              value={!mijozRoyxatiOchiq && mijozTuri === "doimiy" && tanlanganMijoz ? mijozNomi(tanlanganMijoz) : customerSearch}
              onFocus={(event) => { event.currentTarget.select(); setMijozRoyxatiOchiq(true); }}
              onClick={() => setMijozRoyxatiOchiq(true)}
              onChange={(event) => { setCustomerSearch(event.target.value); setFaolMijozIndeksi(-1); setMijozRoyxatiOchiq(true); }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Escape") {
                  event.preventDefault();
                  setMijozRoyxatiOchiq(false);
                } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && filteredCustomers.length) {
                  event.preventDefault();
                  setMijozRoyxatiOchiq(true);
                  const soni = filteredCustomers.length;
                  const keyingi = event.key === "ArrowDown" ? (faolMijozIndeksi + 1) % soni : faolMijozIndeksi <= 0 ? soni - 1 : faolMijozIndeksi - 1;
                  setFaolMijozIndeksi(keyingi);
                  document.getElementById(`pos-mijoz-${keyingi}`)?.scrollIntoView({ block: "nearest" });
                } else if (event.key === "Enter" && mijozRoyxatiOchiq && filteredCustomers[faolMijozIndeksi]) {
                  event.preventDefault();
                  mijozniTanlash(filteredCustomers[faolMijozIndeksi]);
                }
              }}
              role="combobox"
              autoComplete="off"
              aria-autocomplete="list"
              aria-expanded={mijozRoyxatiOchiq}
              aria-controls="pos-mijozlar"
              aria-activedescendant={mijozRoyxatiOchiq && faolMijozIndeksi >= 0 ? `pos-mijoz-${faolMijozIndeksi}` : undefined}
              placeholder={t("customer.searchPlaceholder")}
              className="h-[34px] w-full min-w-0 flex-1 bg-transparent pl-3 text-[13px] outline-none placeholder:text-slate-400"
            />
            <button
              key="doimiy"
              type="button"
              aria-label={t("customer.searchPlaceholder")}
              onClick={() => { setMijozTuri("doimiy"); setMijozRoyxatiOchiq(true); customerSearchRef.current?.focus(); }}
              className="grid size-8 shrink-0 place-items-center rounded text-slate-500 hover:bg-gold-50 hover:text-gold-700"
            >
              <Search size={16} aria-hidden />
            </button>
          </div>
          {mijozRoyxatiOchiq && (
            <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded border border-slate-200 bg-white shadow-lg">
              <div id="pos-mijozlar" role="listbox" className="max-h-52 overflow-auto p-1">
                {filteredCustomers.map((customer, indeks) => (
                  <button key={customer.id} id={`pos-mijoz-${indeks}`} type="button" tabIndex={-1} role="option"
                    aria-selected={selectedCustomerId === String(customer.id)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => mijozniTanlash(customer)}
                    className={`flex w-full min-w-0 flex-wrap items-center justify-between gap-1 rounded-md px-3 py-2 text-left text-sm hover:bg-gold-50 ${faolMijozIndeksi === indeks ? "bg-gold-50" : ""}`}>
                    <span className="min-w-0 truncate font-semibold">{mijozNomi(customer)}</span>
                    {customer.outletStatus === "PENDING" && <OutletPendingBadge status={customer.outletStatus} />}
                    {customer.phone && <span className="text-xs text-slate-500">{telefonKorinishi(customer.phone)}</span>}
                  </button>
                ))}
                {!filteredCustomers.length && <p className="px-3 py-2 text-xs text-slate-500">{t(loading ? "jadval.loading" : "customer.notFound")}</p>}
              </div>
              <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => mijozQoshishniOchish("doimiy", customerSearch)}
                className="flex min-h-9 w-full items-center gap-1.5 border-t border-slate-100 px-3 text-xs font-bold text-gold-700 hover:bg-gold-50">
                <Plus size={14} aria-hidden />{t("customer.addCustomer")}
              </button>
            </div>
          )}
          {mijozTuri === "doimiy" && selectedCustomerId && tanlanganMijozQarzi?.id === selectedCustomerId && (
            <p className="mt-1 text-xs font-semibold text-slate-600">
              {t("common:obyekt.debt")}: {(["UZS", "USD"] as const).map((currency) =>
                pulMatni(Number(tanlanganMijozQarzi.data.debtTotals?.[currency] ?? 0), currency, true)
              ).join(" / ")}
            </p>
          )}
        </div>

        <div className="relative min-w-0">
          {mijozTuri === "doimiy" && selectedCustomerId && (posFaolObyektlar.length > 0 || posObyektlari?.xato || posObyektlari?.yuklanmoqda) ? (
              <ObyektTanlovi
                key={selectedCustomerId}
                customerId={selectedCustomerId}
                obyektlar={posFaolObyektlar}
                value={posObyektId}
                onChange={(id) => { setPosObyektXatosi(""); setPosObyektTanlovi(id); }}
                majburiy={posFaolObyektlar.length > 0}
                xato={posObyektXatosi}
                yuklanmoqda={posObyektlari?.yuklanmoqda}
                yuklashXatosi={posObyektlari?.xato}
                onQaytaYuklash={posObyektlari?.qaytaYuklash}
                onQoshildi={(yangi) => { setPosObyektXatosi(""); setPosObyektTanlovi(yangi.id); posObyektlari?.qaytaYuklash(); }}
                yorliqKlassi={suzuvchiYorliq}
                buttonClassName="h-9 rounded border border-slate-300 bg-white px-3 text-[13px] shadow-none hover:shadow-none focus:border-gold-500"
                dropdownClassName=""
              />
          ) : (
            <>
              <label htmlFor="pos-obyekt" className={suzuvchiYorliq}>{t("common:obyekt.label")}</label>
              <input id="pos-obyekt" disabled placeholder={t(selectedCustomerId && mijozTuri === "doimiy" ? "saleDetails.noObjects" : "saleDetails.chooseCustomer")}
                className="h-9 w-full min-w-0 rounded border border-slate-300 bg-slate-50 px-3 text-[13px] placeholder:text-slate-400" />
            </>
          )}
        </div>

        <div className="relative min-w-0">
          <p className={suzuvchiYorliq}>{t("saleDetails.employee")}</p>
          <SavdoSelect
            value={responsibleId ?? ""}
            onChange={setTanlanganXodimId}
            placeholder={t("saleDetails.selectEmployee")}
            options={xodimlar.map((item) => ({ value: item.id, label: item.fullName || item.name || item.username || item.id }))}
            buttonClassName="h-9 rounded border-slate-300 px-3 text-[13px] shadow-none hover:shadow-none focus:border-gold-500"
            disabled={!xodimlar.length}
            qidirish
            portal
          />
        </div>

        {mijozTuri === "donalik" && donalikMalumotOchiq && (
            <div className="min-w-0 sm:col-span-2">
              <div className="relative grid gap-2 sm:grid-cols-2">
              <div className="min-w-0 max-sm:relative">
              <input
                ref={donalikNomRef}
                value={customerName}
                onChange={(event) => {
                  setCustomerName(event.target.value);
                  setNomTaklifiOchiq(true);
                  setNomTaklifiFaol(-1);
                }}
                onFocus={() => setNomTaklifiOchiq(true)}
                onBlur={() => setNomTaklifiOchiq(false)}
                onKeyDown={(event) => {
                  if (!nomTaklifiKorinadi || event.nativeEvent.isComposing) return;
                  const soni = nomTakliflari.length;
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    if (soni === 0) return;
                    setNomTaklifiFaol((joriy) => (event.key === "ArrowDown" ? (joriy + 1) % soni : joriy <= 0 ? soni - 1 : joriy - 1));
                  } else if (event.key === "Enter" && nomTakliflari[nomTaklifiFaol]) {
                    event.preventDefault();
                    nomTaklifiniTanlash(nomTakliflari[nomTaklifiFaol]);
                  } else if (event.key === "Escape") {
                    setNomTaklifiOchiq(false);
                  }
                }}
                maxLength={200}
                autoComplete="off"
                role="combobox"
                aria-expanded={nomTaklifiKorinadi}
                aria-controls="donalik-mijoz-takliflari"
                aria-autocomplete="list"
                placeholder={t("customer.namePlaceholder")}
                className={ixchamMaydon}
              />
              {nomTaklifiKorinadi && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 flex max-h-72 flex-col overflow-hidden rounded border border-gold-200 bg-white shadow-[0_18px_44px_rgba(15,23,42,.16)]">
                  <div id="donalik-mijoz-takliflari" role="listbox" aria-label={t("customer.regularCustomers")} className="overflow-y-auto p-1">
                    {nomTakliflari.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs font-semibold text-gray-400">{t("customer.notFound")}</p>
                    ) : (
                      nomTakliflari.map((customer, indeks) => (
                        <button
                          key={customer.id}
                          type="button"
                          role="option"
                          aria-selected={indeks === nomTaklifiFaol}
                          tabIndex={-1}
                          onMouseDown={(event) => event.preventDefault()}
                          onPointerMove={(event) => { if (event.pointerType === "mouse" && indeks !== nomTaklifiFaol) setNomTaklifiFaol(indeks); }}
                          onClick={() => nomTaklifiniTanlash(customer)}
                          className={[
                            "flex w-full min-w-0 items-center gap-1.5 rounded-lg px-3 py-2 text-left text-sm transition",
                            indeks === nomTaklifiFaol ? "bg-gold-50 text-gold-700" : "text-gray-800 hover:bg-gold-50",
                          ].join(" ")}
                        >
                          <span className="truncate font-bold">{mijozNomi(customer)}</span>
                          {customer.outletStatus === "PENDING" && <OutletPendingBadge status={customer.outletStatus} />}
                          {customer.phone && <span className="shrink-0 text-xs font-medium text-gray-500">· {telefonKorinishi(customer.phone)}</span>}
                        </button>
                      ))
                    )}
                  </div>
                  <div className="shrink-0 border-t border-gold-100 bg-gold-50/60 p-1.5">
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => mijozQoshishniOchish("donalik", customerName)}
                      className="flex h-9 w-full items-center justify-center gap-2 rounded-lg text-xs font-bold text-gold-600 transition hover:bg-white"
                    >
                      <Plus size={15} />
                      {t("customer.addCustomer")}
                    </button>
                  </div>
                </div>
              )}
              </div>
              <input
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value.replace(/[^\d+\-()\s]/g, ""))}
                maxLength={50}
                inputMode="tel"
                autoComplete="off"
                placeholder={t("customer.phonePlaceholder")}
                aria-label={t("customer.phonePlaceholder")}
                className={ixchamMaydon}
              />
              </div>
            </div>
        )}
      </section>

      <div className="grid min-w-0 gap-2.5 @min-[680px]/pos:grid-cols-[minmax(235px,0.85fr)_minmax(0,1.75fr)] @min-[1100px]/pos:grid-cols-[minmax(270px,0.9fr)_minmax(0,2fr)]">
            <MahsulotQoshishFormasi
              omborlar={omborlar}
              warehouseId={warehouseId}
              onWarehouseChange={setWarehouseId}
              formatSumma={formatSumma}
              qoldiqYangilash={qoldiqYangilash}
              narxTuriTanlovi={narxTuriTanlovi}
            />
            <section ref={savatKartasiRef} aria-labelledby="pos-cart-title" className="flex min-h-80 min-w-0 flex-col rounded-md border border-(--yp-chegara) bg-white shadow-sm">
              <h2 id="pos-cart-title" className="sr-only">{t("cart.title")}</h2>
        <div className="@container/cart flex min-h-0 min-w-0 grow flex-col">
          <div className="flex items-center gap-2 px-3 pb-2.5 pt-3">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded border border-slate-300 bg-white px-3 text-slate-500 transition hover:border-slate-400 focus-within:border-gold-500 focus-within:ring-2 focus-within:ring-gold-100">
              <Search size={16} className="shrink-0" aria-hidden />
              <input type="search" value={savatQidiruvi}
                aria-label={t("cart.search")}
                placeholder={t("cart.search")}
                onChange={(event) => { setSavatQidiruvi(event.target.value); setFaolSavatQatori(null); }}
                className="h-8 min-w-0 flex-1 bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-400" />
            </label>
            <span className="shrink-0 rounded bg-slate-100 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-600">
              {t("customer.postponeConfirm.items", { count: cart.length })}
            </span>
          </div>
          {cart.length === 0 ? (
            <div className="flex min-h-56 flex-1 items-center justify-center p-5 text-center">
              <div className="flex flex-col items-center">
                <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                  <ShoppingCart size={25} aria-hidden />
                </span>
                <p className="font-bold text-slate-900">
                  {t("cart.emptyTitle")}
                </p>
                <p className="mt-1 max-w-64 text-sm leading-relaxed text-slate-500">
                  {t("cart.emptyAddHint")}
                </p>
              </div>
            </div>
          ) : savatQatorlari.length === 0 ? (
            <p className="p-5 text-center text-sm text-slate-500">{t("cart.searchEmpty")}</p>
          ) : (
            <div
              ref={savatRef}
              role="list"
              aria-label={t("cart.title")}
              tabIndex={-1}
              data-savatcha-royxati
              onKeyDown={savatKlavishi}
              onBlur={() => {
                // Qator maydonidan (miqdor/narx) Enter bilan chiqilganda fokus bir lahzaga tashqarida bo'ladi va darhol ro'yxatga
                // qaytadi — tanlov faqat fokus haqiqatan savatchadan ketganda tozalanadi.
                window.setTimeout(() => {
                  if (!savatRef.current?.contains(document.activeElement)) setFaolSavatQatori(null);
                }, 0);
              }}
              className="max-h-[min(52dvh,30rem)] flex-1 divide-y divide-slate-100 overflow-auto px-3 outline-none @min-[600px]/cart:px-0 @min-[600px]/cart:[scrollbar-width:thin]"
            >
              <div
                aria-hidden="true"
                data-pos-jadval-sarlavhasi
                className={`sticky top-0 z-10 hidden items-center gap-2 border-y border-slate-200 bg-slate-50 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 @min-[600px]/cart:grid ${posSavatUstunlari}`}
              >
                <span>№</span>
                <span>{t("jadval.product")}</span>
                <span className="text-center">{t("cart.quantity")}</span>
                <span>{t("cart.unit")}</span>
                <span className="text-right">{t("cart.salePriceLabel")}</span>
                <span className="text-right">{t("cart.lineTotal")}</span>
                <span />
              </div>
              {savatQatorlari.map(({ item, indeks: index }) => (
                <article
                  key={item.id}
                  role="listitem"
                  data-savat-qator={index}
                  aria-current={faolIndeks === index ? "true" : undefined}
                  onMouseDown={() => { if (faolIndeks !== null) setFaolSavatQatori(index); }}
                  className={[
                    `min-w-0 px-1 py-3 transition-colors @min-[600px]/cart:grid @min-[600px]/cart:items-center @min-[600px]/cart:gap-2 @min-[600px]/cart:px-3.5 @min-[600px]/cart:py-2 ${posSavatUstunlari}`,
                    // Klaviatura bilan tanlangan qator aniq ko'rinadi: ko'k ramka va fon.
                    faolIndeks === index
                      ? "rounded-lg bg-blue-50 ring-1 ring-inset ring-blue-300"
                      : "hover:bg-slate-50/70 focus-within:bg-slate-50/70",
                  ].join(" ")}
                >
                  <span className="hidden text-xs font-semibold tabular-nums text-slate-500 @min-[600px]/cart:col-start-1 @min-[600px]/cart:row-start-1 @min-[600px]/cart:block">{index + 1}</span>
                  <div className="mb-2.5 flex min-w-0 items-start justify-between gap-3 @min-[600px]/cart:contents">
                    <div className="min-w-0 flex-1 @min-[600px]/cart:col-start-2 @min-[600px]/cart:row-start-1">
                      {/* Nom bosilsa mahsulotni tahrirlash oynasi ochiladi. Qalam belgisi doim ko'rinadi (kursor kelishini kutmaydi),
                          tooltip va tagiga chiziq yo'q. */}
                      <button
                        type="button"
                        onClick={() => setTahrirQatori(item)}
                        aria-label={t(mahsulotTahrirRuxsati ? "productEdit.edit" : "productEdit.view", { name: item.nom })}
                        className="-mx-1 inline-flex max-w-full items-start gap-1.5 rounded-md px-1 text-left text-[14px] font-semibold leading-5 text-[#0F172A] transition-colors hover:text-gold-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300 @min-[600px]/cart:text-[13px]"
                      >
                        <span className="break-words">{item.nom}</span>
                        <Pencil size={14} aria-hidden className="mt-[5px] shrink-0 text-gold-600" />
                      </button>
                      <button
                        type="button"
                        data-narx-havolasi
                        aria-expanded={narxOchiqQator === item.id}
                        aria-controls={`pos-narx-${item.id}`}
                        onClick={() => setNarxOchiqQator((joriy) => (joriy === item.id ? null : item.id))}
                        className="ml-1 inline-flex items-center gap-0.5 rounded-sm px-0.5 align-top text-[11px] font-semibold leading-5 text-gold-700 underline decoration-dotted underline-offset-2 transition hover:text-gold-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
                      >
                        <Tag size={11} aria-hidden />{t("cart.priceInfo")}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {(item.warehouseName || omborlar.find((ombor) => String(ombor.id) === item.warehouseId)) && (
                          <p className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                            <Warehouse size={13} className="shrink-0 text-slate-400" aria-hidden />
                            <span className="break-words">
                              {t("cart.warehouse")}: {item.warehouseName || mijozNomi(omborlar.find((ombor) => String(ombor.id) === item.warehouseId)!)}
                            </span>
                          </p>
                        )}
                        {joriyKirimNarxlari && (
                          <p className="text-xs text-slate-500" data-oxirgi-kirim>
                            {t("cart.lastPurchaseShort")}:{" "}
                            <span className="font-semibold tabular-nums text-slate-700">
                              {joriyKirimNarxlari.get(item.modificationId)
                                ? kirimNarxiMatni(joriyKirimNarxlari.get(item.modificationId)!.price, joriyKirimNarxlari.get(item.modificationId)!.currency)
                                : kirimYuklandi ? "—" : "…"}
                            </span>
                          </p>
                        )}
                        {!yagonaValyuta && dollarNarxi(item, savatchaNarxTuri(item, narxTuri)) && (
                          <p className="text-xs">
                            <span className="rounded-md bg-gold-50 px-1.5 py-0.5 font-semibold tabular-nums text-gold-600">
                              ${dollarNarxi(item, savatchaNarxTuri(item, narxTuri))?.narx.toLocaleString("uz-UZ", { maximumFractionDigits: 2 })}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white/80 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 @min-[600px]/cart:col-start-7 @min-[600px]/cart:row-start-1 @min-[600px]/cart:size-8"
                      aria-label={`${t("cart.removeAria")}: ${item.nom}`}
                      title={t("cart.removeAria")}
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </div>

                  <div className="grid min-w-0 grid-cols-2 items-start gap-2.5 @min-[465px]/cart:grid-cols-[minmax(64px,0.75fr)_minmax(100px,1.15fr)_minmax(110px,1fr)_minmax(0,1.2fr)] @min-[600px]/cart:contents">
                    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500 @min-[600px]/cart:col-start-4 @min-[600px]/cart:row-start-1">
                      <span className="@min-[600px]/cart:sr-only">{t("cart.unit")}</span>
                      {item.baza && sotuvBirliklari(item.birliklar).length > 0 ? (
                        <AppSelect
                          aria-label={t("cart.unitLabel", { name: item.nom })}
                          value={item.birlikId ?? ""}
                          onChange={(event) => setBirlik(item.id, event.target.value)}
                          dropdownMinWidth={160}
                          dropdownBoundaryRef={savatKartasiRef}
                          className="h-10 w-full min-w-0 rounded-lg text-sm font-semibold text-slate-700 [&>button]:border-gold-200 [&>button]:px-3 @min-[600px]/cart:h-8 @min-[600px]/cart:text-xs @min-[600px]/cart:[&>button]:px-2"
                        >
                          {sotuvBirliklari(item.birliklar).map((birlik) => (
                            <option key={birlik.unitId} value={birlik.asosiy ? "" : birlik.unitId}>{birlik.qisqa || birlik.nomi}</option>
                          ))}
                        </AppSelect>
                      ) : (
                        <span className="flex h-10 items-center rounded-md bg-slate-50 px-3 text-sm font-semibold text-slate-600 @min-[600px]/cart:h-8 @min-[600px]/cart:px-2 @min-[600px]/cart:text-xs">{t("cart.piece")}</span>
                      )}
                    </label>
                    <div data-savat-narx className="min-w-0 @min-[600px]/cart:col-start-5 @min-[600px]/cart:row-start-1">
                    <SotuvNarxiMaydoni
                      item={item}
                      onChange={(narx) => setSotuvNarxi(item.id, narx)}
                      formatSumma={formatSumma}
                      ixcham
                    />
                    </div>
                    <div className="min-w-0 @min-[600px]/cart:col-start-3 @min-[600px]/cart:row-start-1">
                      <p className="mb-1.5 text-xs font-medium text-slate-500 @min-[600px]/cart:sr-only">{t("cart.quantity")}</p>
                      <div data-savat-miqdor className="flex h-10 items-center justify-between rounded-md border border-gold-100 bg-white px-1 transition focus-within:border-gold-400 focus-within:ring-2 focus-within:ring-gold-100 @min-[600px]/cart:h-8 @min-[600px]/cart:[&>button]:size-6">
                        <button
                          type="button"
                          aria-label={t("cart.decreaseQuantity", { name: item.nom })}
                          onClick={() => updateQuantity(item.id, item.soni - 1)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-gold-50 hover:text-gold-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
                        >
                          <Minus size={14} />
                        </button>
                        <SavatchaMiqdoriMaydoni
                          soni={item.soni}
                          qoldiq={item.qoldiq}
                          label={t("cart.quantityLabel", { name: item.nom })}
                          onChange={(soni) => updateQuantity(item.id, soni)}
                          className="h-8 w-full min-w-0 flex-1 rounded-md bg-transparent px-0.5 text-center text-sm font-semibold tabular-nums text-slate-900 outline-none disabled:opacity-40 @min-[600px]/cart:text-xs"
                        />
                        <button
                          type="button"
                          aria-label={t("cart.increaseQuantity", { name: item.nom })}
                          disabled={!canSellNegative && item.soni >= item.qoldiq}
                          onClick={() => updateQuantity(item.id, item.soni + 1)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-gold-50 hover:text-gold-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="min-w-0 text-right @min-[600px]/cart:col-start-6 @min-[600px]/cart:row-start-1">
                      <p className="mb-1.5 text-xs font-medium text-slate-500 @min-[600px]/cart:sr-only">{t("cart.lineTotal")}</p>
                      <p className="flex min-h-10 items-center justify-end rounded-md border border-gold-200 bg-white/90 px-2.5 py-2 text-sm font-bold tabular-nums text-gold-600 [overflow-wrap:anywhere] @min-[600px]/cart:min-h-8 @min-[600px]/cart:border-transparent @min-[600px]/cart:py-0 @min-[600px]/cart:text-[13px]">
                        {formatSumma(savatchaSotuvNarxi(item) * item.soni)}
                      </p>
                    </div>
                  </div>
                  {narxOchiqQator === item.id && (() => {
                    const kirim = joriyKirimNarxlari?.get(item.modificationId);
                    const birlikNomi = sotuvBirliklari(item.birliklar)[0]?.qisqa || sotuvBirliklari(item.birliklar)[0]?.nomi || t("cart.piece");
                    return (
                      <div
                        id={`pos-narx-${item.id}`}
                        role="region"
                        aria-label={t("cart.priceInfoTitle", { name: item.nom })}
                        onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setNarxOchiqQator(null); } }}
                        className="mt-2 grid gap-x-4 gap-y-1 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs @min-[420px]/cart:grid-cols-2 @min-[600px]/cart:col-span-full @min-[600px]/cart:row-start-2 @min-[600px]/cart:mt-0.5 @min-[800px]/cart:grid-cols-3"
                      >
                        <NarxQatori nom={t("customer.retailPrice")} qiymat={formatSumma(item.chakanaNarx)} />
                        <NarxQatori nom={t("customer.wholesalePrice")} qiymat={item.ulgurjiNarx > 0 ? formatSumma(item.ulgurjiNarx) : "—"} />
                        <NarxQatori nom={t("cart.salePriceLabel")} qiymat={formatSumma(savatchaSotuvNarxi(item))} ajratilgan />
                        {joriyKirimNarxlari && (
                          kirim ? (
                            <>
                              <NarxQatori nom={t("cart.lastPurchase")} qiymat={`${kirimNarxiMatni(kirim.price, kirim.currency)} / ${birlikNomi}`} ajratilgan />
                              {kirim.unit && (
                                <NarxQatori nom={kirim.unit.name} qiymat={`${kirimNarxiMatni(kirim.unit.price, kirim.currency)} (${Number(kirim.unit.factor).toLocaleString("uz-UZ", { maximumFractionDigits: 6 })} ${birlikNomi})`} />
                              )}
                              <NarxQatori nom={t("cart.purchaseDate")} qiymat={kirim.date ? new Date(kirim.date).toLocaleDateString("uz-UZ") : "—"} />
                              <NarxQatori nom={t("cart.supplier")} qiymat={kirim.supplier?.name || "—"} />
                              <NarxQatori nom={t("cart.purchaseDoc")} qiymat={kirim.docNumber || "—"} />
                            </>
                          ) : (
                            <NarxQatori nom={t("cart.lastPurchase")} qiymat={kirimYuklandi ? t("cart.lastPurchaseNone") : "…"} />
                          )
                        )}
                      </div>
                    );
                  })()}
                </article>
              ))}
            </div>
          )}
          {cart.length > 0 && (
            <p className="mt-auto px-3 py-1.5 text-center text-[11px] font-medium text-slate-400" data-savatcha-tezkor>
              {t("keyboard.hint")}
            </p>
          )}
        </div>
              <footer className="mt-auto flex flex-wrap items-baseline justify-end gap-x-2.5 gap-y-1 rounded-b-md border-t border-slate-200 px-4 py-2.5">
                <span className="text-sm font-semibold text-slate-700">{t("jadval.summary.total")}:</span>
                <strong className="min-w-0 text-right text-lg font-bold tabular-nums text-slate-950 [overflow-wrap:anywhere]">{formatSumma(sotuvNarxlaridaJami)}</strong>
              </footer>
            </section>

      </div>

      <footer aria-label={t("saleDetails.checkout")} className="@container/checkout mt-2.5 min-w-0 rounded-md border border-(--yp-chegara) bg-white p-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[min(210px,100%)] flex-1">
            <Paperclip size={14} className="pointer-events-none absolute left-2.5 top-[11px] text-slate-400" aria-hidden />
            <textarea
              value={note}
              rows={1}
              aria-label={t("customer.addNote")}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("customer.notePlaceholder")}
              className="block min-h-9 w-full resize-y rounded border border-slate-300 bg-white px-3 py-[7px] text-[13px] leading-5 !pl-8 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-gold-500 focus:ring-2 focus:ring-gold-100"
            />
          </label>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
            {mijozTuri === "donalik" && (
              <button
                type="button"
                onClick={() => (cart.length > 0 ? setKechiktirishOchiq(true) : clearCart())}
                aria-label={t("customer.postpone")}
                title={t("customer.postpone")}
                className="grid size-9 shrink-0 place-items-center rounded border border-red-300 bg-white text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200"
              >
                <Trash2 size={15} aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleNextCustomer("qoralama")}
              disabled={saving || loading || !cart.length || (mijozTuri === "doimiy" && !selectedCustomerId)}
              className="inline-flex h-9 items-center gap-1.5 rounded bg-amber-500 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={14} aria-hidden />
              {t("saleDetails.saveDraft")}
            </button>
            {mijozTuri === "donalik" ? (
                <button
                  type="button"
                  onClick={handlePay}
                  disabled={saving || loading || !cart.length}
                  className="inline-flex h-9 items-center gap-1.5 rounded bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Banknote size={16} aria-hidden />{t("customer.pay")}
                </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleNextCustomer("ombordanChiqarish")}
                  disabled={saving || loading || !cart.length || !selectedCustomerId}
                  className="inline-flex h-9 items-center gap-1.5 rounded bg-yellow-300 px-3 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Truck size={15} aria-hidden />{t("doimiySotuv.releaseStock")}
                </button>
                <button
                  type="button"
                  onClick={() => void handleNextCustomer("tolov")}
                  disabled={saving || loading || !cart.length || !selectedCustomerId}
                  className="inline-flex h-9 items-center gap-1.5 rounded bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Banknote size={16} aria-hidden />{t("doimiySotuv.acceptPayment")}
                </button>
              </>
            )}
          </div>
        </div>
        {mijozTuri === "donalik" && (
          <div className="mt-2.5 grid min-w-0 items-start gap-3 border-t border-slate-200 pt-2.5 @min-[800px]/checkout:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(210px,0.85fr)]">
            <div className="min-w-0">
            <div className="mb-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("customer.discountLabel")}</p>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-2">
                <SummaMaydoni
                  value={(chegirmaTuri === "foiz" ? discountPercent : discountAmount) || ""}
                  onChange={(matn) => {
                    const qiymat = readNumber(matn);
                    if (chegirmaTuri === "foiz") {
                      setDiscountPercent(Math.min(Math.max(qiymat, 0), 100));
                      setDiscountAmount(0);
                    } else {
                      setDiscountAmount(qiymat);
                      setDiscountPercent(0);
                    }
                  }}
                  placeholder={chegirmaTuri === "foiz" ? t("customer.discountPercentPlaceholder") : t("customer.discountPlaceholder")}
                  className={ixchamMaydon}
                />
                <div role="group" aria-label={t("customer.discountLabel")} className="grid grid-cols-2 rounded bg-slate-100 p-0.5">
                  {(["sum", "foiz"] as const).map((turi) => (
                    <button
                      key={turi}
                      type="button"
                      aria-pressed={chegirmaTuri === turi}
                      onClick={() => {
                        setChegirmaTuri(turi);
                        // Tur almashganda kiritilgan qiymat qayta hisoblanmasligi uchun tozalanadi.
                        setDiscountAmount(0);
                        setDiscountPercent(0);
                      }}
                      className={[
                        "rounded-sm text-xs font-bold transition",
                        chegirmaTuri === turi ? "bg-white text-gold-600 shadow-sm ring-1 ring-slate-200" : "text-[#64748B] hover:text-gold-600",
                      ].join(" ")}
                    >
                      {turi === "sum" ? (dollarSavat ? "$" : t("customer.discountModeSum")) : "%"}
                    </button>
                  ))}
                </div>
              </div>

              {chegirmaTuri === "foiz" && discountSum > 0 && (
                <p className="mt-2 text-xs font-semibold text-emerald-700">
                  {t(dollarSavat ? "customer.discountConvertedUsd" : "customer.discountConverted", { summa: formatSumma(discountSum) })}
                </p>
              )}

              <div className="mt-2 grid grid-cols-4 gap-2">
                {quickDiscounts.map((item) => (
                  <button
                    key={item}
                    onClick={() => {
                      setChegirmaTuri("foiz");
                      setDiscountPercent(item);
                      setDiscountAmount(0);
                    }}
                    className={[
                      "h-7 rounded text-xs font-bold transition",
                      discountPercent === item
                        ? "bg-gold-500 text-white"
                        : "bg-slate-100 text-[#64748B] hover:bg-slate-200",
                    ].join(" ")}
                  >
                    {item}%
                  </button>
                ))}
              </div>
            </div>
            </div>
            <div className="min-w-0">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("customer.choosePaymentType")}</p>
            <div className="mb-3 grid grid-cols-2 gap-1.5 @min-[260px]/checkout:grid-cols-6 @min-[260px]/checkout:[&>button:nth-last-child(-n+2)]:col-span-3">
              {paymentTypes.map((item) => (
                <button
                  key={item.label}
                  onClick={() => setPaymentType(item.label)}
                  aria-pressed={paymentType === item.label}
                  data-tolov-tanlangan={paymentType === item.label ? "" : undefined}
                  // Tanlangan tur o'z rangida (TOLOV_TURI_RANGLARI): naqd — yashil, Payme/Click — ko'k, bank — siyohrang.
                  style={paymentType === item.label ? { background: tolovRangi(item.apiTuri).fon, borderColor: tolovRangi(item.apiTuri).chegara, color: tolovRangi(item.apiTuri).matn } : undefined}
                  className={[
                    "flex min-h-8 min-w-0 items-center justify-center gap-1.5 rounded border bg-white px-1 py-1 text-xs font-bold transition last:col-span-full @min-[260px]/checkout:col-span-2",
                    paymentType === item.label
                      ? "shadow-gold-soft ring-2 ring-current/20"
                      : "border-slate-300 text-gray-700 hover:border-gold-300",
                  ].join(" ")}
                >
                  <WalletCards
                    size={15}
                    className="shrink-0"
                    data-tolov-ikonka=""
                    style={tolovIkonkaUslubi(tolovRangi(item.apiTuri))}
                  />
                  {item.label}
                </button>
              ))}
            </div>
            </div>
            <div className="mt-auto rounded border border-slate-200 bg-slate-50 p-2.5">
              <div className="mb-2 flex justify-between text-xs text-[#64748B]">
                <span>{t("customer.subtotal")}</span>
                <span>{formatSumma(total)}</span>
              </div>

              {avtoChegirma > 0 && (
                <div className="mb-2 flex justify-between text-xs font-semibold text-emerald-700">
                  <span>{t("customer.autoDiscountLine")}</span>
                  <span>−{formatSumma(avtoChegirma)}</span>
                </div>
              )}

              {ustama > 0 && (
                <div className="mb-2 flex justify-between text-xs font-semibold text-amber-700">
                  <span>{t("customer.markupLine")}</span>
                  <span>+{formatSumma(ustama)}</span>
                </div>
              )}

              {discountSum > 0 && (
                <div className="mb-2 flex justify-between text-xs font-semibold text-emerald-700">
                  <span>{t("customer.extraDiscountLine")}</span>
                  <span>−{formatSumma(discountSum)}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-black text-[#0F172A]">
                <span>{t("customer.total")}</span>
                <span className="text-gold-600">{formatSumma(payableTotal)}</span>
              </div>

            </div>
          </div>
        )}
      </footer>

      {mijozQoshishOchiq && (
        <XaridorModal
          boshlangich={null}
          boshlangichMatn={mijozQoshishManbasi.matn}
          kompaniyalar={mijozKompaniyalari}
          onYopish={() => {
            if (!mijozSaqlanmoqda.current) setMijozQoshishOchiq(false);
          }}
          onSaqlash={mijozQoshish}
        />
      )}
      {doimiySotuvOchiq && saving && (
        <AppModal actionRail={false} className="bg-slate-950/60 backdrop-blur-md">
          <section role="dialog" aria-modal="true" aria-label={t("doimiySotuv.creating")} aria-busy="true" className="flex min-h-64 w-full max-w-lg flex-col items-center justify-center gap-4 rounded-3xl bg-white px-8 py-10 text-center shadow-2xl">
            <LoaderCircle size={36} className="animate-spin text-gold-500" />
            <p className="text-lg font-bold text-slate-900">{t("doimiySotuv.creating")}</p>
            {doimiySotuvAmali !== "qoralama" && <p className="text-sm text-slate-500">{t("doimiySotuv.creatingHint")}</p>}
          </section>
        </AppModal>
      )}
      {doimiySotuvOchiq && !saving && tanlanganSotuv && doimiySotuvAmali !== "qoralama" && (
        <SotuvTafsilotlariModal
          // Navbatdagi keyingi qoralama ochilganda oyna qaytadan yaratiladi: tanlangan amal (to'lov/chiqarish) yana avtomatik ochiladi.
          key={tanlanganSotuv.id}
          sotuv={tanlanganSotuv}
          boshlangichAmal={doimiySotuvAmali}
          posAmallari
          qoldiqlar={savdoQoldiqlar}
          xodimlar={savdoXodimlar}
          amalBajarilmoqda={amalBajarilmoqda}
          onYopish={doimiySotuvniYopish}
          onYangilash={sotuvniYangilash}
          onTolovQoshish={sotuvgaTolovQoshish}
          onOmbordanChiqarildi={ombordanChiqarildi}
          onTasdiqlash={async (sotuvId) => {
            if (await sotuvniTasdiqlash(sotuvId)) {
              setQoldiqYangilash((n) => n + 1);
              doimiySotuvniYopish();
              setMessage({ type: "success", text: t("doimiySotuv.confirmed") });
            }
          }}
          onBekorQilish={(sotuvId) => void doimiySotuvniBekorQilish(sotuvId)}
        />
      )}
      {doimiySotuvOchiq && savdoXatoligi && (
        <div
          role="alert"
          className="fixed left-1/2 top-4 z-[100200] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-2xl"
        >
          <span>{savdoXatoligi}</span>
          <button type="button" onClick={xatolikniTozalash} aria-label={t("cart.close")} className="shrink-0 rounded-lg p-1 hover:bg-white/20">
            <X size={16} />
          </button>
        </div>
      )}
      {tolovModalOchiq && (
        <AppModal className="bg-slate-950/60 backdrop-blur-md">
          <section onKeyDown={(event) => { if (enterTolovniTasdiqlaydimi(event, { mumkin: tolovYaroqli, band: saving })) { event.preventDefault(); void tolovniTasdiqlash(); } }} className="max-h-[94dvh] w-full max-w-6xl overflow-y-auto rounded-[38px] border border-gold-100 bg-gradient-to-br from-[#F8FAFC] via-white to-[#E8EEF7] shadow-[0_35px_120px_rgba(15,23,42,.38)]">
            <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gold-100 bg-white/85 px-9 py-7 backdrop-blur-xl">
              <div><p className="text-xs font-black uppercase tracking-[.22em] text-gold-500">{t("paymentModal.eyebrow")}</p><h2 className="mt-1 text-2xl font-black text-slate-950">{t("paymentModal.title")}</h2><p className="mt-1 text-sm font-semibold text-slate-400">{t("paymentModal.subtitle")}</p></div>
              <button aria-label={t("common:actions.close")} type="button" onClick={() => setTolovModalOchiq(false)} disabled={saving} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-sm ring-1 ring-gold-100 hover:bg-gold-500 hover:text-white disabled:opacity-50"><X size={20}/></button>
            </header>

            <div className="grid gap-8 p-9 lg:grid-cols-[minmax(0,1fr)_400px]">
              <div>
                <div className="mb-4 flex items-center justify-between"><h3 className="font-black text-slate-900">{t("paymentModal.products")}</h3><span className="rounded-full bg-gold-50 px-3 py-1 text-xs font-black text-gold-600">{t("paymentModal.piecesCount", { count: cartPiecesCount })}</span></div>
                {new Set(cart.map((item) => item.warehouseId || warehouseId)).size > 1 && (
                  <p className="mb-3 rounded-2xl bg-gold-50 px-4 py-3 text-xs font-bold leading-5 text-gold-700">
                    {t("paymentModal.multiWarehouseNote", { count: new Set(cart.map((item) => item.warehouseId || warehouseId)).size })}
                  </p>
                )}
                <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
                  {cart.map((item) => <article key={item.id} className="flex items-center justify-between gap-5 rounded-[24px] border border-gold-100 bg-white p-5 shadow-[0_12px_35px_rgba(37,99,235,.07)]"><div className="min-w-0"><p className="truncate text-base font-black text-slate-900">{item.nom}</p><p className="mt-1.5 text-sm font-semibold text-slate-400">{item.soni} × {formatSumma(item.narx)} · {item.warehouseName || t("paymentModal.selectedWarehouseFallback")}</p></div><p className="shrink-0 text-base font-black text-gold-600">{formatSumma(item.soni * item.narx)}</p></article>)}
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3 text-sm"><Summary label={t("customer.subtotal")} value={formatSumma(total + ustama)}/><Summary label={t("customer.totalDiscount")} value={formatSumma(jamiChegirma)}/><Summary label={t("paymentModal.payable")} value={formatSumma(payableTotal)} accent/></div>
              </div>

              <aside className="flex flex-col rounded-[30px] border border-gold-100 bg-white p-7 shadow-[0_18px_50px_rgba(37,99,235,.10)]">
                <div className="rounded-[24px] bg-[#F8FAFC] p-5 ring-1 ring-gold-100"><p className="text-xs font-black uppercase tracking-wide text-slate-400">{t("paymentModal.totalPayable")}</p><p className="mt-2 text-3xl font-black text-slate-950">{formatSumma(payableTotal)}</p><p className="mt-2 text-sm font-bold text-gold-500">{t("paymentModal.selected", { type: paymentType })}</p></div>
                <div role="radiogroup" aria-label={t("customer.choosePaymentType")} className="mt-5 flex flex-wrap gap-2">
                  {TOLOV_TEZKOR_TARTIBI.map((kalit, raqam) => {
                    const tur = paymentTypes.find((item) => item.kalit === kalit);
                    if (!tur) return null;
                    const tanlangan = paymentType === tur.label;
                    const rang = tolovRangi(tur.apiTuri);
                    return (
                      <button
                        key={kalit}
                        type="button"
                        role="radio"
                        aria-checked={tanlangan}
                        onClick={() => setPaymentType(tur.label)}
                        style={tanlangan ? { background: rang.fon, color: rang.matn, borderColor: rang.chegara } : undefined}
                        data-tolov-tanlangan={tanlangan ? "" : undefined}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${tanlangan ? "ring-2 ring-current/20" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
                      >
                        <kbd className="rounded bg-white/70 px-1 text-[10px] font-black text-slate-500 ring-1 ring-slate-200">{raqam + 1}</kbd>
                        {tur.label}
                      </button>
                    );
                  })}
                </div>
                <label className="mt-6 block"><span className="text-xs font-black uppercase tracking-wide text-slate-400">{t("paymentModal.acceptedAmount")}</span><div className="mt-2 flex h-16 items-center rounded-2xl border border-gold-200 bg-[#F8FAFC] px-5 focus-within:ring-4 focus-within:ring-gold-50"><SummaMaydoni value={tolovSummasi} onChange={setTolovSummasi} placeholder="0" className="min-w-0 flex-1 bg-transparent text-2xl font-black text-slate-900 outline-none"/><span className="text-sm font-black text-gold-500">{dollarSavat ? "$" : t("customer.currency")}</span></div></label>
                {dollarTolovMumkin && (
                  <div className="mt-4 rounded-2xl border border-gold-100 bg-white p-4">
                    <label className="block">
                      <span className="text-xs font-black uppercase tracking-wide text-slate-400">{t("paymentModal.dollarAmount")}</span>
                      <div className="mt-2 flex h-14 items-center rounded-2xl border border-gold-200 bg-[#F8FAFC] px-4 focus-within:ring-4 focus-within:ring-gold-50">
                        <SummaMaydoni value={dollarTolovi} onChange={dollarOzgardi} placeholder="0" className="min-w-0 flex-1 bg-transparent text-xl font-black text-slate-900 outline-none" />
                        <span className="text-sm font-black text-gold-500">$</span>
                      </div>
                    </label>
                    <p className="mt-2 text-[11px] font-semibold text-slate-400">{t("paymentModal.rateLine", { kurs: kurs.toLocaleString("uz-UZ", { maximumFractionDigits: 2 }) })}</p>
                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-500">
                      <input type="checkbox" checked={qaytimYaxlitlash} onChange={(e) => setQaytimYaxlitlash(e.target.checked)} className="h-4 w-4 accent-gold-500" />
                      {t("paymentModal.roundChange")}
                    </label>
                  </div>
                )}
                {(dollarTiyin > 0 || qaytim > 0) && (
                  <div className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-600">
                    {dollarTiyin > 0 && <div className="flex justify-between gap-3"><span>{t("paymentModal.dollarInSom")}</span><span>{somMatni(dollarSomda)}</span></div>}
                    <div className="flex justify-between gap-3"><span>{t("paymentModal.receivedTotal")}</span><span>{somMatni(qabulJami)}</span></div>
                    {qaytimBerish > 0 && <div className="flex justify-between gap-3 text-emerald-700"><span>{t(dollarSavat ? "paymentModal.changePlain" : "paymentModal.change")}</span><span>{somMatni(qaytimBerish)}</span></div>}
                    {qarzQoldi > 0 && <div className="flex justify-between gap-3 text-amber-700"><span>{t("paymentModal.debtLeft")}</span><span>{somMatni(qarzQoldi)}</span></div>}
                  </div>
                )}
                <div className="mt-4 flex gap-3"><button type="button" onClick={() => { setTolovSummasi(String(payableTotal)); setDollarTolovi(""); }} className="flex-1 rounded-2xl bg-gold-50 px-3 py-3 text-xs font-black text-gold-600">{t("paymentModal.fullAmount")}</button><button type="button" onClick={() => { setTolovSummasi(String(pul(payableTotal / 2))); setDollarTolovi(""); }} className="flex-1 rounded-2xl bg-slate-100 px-3 py-3 text-xs font-black text-slate-600">50%</button></div>
                {message?.type === "error" && <div className="mt-4 rounded-2xl border border-red-100 bg-red-50 p-3 text-xs font-bold leading-5 text-red-600">{message.text}</div>}
                <button type="button" onClick={() => void tolovniTasdiqlash()} disabled={saving || !tolovYaroqli} className="mt-auto flex w-full items-center justify-center gap-2 rounded-2xl bg-gold-500 px-5 py-4 text-sm font-black text-white shadow-lg shadow-gold-200 transition hover:bg-gold-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none">{saving && <LoaderCircle size={17} className="animate-spin"/>} {t("paymentModal.confirm")}</button>
              </aside>
            </div>
          </section>
        </AppModal>
      )}
      {kechiktirishOchiq && (
        <TasdiqlashOynasi
          ikonka={<Trash2 size={24} />}
          ohang="sariq"
          sarlavha={t("customer.postponeConfirm.title")}
          nom={t("customer.postponeConfirm.items", { count: cart.length })}
          tavsif={t("customer.postponeConfirm.description")}
          ortgaMatni={t("customer.postponeConfirm.no")}
          tasdiqMatni={t("customer.postponeConfirm.yes")}
          jarayonMatni={t("customer.postponeConfirm.yes")}
          onTasdiq={async () => { clearCart(); setKechiktirishOchiq(false); }}
          onYopish={() => setKechiktirishOchiq(false)}
        />
      )}
      {tahrirQatori && (
        <SavatchaMahsulotTahriri key={tahrirQatori.id} qator={tahrirQatori} onYopish={() => setTahrirQatori(null)} />
      )}
      {tezkorTugmalarOchiq && (
        <AppModal onClose={() => setTezkorTugmalarOchiq(false)} actionRail={false}>
          <section role="dialog" aria-modal="true" aria-label={t("keyboard.title")} data-tezkor-tugmalar className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-black text-slate-900">{t("keyboard.title")}</h2>
              <button type="button" onClick={() => setTezkorTugmalarOchiq(false)} aria-label={t("common:actions.close")} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <dl className="divide-y divide-slate-100 text-sm">
              {(t("keyboard.rows", { returnObjects: true }) as Array<[string, string]>).map(([tugma, tavsif]) => (
                <div key={tugma} className="flex items-center justify-between gap-4 py-2">
                  <dt><kbd className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700 ring-1 ring-slate-200">{tugma}</kbd></dt>
                  <dd className="text-right text-slate-600">{tavsif}</dd>
                </div>
              ))}
            </dl>
          </section>
        </AppModal>
      )}
    </div>
  );
}

function NarxQatori({ nom, qiymat, ajratilgan = false }: { nom: string; qiymat: string; ajratilgan?: boolean }) {
  return (
    <p className="flex min-w-0 items-baseline justify-between gap-2">
      <span className="shrink-0 text-slate-500">{nom}</span>
      <span className={`min-w-0 text-right tabular-nums [overflow-wrap:anywhere] ${ajratilgan ? "font-bold text-slate-900" : "font-semibold text-slate-700"}`}>{qiymat}</span>
    </p>
  );
}

function Summary({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return <div className={`rounded-2xl p-3 ${accent ? "bg-gold-500 text-white" : "bg-white text-slate-700 ring-1 ring-gold-100"}`}><p className={`text-[10px] font-black uppercase ${accent ? "text-white/70" : "text-slate-400"}`}>{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>;
}
