import { useInventorySettingsStore } from "@/store/inventorySettingsStore";
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type UIEvent } from "react";
import {
  BadgeCheck,
  Bell,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  ImageIcon,
  Link,
  LoaderCircle,
  Maximize2,
  MessageSquare,
  Minimize2,
  Package,
  PackageSearch,
  Percent,
  PenLine,
  Plus,
  Printer,
  RotateCcw,
  GripVertical,
  ScanLine,
  Send,
  Settings,
  Trash2,
  Upload,
  UserRound,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { useSotuvUstunTartibi } from "@/hooks/useSotuvUstunTartibi";
import { ustunShabloni, type SotuvUstuni } from "@/lib/sotuvUstunlari";
import { useUstunSudrash } from "./useUstunSudrash";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import AppModal from "@/Components/common/AppModal";
import HujjatSanasiMaydoni from "@/Components/common/HujjatSanasi";
import SummaMaydoni from "@/Components/common/SummaMaydoni";
import XatoliMaydon, { MaydonXatosi } from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import { xatoRamkasi, type XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import { bugungiToshkentKuni, kunMatni, yangiHujjatSanasi } from "@/lib/hujjatSanasi";
import { crmApi } from "@/api/crmApi";
import { mijozlarApi } from "@/api/partnersApi";
import { mijozlarniQarzBilanOlish, oxirgiKirimNarxlariniOlish } from "@/api/savdoApi";
import { useSavdoStore } from "@/store/savdoStore";
import XaridorModal from "@/Pages/XaridorUchot/XaridorModal";
import { kompaniyaniUiGa } from "@/Pages/XaridorUchot/backendAdapters";
import type { Xaridor } from "@/Pages/XaridorUchot/types";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { foydalanuvchiAdminmi } from "@/lib/roles";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import { ogohlantirishXabari } from "@/lib/toast";
import SotuvValyutaTanlovi from "./SotuvValyutaTanlovi";
import { qolKursMaydoni, qolKursniOqish } from "@/lib/qolKurs";
import { cn } from "@/lib/utils";
import NarxTuriTanlovi from "./NarxTuriTanlovi";
import SotuvKartalari, { SotuvJadvali, SotuvKartasi } from "./SotuvKartalari";
import { KorinishSozlash } from "./KorinishSozlashPaneli";
import { useQisqaSozlamasi } from "@/hooks/useQisqaSozlamasi";
import type { QisqaKarta, QisqaMatn } from "@/lib/qisqaKorinish";
import { mijozgaMosSotuvNomi, sotuvNomiIzohi } from "@/lib/sotuvNomi";
import {
  qoralamaFormasi,
  qoralamaOzgarishlari,
  qoralamaPatch,
  qoralamaQatoriniOgirish,
  qoralamaQatorlari,
  qoralamaQatorTanasi,
  sotuvMasulTafsiloti,
  suzishQadami,
  type QoralamaHolati,
  type QoralamaQatori,
} from "@/lib/qoralamaUmumiyTahrir";
import { yaratishValyutasi } from "@/lib/mijozValyutasi";
import { useValyutaStore } from "@/lib/valyuta";
import { rejimValyutasi } from "@/api/valyutaApi";
import type {
  MijozTanlovi,
  OmborTanlovi,
  OxirgiKirimNarxi,
  QoldiqTanlovi,
  Sotuv,
  SotuvNarxTuri,
  SotuvYaratishMalumoti,
  XodimTanlovi,
} from "@/types/savdo";
import {
  chegirmaFoizi,
  chegirmaSummasi,
  kiritilganNarx,
  NARX_TURLARI_TARTIBI,
  narxSotuvValyutasida,
  qatorNarxTuri,
  turNarxi,
  ustamaliNarx,
  yuboriladiganQator,
  type ChegirmaTuri,
} from "@/lib/savdoNarxlari";
import {
  asosiyMiqdor,
  birlikTopish,
  miqdorYaroqlimi,
  qoldiqMatni,
  shtrixBirligi,
  sotuvBirliklari,
  type TovarBirligi,
} from "@/lib/kopBirlik";
import { birlikBoyichaMiqdor, birlikMiqdoriMatni, type BirlikMiqdori } from "@/lib/miqdorBirliklari";
import { useSavdoSozlamalariStore } from "@/store/savdoSozlamalariStore";
import { pulniFormatlash, sotuvJadvalId } from "./savdoYordamchilari";
import QoralamaFaoliyatlari from "./QoralamaFaoliyatlari";
import SavdoSelect, { type SavdoSelectOption } from "./SavdoSelect";
import ObyektTanlovi from "./ObyektTanlovi";
import { useMijozObyektlari } from "@/hooks/useMijozObyektlari";
import { obyektMaydoni, yagonaFaolObyekt } from "@/lib/sotuvObyekti";
import { asosiyValyuta, valyutaYokiAsosiy } from "@/lib/asosiyValyuta";
import { mijozMosmi } from "@/lib/mijozQidiruvi";
import { qoldiqYetmaydimi } from "@/lib/qoralamaQoldigi";
import KatalogOynasi from "./KatalogOynasi";
import { katalogniQatorlargaQoshish, type KatalogTanlovi } from "./katalogTanlovi";
import {
  aralashmi,
  chegirmaSoni,
  chegirmaUlushBilan,
  faolUmumiyFoiz,
  faolUmumiySumma,
  foizChegarasi,
  qatorgaUmumiyFoiz,
  summaUlushlari,
  tannarxdanArzonmi,
  umumiyChegirmaniTozalash,
  umumiyFoizniQollash,
  type UmumiyChegirma,
  type UmumiyChegirmaTuri,
} from "@/lib/umumiyChegirma";

type YangiSotuvModalProps = {
  variant?: "sale" | "draft";
  omborlar: OmborTanlovi[];
  mijozlar: MijozTanlovi[];
  mijozKompaniyalari: MijozTanlovi[];
  xodimlar: XodimTanlovi[];
  qoldiqlar: QoldiqTanlovi[];
  amalBajarilmoqda: boolean;
  onOmborTanlash: (omborId: string) => void;
  onSaqlash?: (malumot: SotuvYaratishMalumoti) => Promise<boolean>;
  // Tahrirlash rejimi: oyna shu qoralama qiymatlari bilan ochiladi va PATCH bilan saqlaydi. Maydonlar, tartib va matnlar yaratish bilan bir xil.
  tahrir?: {
    sotuv: Sotuv;
    onYangilash: (sotuvId: string, malumot: Partial<SotuvYaratishMalumoti>) => Promise<boolean>;
  };
  onYopish: () => void;
};

type MahsulotQatori = QoralamaQatori;

const ASL_NARX_FORMATI = new Intl.NumberFormat("uz-UZ", { maximumFractionDigits: 20 });

function aslValyutadagiSumma(summa: string, valyuta: "UZS" | "USD") {
  return `${ASL_NARX_FORMATI.format(Number(summa))} ${valyuta}`;
}

function bosQator(priceType: SotuvNarxTuri): MahsulotQatori {
  return { modificationId: "", qoldiqKaliti: "", quantity: "1", price: "", discount: "", priceType, discountTuri: "sum", discountFoiz: "", birlikId: "", ustama: "" };
}

// Bir dona narxi (sotuv valyutasida): katalog narxi + ustama.
function qatorBirNarxi(mahsulot: MahsulotQatori) {
  return ustamaliNarx(raqamgaAylantirish(mahsulot.price), raqamgaAylantirish(mahsulot.ustama));
}

// Qatordagi chegirma summasi (sotuv valyutasida): foizda kiritilgan bo'lsa qator jamidan hisoblanadi; qator jamidan oshmaydi.
function qatorChegirmasi(mahsulot: MahsulotQatori) {
  return chegirmaSummasi({
    miqdor: raqamgaAylantirish(mahsulot.quantity),
    narx: qatorBirNarxi(mahsulot),
    tur: mahsulot.discountTuri,
    summa: raqamgaAylantirish(mahsulot.discount),
    foiz: raqamgaAylantirish(mahsulot.discountFoiz),
  });
}

// Backendga ketadigan qator: mahsulot tanlangan va miqdori musbat (bo'sh qatorlar tanaga kirmaydi).
function tanagaKiradimi(mahsulot: MahsulotQatori) {
  return Boolean(mahsulot.modificationId) && raqamgaAylantirish(mahsulot.quantity) > 0 && raqamgaAylantirish(mahsulot.price) >= 0;
}

// Bir valyutali rejimda yuboriladigan qatorning bir dona narxi (ustama bilan) 0: sotuvga ketmaydi. Ikki valyutali rejimda (yagona null) —
// avvalgidek tekshirilmaydi (faqat sotuv jami 0 dan katta bo'lishi kerak).
function qatorNarxiYoqmi(mahsulot: MahsulotQatori, yagona: "UZS" | "USD" | null) {
  return Boolean(yagona) && tanagaKiradimi(mahsulot) && !(qatorBirNarxi(mahsulot) > 0);
}

// Server xatosini forma maydoniga bog'lash: validatsiya maydoni, xato kodining oxirgi qismi yoki xabardagi so'z bo'yicha.
// Xabar so'zlarida birinchi mos qoida olinadi: aniqroq (qoldiq, kompaniya) qoidalar oldinda.
const SOTUV_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  // Obyekt xatolari (not_found, archived, required...) kod bo'yicha obyekt maydoniga: xabardagi "mijoz" so'zi mijoz maydoniga adashtirmasin.
  obyektId: { maydonlar: ["obyektId"], toliqKodlar: ["errors.obyekt."] },
  items: { maydonlar: ["items"], kodlar: ["stock", "item", "product", "modification", "quantity"], sozlar: ["qoldiq", "yetarli emas", "остат", "недостаточно", "mahsulot", "товар"] },
  warehouseId: { maydonlar: ["warehouseId"], kodlar: ["warehouse"], sozlar: ["ombor", "warehouse", "склад"] },
  clientCompanyId: { maydonlar: ["clientCompanyId"], kodlar: ["company"], sozlar: ["kompaniya", "company", "компани"] },
  customerId: { maydonlar: ["customerId"], kodlar: ["customer"], sozlar: ["mijoz", "customer", "клиент", "покупател"] },
  currency: { maydonlar: ["currency", "exchangeRate"], kodlar: ["currency", "exchange_rate", "rate_needs_dollars", "rate_not_allowed"], sozlar: ["valyuta", "kurs", "валют", "курс"] },
  date: { maydonlar: ["date"], kodlar: ["period", "date"], sozlar: ["sanasi", "davr", "период", "дата"] },
  walkInCustomerPhone: { maydonlar: ["walkInCustomerPhone"], kodlar: ["phone"], sozlar: ["telefon", "телефон"] },
  walkInCustomerName: { maydonlar: ["walkInCustomerName"] },
  note: { maydonlar: ["note"], kodlar: ["note"], sozlar: ["izoh", "примечан", "коммент"] },
  assigneeId: { maydonlar: ["assigneeId", "responsibleId"], kodlar: ["assignee", "responsible"], sozlar: ["mas'ul", "ответствен"] },
};

// Server qator xatosi (`items.N.quantity`) yuborilgan tanadagi tartib bo'yicha keladi: bo'sh qatorlar tanaga kirmaydi, shuning uchun N
// ko'rinadigan qator tartibidan farq qilishi mumkin. Har bir yuborilgan qator uchun "items.<tana>.*" → "items.<ko'rinish>.*" qoidasi
// tuziladi (`indekslar[tana] = ko'rinish`); forma xatolari doim ko'rinadigan qator tartibida saqlanadi.
function qatorXatoQoidalari(indekslar: number[]) {
  const qoidalar: Record<string, XatoMaydonQoidasi> = {};
  indekslar.forEach((korinish, tana) => {
    const t = `items.${tana}`;
    const k = `items.${korinish}`;
    qoidalar[k] = { maydonlar: [t, `${t}.currency`] };
    qoidalar[`${k}.modificationId`] = { maydonlar: [`${t}.modificationId`] };
    qoidalar[`${k}.quantity`] = { maydonlar: [`${t}.quantity`, `${t}.unitId`] };
    qoidalar[`${k}.price`] = { maydonlar: [`${t}.price`, `${t}.priceType`] };
    qoidalar[`${k}.discount`] = { maydonlar: [`${t}.discount`, `${t}.discountPercent`] };
  });
  return qoidalar;
}

const faoliyatTablar = ["Ish", "Izoh", "Xabar", "Vazifa", "Uchrashuv"];

const faoliyatTabIkonkalari: Record<string, typeof CalendarCheck> = {
  Ish: CalendarCheck,
  Izoh: MessageSquare,
  Xabar: Send,
  Vazifa: ClipboardCheck,
  Uchrashuv: Users,
};

const faoliyatTabKalitlari: Record<string, string> = {
  Ish: "activityTabs.work",
  Izoh: "activityTabs.comment",
  Xabar: "activityTabs.message",
  Vazifa: "activityTabs.task",
  Uchrashuv: "activityTabs.meeting",
};

const faoliyatMatnlari: Record<string, { title: string; placeholder: string }> = {
  Ish: {
    title: "activityContent.work.title",
    placeholder: "activityContent.work.placeholder",
  },
  Izoh: {
    title: "activityContent.comment.title",
    placeholder: "activityContent.comment.placeholder",
  },
  Xabar: {
    title: "activityContent.message.title",
    placeholder: "activityContent.message.placeholder",
  },
  Vazifa: {
    title: "activityContent.task.title",
    placeholder: "activityContent.task.placeholder",
  },
  Uchrashuv: {
    title: "activityContent.meeting.title",
    placeholder: "activityContent.meeting.placeholder",
  },
};

const bosqichKodlari = [
  { value: "Yangi", labelKey: "stages.new" },
  { value: "Hujjat tayyorlash", labelKey: "stages.preparingDocument" },
  { value: "Oldindan to'lov hisobi", labelKey: "stages.prepaymentInvoice" },
  { value: "Ish jarayonida", labelKey: "stages.inProgress" },
  { value: "Yakuniy hisob", labelKey: "stages.finalInvoice" },
  { value: "Sotuv muvaffaqiyatli", labelKey: "stages.saleSuccessful" },
  { value: "Sotuv bekor bo'ldi", labelKey: "stages.saleCancelled" },
  { value: "Bekor sababini tahlil qilish", labelKey: "stages.cancelReasonAnalysis" },
];

const valyutaKodlari = [
  { value: "UZS", labelKey: "currencies.uzs" },
  { value: "USD", labelKey: "currencies.usd" },
];

// Yangi savdoda kassir o'zi segmentda tanlagan oxirgi valyuta (sessionStorage: shu brauzer oynasida, sahifa yangilansa ham).
// Mijoz valyutasi yoki rejim tufayli avtomatik o'tish eslab qolinmaydi (keyingi donalik savdo dollarda ochilib qolmasin). Dollar faqat ikki valyutali
// rejimda va kurs bor bo'lsa tiklanadi (aks holda dollarda sotib bo'lmaydi). Storage yopiq bo'lsa — eslanmaydi.
const VALYUTA_KALITI = "yepost:yangi-sotuv-valyutasi";
function eslanganValyuta(): "UZS" | "USD" | null {
  try {
    const qiymat = sessionStorage.getItem(VALYUTA_KALITI);
    if (qiymat === "UZS") return "UZS";
    const holat = useValyutaStore.getState();
    return qiymat === "USD" && holat.rejimYoniq && holat.kursBor && holat.kurs > 0 ? "USD" : null;
  } catch {
    return null;
  }
}
function valyutaniEslash(valyuta: "UZS" | "USD") {
  try { sessionStorage.setItem(VALYUTA_KALITI, valyuta); } catch { /* eslanmaydi */ }
}

function bugungiSana() {
  return bugungiToshkentKuni();
}

// Toshkent kunidan 7 kun keyin (kun arifmetikasi UTC'da, vaqt mintaqasi siljitmaydi).
function kelasiHafta() {
  const [yil, oy, kun] = bugungiToshkentKuni().split("-").map(Number);
  return new Date(Date.UTC(yil, oy - 1, kun + 7)).toISOString().slice(0, 10);
}

function faoliyatSanasiMatni(dateValue: string, timeValue: string, t: TFunction) {
  const parsed = new Date(`${dateValue || bugungiSana()}T${timeValue || "00:00"}`);

  if (Number.isNaN(parsed.getTime())) {
    return t("activity.defaultDateTime");
  }

  const sanaMatni =
    dateValue === bugungiSana()
      ? t("activity.today")
      : new Intl.DateTimeFormat(t("common:dateLocale"), {
          weekday: "short",
          day: "numeric",
          month: "short",
        }).format(parsed);

  return t("activity.dateAtTime", { date: sanaMatni, time: timeValue || "15:00" });
}

function qoldiqNomi(qoldiq: QoldiqTanlovi, t: TFunction) {
  const productName = qoldiq.modification?.product?.name;
  const variantName = qoldiq.modification?.name;

  if (productName && variantName && variantName !== "Asosiy variant") {
    return `${productName} - ${variantName}`;
  }

  return (
    productName ||
    variantName ||
    qoldiq.modification?.barcode ||
    qoldiq.modification?.article ||
    t("common.unknownProduct")
  );
}

function qoldiqMiqdori(qoldiq?: QoldiqTanlovi) {
  return Number(qoldiq?.quantity ?? qoldiq?.balance ?? 0);
}

function qoldiqBirligi(qoldiq: QoldiqTanlovi | undefined, t: TFunction) {
  return qoldiq?.modification?.product?.name ? t("common.unit") : t("common.unit");
}

function qoldiqNarxi(qoldiq?: QoldiqTanlovi) {
  return (
    qoldiq?.sellingPrice ??
    qoldiq?.price ??
    qoldiq?.modification?.price?.sellingPrice ??
    qoldiq?.modification?.price?.retailPrice ??
    0
  );
}

// Dollarda narxlangan mahsulot: asl narx ($100). Sotuvga baribir so'mdagi narx (bugungi kurs bo'yicha) qo'yiladi.
// toLocaleString("uz-UZ", { maximumFractionDigits: 2 }) bilan aynan bir xil, lekin formatlovchi bir marta yaratiladi:
// katalog ro'yxatida har dollar tovar uchun chaqiriladi (parametrli toLocaleString har safar yangisini yaratadi).
const USD_FORMATI = new Intl.NumberFormat("uz-UZ", { maximumFractionDigits: 2 });
function dollarNarxi(valyuta?: QoldiqTanlovi["valyuta"]) {
  return valyuta ? `$${USD_FORMATI.format(valyuta.asl)}` : "";
}

// localeCompare(x, "uz") bilan bir xil tartib, har taqqoslashda yangi Intl obyekti yaratilmaydi.
const UZ_TARTIBI = new Intl.Collator("uz");

// Dollarda narxlangan mahsulotning so'mdagi narxi yo'q (kurs kiritilmagan): so'mda sotib bo'lmaydi. "Faqat dollar" rejimida bu muhim emas —
// sotuv dollarda va dollar narxi o'girilmasdan ishlatiladi.
function dollarKursYoq(qoldiq: QoldiqTanlovi, yagona: "UZS" | "USD" | null) {
  return qoldiq.valyuta?.currency === "USD" && qoldiq.valyuta.uzs === null && yagona !== "USD";
}

// Narx turlari sozlamasi (Sozlamalar → Sotuv): yoqilganlari tanlanadi; sozlama noma'lum bo'lsa chakana va ulgurji ochiq (tannarx — faqat yoqilgan bo'lsa).
function narxTuriRuxsati(sozlama: readonly SotuvNarxTuri[] | null | undefined) {
  return (tur: SotuvNarxTuri) => (sozlama ? sozlama.includes(tur) : tur !== "COST");
}

// Bir valyutali rejimda kurs yo'q: boshqa valyutada narxlangan tovarni rejim valyutasiga o'girib bo'lmaydi (masalan "Faqat dollar"da
// so'mdagi narx $0 bo'lib qolardi). Ruxsat etilgan narx turlaridan kamida birida narx bor-u, birortasi ham rejim valyutasida musbat
// chiqmasa — tovar sotuvga qo'shilmaydi. Narxi umuman yo'q tovar bunga kirmaydi (avvalgidek). Ikki valyutali rejimda (yagona null) yoki
// kurs bo'lsa doim false.
function rejimdaKursYoq(qoldiq: QoldiqTanlovi, yagona: "UZS" | "USD" | null, kurs: number, ruxsat: (tur: SotuvNarxTuri) => boolean) {
  if (!yagona || kurs > 0) return false;
  const narxlar = NARX_TURLARI_TARTIBI.filter(ruxsat)
    .map((tur) => turNarxi(qoldiq, tur, kurs))
    .filter((narx): narx is NonNullable<typeof narx> => narx !== null);
  return narxlar.length > 0 && narxlar.every((narx) => !(narxSotuvValyutasida(narx, yagona, kurs) > 0));
}

// Bloklangan tovar narxi o'z valyutasida (o'girilmagan): ruxsat etilgan birinchi narx turi bo'yicha.
function blokNarxMatni(qoldiq: QoldiqTanlovi, kurs: number, ruxsat: (tur: SotuvNarxTuri) => boolean) {
  const narx = NARX_TURLARI_TARTIBI.filter(ruxsat)
    .map((tur) => turNarxi(qoldiq, tur, kurs))
    .find((item) => item !== null);
  return narx ? pulniFormatlash(narx.asl, narx.valyuta) : "";
}

// Qator narx turi: bir valyutali rejimda kurs yo'q bo'lsa avval rejim valyutasida musbat narxi bor tur tanlanadi (boshqa valyutadagi
// narx o'girilmay 0 bo'lib qolmasin); bunday tur bo'lmasa yoki ikki valyutali rejimda — avvalgidek `qatorNarxTuri`.
function sotiladiganNarxTuri(
  qoldiq: QoldiqTanlovi | undefined,
  soralgan: SotuvNarxTuri,
  ruxsat: (tur: SotuvNarxTuri) => boolean,
  kurs: number,
  yagona: "UZS" | "USD" | null
) {
  if (qoldiq && yagona && !(kurs > 0)) {
    const musbat = (tur: SotuvNarxTuri) => ruxsat(tur) && narxSotuvValyutasida(turNarxi(qoldiq, tur, kurs), yagona, kurs) > 0;
    const tur = qatorNarxTuri(qoldiq, soralgan, musbat, kurs);
    if (tur) return tur;
  }
  return qatorNarxTuri(qoldiq, soralgan, ruxsat, kurs);
}

// Mahsulot narxi sotuv valyutasida. So'mda: katalogdagi so'mdagi narx. Dollarda: dollarda narxlangan mahsulot o'z dollar narxida,
// so'mda narxlangan mahsulot esa bugungi kurs bo'yicha o'girilgan (sentgacha yaxlitlangan) narxda.
// Tanlangan narx turi (tan narx / chakana / ulgurji) bo'yicha; narx yo'q bo'lsa 0.
function qoldiqNarxiValyutada(qoldiq: QoldiqTanlovi | undefined, valyuta: "UZS" | "USD", kurs: number, tur: SotuvNarxTuri = "RETAIL", birlik?: TovarBirligi) {
  const donaNarxi = narxSotuvValyutasida(turNarxi(qoldiq, tur, kurs), valyuta, kurs);
  return asosiyMiqdor(birlik, donaNarxi);
}

function qoldiqKaliti(qoldiq: Pick<QoldiqTanlovi, "modificationId" | "warehouseId">) {
  return qoldiq.warehouseId ? `${qoldiq.modificationId}::${qoldiq.warehouseId}` : qoldiq.modificationId;
}

function raqamgaAylantirish(value: string) {
  if (!value.trim()) return 0;
  const number = Number(value.replace(/[^\d.]/g, ""));
  return Number.isFinite(number) ? number : 0;
}

function mijozKorinishi(mijoz: MijozTanlovi | undefined, t: TFunction) {
  return (
    [mijoz?.firstName, mijoz?.lastName].filter(Boolean).join(" ") ||
    mijoz?.fullName ||
    mijoz?.name ||
    mijoz?.id ||
    t("common.client")
  );
}

function mijozKompaniyaId(mijoz?: MijozTanlovi) {
  return mijoz?.companyId || mijoz?.company?.id || "";
}

function kompaniyaNomi(kompaniya?: MijozTanlovi) {
  return kompaniya?.name || kompaniya?.fullName || kompaniya?.id || "";
}

function xodimNomi(xodim: XodimTanlovi | undefined, t: TFunction) {
  return xodim?.fullName || xodim?.name || xodim?.username || xodim?.email || xodim?.id || t("common.employee");
}

function xodimBoshHarflari(xodim: XodimTanlovi | undefined, t: TFunction) {
  const nom = xodimNomi(xodim, t);
  const qismlar = nom.split(/\s+/).filter(Boolean);
  return qismlar
    .slice(0, 2)
    .map((qism) => qism[0])
    .join("")
    .toUpperCase();
}

export default function YangiSotuvModal({
  variant = "sale",
  omborlar,
  mijozlar,
  mijozKompaniyalari,
  xodimlar,
  qoldiqlar,
  amalBajarilmoqda,
  onOmborTanlash,
  onSaqlash,
  tahrir,
  onYopish,
}: YangiSotuvModalProps) {
  const { t } = useTranslation("savdo_yangi");
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);
  const foydalanuvchiKaliti = joriyProfil ? `${joriyProfil.workspaceId ?? ""}:${joriyProfil.id}` : "";
  const canSellNegative = useInventorySettingsStore((s) => s.canSellNegative);
  // Tahrirlash rejimida saqlangan qiymatlar (nom, bosqich, sanalar va izoh sotuv `note`idan o'qiladi).
  const [asl] = useState(() => (tahrir ? qoralamaFormasi(tahrir.sotuv) : null));
  const [warehouseId, setWarehouseId] = useState(asl?.warehouseId ?? "");
  const [customerId, setCustomerId] = useState(asl?.customerId ?? "");
  // Mijoz obyekti (qurilish joyi): faqat mijozning faol obyekti bo'lsa ko'rinadi; mijoz almashsa tozalanadi. Qoralama obyektsiz ham
  // saqlanadi (tasdiqlashda majburiy). Yangi sotuvda yagona faol obyekt o'zi tanlanadi.
  const [obyektTanlovi, setObyektTanlovi] = useState(asl?.obyektId ?? "");
  const mijozObyektlari = useMijozObyektlari(customerId || null);
  const faolObyektlar = mijozObyektlari?.faolObyektlar ?? [];
  const obyektId = customerId ? obyektTanlovi || (tahrir ? "" : yagonaFaolObyekt(faolObyektlar)) : "";
  const saqlanganObyekt = tahrir?.sotuv.obyekt ?? (asl?.obyektId ? { id: asl.obyektId, name: "" } : null);
  const [mijozQoshishOchiq, setMijozQoshishOchiq] = useState(false);
  // "+ Mijoz qo'shish" bosilganda Kontakt qidiruvidagi matn: "Yangi xaridor" oynasi shu matn bilan to'ladi; bekor qilinsa Kontakt
  // ro'yxati shu matn bilan qayta ochiladi.
  const [mijozQidiruvMatni, setMijozQidiruvMatni] = useState("");
  const [kontaktOchishSorovi, setKontaktOchishSorovi] = useState(0);
  // "Katalog" oynasi: kategoriya bo'yicha ko'rib, bir nechta tovarni miqdori bilan birdan qo'shish.
  const [katalogOchiq, setKatalogOchiq] = useState(false);
  const [qoshilganMijozlar, setQoshilganMijozlar] = useState<MijozTanlovi[]>([]);
  const [qarzliRoyxat, setQarzliRoyxat] = useState<{ egasi: string; items: MijozTanlovi[] } | null>(null);
  const mijozSaqlanmoqda = useRef(false);

  useEffect(() => {
    if (!foydalanuvchiKaliti) return;
    const controller = new AbortController();
    mijozlarniQarzBilanOlish(controller.signal).then((items) => {
      if (!controller.signal.aborted) setQarzliRoyxat({ egasi: foydalanuvchiKaliti, items });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [foydalanuvchiKaliti]);

  const barchaMijozlar = useMemo(() => {
    const boyicha = new Map(mijozlar.map((mijoz) => [mijoz.id, mijoz]));
    for (const mijoz of qoshilganMijozlar) boyicha.set(mijoz.id, { ...mijoz, ...boyicha.get(mijoz.id) });
    for (const mijoz of qarzliRoyxat?.egasi === foydalanuvchiKaliti ? qarzliRoyxat.items : []) {
      const mavjud = boyicha.get(mijoz.id);
      boyicha.set(mijoz.id, mavjud ? { ...mavjud, debt: mijoz.debt } : mijoz);
    }
    return [...boyicha.values()];
  }, [mijozlar, qoshilganMijozlar, qarzliRoyxat, foydalanuvchiKaliti]);
  // Kontakt qidiruvi: kirill ↔ lotin bir xil ("жам" → JAMSHID) va telefon raqami qismi bo'yicha ("77777").
  const mijozQidiruvMosligi = useMemo(() => {
    const boyicha = new Map(barchaMijozlar.map((mijoz) => [mijoz.id, mijoz]));
    return (option: SavdoSelectOption, soz: string) => {
      const mijoz = boyicha.get(option.value);
      const nomlar = [option.searchLabel ?? (typeof option.label === "string" ? option.label : ""), mijoz?.firstName, mijoz?.lastName, mijoz?.fullName, mijoz?.name, mijoz?.email, mijoz?.address];
      return mijozMosmi(nomlar, mijoz?.phone, soz);
    };
  }, [barchaMijozlar]);
  const [clientCompanyId, setClientCompanyId] = useState(asl?.clientCompanyId ?? "");
  const [responsibleId, setResponsibleId] = useState("");
  // Sotuv sanasi: bugun yoki o'tgan kun (kelajak yo'q); o'tgan kun tanlansa backend hujjatni shu kunning oxirida yozadi.
  const [hujjatSanasi, setHujjatSanasi] = useState(() => asl?.date || bugungiToshkentKuni());
  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  useEffect(() => {
    // Sotuvning mas'ul xodimi har doim tizimga real kirgan foydalanuvchining
    // o'zi bo'lishi kerak (masalan, direktor kirsa - direktor, admin kirsa - admin).
    if (joriyProfil?.id) setResponsibleId(joriyProfil.id);
  }, [joriyProfil]);
  const [sotuvNomi, setSotuvNomi] = useState(asl?.nom ?? "");
  const [bosqich, setBosqich] = useState(asl?.bosqich || "Yangi");
  // Bir valyutali rejimda (Faqat so'm / Faqat dollar) sotuv valyutasi doim rejim valyutasi: tanlov yashirin, kurs so'ralmaydi.
  const yagona = useValyutaStore((holat) => (holat.rejimYoniq ? null : rejimValyutasi(holat.rejim)));
  // Rejim backenddan o'qilganmi: o'qilguncha store boshlang'ich holati ("Faqat so'm") ikki valyutali do'kondagi dollar qoralamani
  // o'zgartirib yoki to'xtatib qo'ymasin (o'tkazish va bloklash faqat haqiqiy rejim bo'yicha).
  const rejimYuklandi = useValyutaStore((holat) => holat.yuklandi);
  // Yangi savdo: oxirgi tanlangan valyuta (sahifa yangilansa ham shu brauzer oynasida eslab qolinadi — TZ 8).
  const [valyuta, setValyuta] = useState(asl?.currency ?? yagona ?? eslanganValyuta() ?? asosiyValyuta());
  // Do'konning asosiy valyutasi: boshqa valyutada sotilsa kurs va jami ostida asosiy valyutadagi ekvivalent ko'rsatiladi.
  const asosiyVal: "UZS" | "USD" = useValyutaStore((holat) => (holat.asosiyValyuta === "USD" ? "USD" : "UZS"));
  const [walkInNomi, setWalkInNomi] = useState(asl?.walkInCustomerName ?? "");
  const [walkInTelefon, setWalkInTelefon] = useState(asl?.walkInCustomerPhone ?? "");
  // Dollarda sotuv faqat valyuta rejimi yoqilgan va bugungi kurs kiritilgan bo'lsa mumkin (backend tasdiqlashda shu kurs bilan o'giradi).
  // "Faqat dollar" rejimida esa kurs talab qilinmaydi: dollar narxlar o'girilmasdan ishlatiladi.
  const kunlikKurs = useValyutaStore((holat) => holat.kurs);
  const sotuvVal: "UZS" | "USD" = valyuta === "USD" ? "USD" : "UZS";
  // Shu savdoning qo'lda kursi (04.12, ADMIN/DIREKTOR, ✏️): tahrirda saqlangani bilan boshlanadi. Dollarli savdoda formadagi barcha
  // o'girishlar (katalog narxi, ustama, ekvivalent) shu kursda — backend tasdiqlashda aynan shu kursni oladi. So'm savdosida yuborilmaydi
  // (400 rate_needs_dollars), shuning uchun u yerda kunlik kurs.
  const qolKursRuxsati = foydalanuvchiAdminmi(joriyProfil);
  const [aslQolKurs] = useState(() => (tahrir ? qolKursniOqish(tahrir.sotuv) : null));
  const [qolKurs, setQolKurs] = useState<number | null>(aslQolKurs);
  const qolKursFaol = sotuvVal === "USD" && qolKurs != null && qolKurs > 0 ? qolKurs : null;
  const kurs = qolKursFaol ?? kunlikKurs;
  const usdMumkin = useValyutaStore((holat) => holat.rejim === "USD_ONLY" || (holat.rejimYoniq && holat.kursBor && holat.kurs > 0));
  // Tahrirlashda saqlangan narxlar faqat haqiqiy (bugungi yoki qo'lda) kurs bilan o'giriladi.
  const kunlikAniqKurs = useValyutaStore((holat) => (holat.kursBor && holat.kurs > 0 ? holat.kurs : 0));
  const aniqKurs = qolKursFaol ?? kunlikAniqKurs;
  const [boshlanishSanasi, setBoshlanishSanasi] = useState(asl ? asl.boshlanish : bugungiSana());
  const [tugashSanasi, setTugashSanasi] = useState(asl ? asl.tugash : kelasiHafta());
  const [faolTab, setFaolTab] = useState("Ish");
  const [faoliyatSarlavha, setFaoliyatSarlavha] = useState("");
  const [faoliyatTafsilot, setFaoliyatTafsilot] = useState("");
  const [faoliyatSana, setFaoliyatSana] = useState(bugungiSana());
  const [faoliyatSoat, setFaoliyatSoat] = useState("15:00");
  const [faoliyatSaqlangan, setFaoliyatSaqlangan] = useState(false);
  const [faoliyatOchiq, setFaoliyatOchiq] = useState(false);
  const [sanaMenyuOchiq, setSanaMenyuOchiq] = useState(false);
  const [sotuvBackendgaSaqlandi, setSotuvBackendgaSaqlandi] = useState(false);
  // Qoldiq qatorlari kalit bo'yicha (Array.find bilan bir xil — birinchi mos yozuv): har qator har renderda bir necha marta
  // 6 000+ qatorni qayta ko'rib chiqmasligi uchun. saqlanganQatorlar() (useState boshlang'ich qiymati) dan OLDIN e'lon qilinishi shart.
  const qoldiqIndeksi = useMemo(() => {
    const aniq = new Map<string, QoldiqTanlovi>();
    const omborsiz = new Map<string, QoldiqTanlovi>();
    for (const item of qoldiqlar) {
      const kalit = qoldiqKaliti(item);
      if (typeof kalit === "string" && !aniq.has(kalit)) aniq.set(kalit, item);
      if (!item.warehouseId && typeof item.modificationId === "string" && !omborsiz.has(item.modificationId)) omborsiz.set(item.modificationId, item);
    }
    return { aniq, omborsiz };
  }, [qoldiqlar]);
  const saqlanganQatorlar = () => {
    if (!tahrir) return [];
    const aslVal = valyutaYokiAsosiy(asl?.currency);
    return qoralamaQatorlari(tahrir.sotuv, {
      warehouseId: asl?.warehouseId ?? "",
      sotuvVal: aslVal,
      kurs: aniqKurs,
      standartTur: "RETAIL",
      katalogNarxi: (item, tur) => {
        const qoldiq = qatorQoldigi(`${item.modificationId}::${asl?.warehouseId ?? ""}`);
        return qoldiqNarxiValyutada(qoldiq, aslVal, kurs, tur, birlikTopish(qoldiq?.birliklar, item.unitId));
      },
    });
  };
  const [mahsulotlar, setMahsulotlar] = useState<MahsulotQatori[]>(() => {
    const saqlangan = saqlanganQatorlar();
    return saqlangan.length ? saqlangan : [bosQator("RETAIL")];
  });
  const kirimNarxiEgasi = foydalanuvchiAdminmi(joriyProfil) ? foydalanuvchiKaliti : "";
  const kirimVariantlari = kirimNarxiEgasi
    ? [...new Set(mahsulotlar.map((qator) => qator.modificationId).filter(Boolean))].sort().join(",")
    : "";
  const [oxirgiKirimlar, setOxirgiKirimlar] = useState<{
    egasi: string;
    variantlar: string;
    narxlar: Map<string, OxirgiKirimNarxi>;
  } | null>(null);

  useEffect(() => {
    if (!kirimNarxiEgasi || !kirimVariantlari) return;
    const controller = new AbortController();
    oxirgiKirimNarxlariniOlish(kirimVariantlari.split(","), controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      setOxirgiKirimlar({ egasi: kirimNarxiEgasi, variantlar: kirimVariantlari, narxlar: new Map(items.map((item) => [item.modificationId, item])) });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [kirimNarxiEgasi, kirimVariantlari]);
  const joriyKirimNarxlari = oxirgiKirimlar?.egasi === kirimNarxiEgasi && oxirgiKirimlar.variantlar === kirimVariantlari
    ? oxirgiKirimlar.narxlar : null;
  // Maydon xatolari: kalit — backend maydon yo'li; qatorlar ko'rinadigan tartibda ("items.<ko'rinish>.quantity").
  const fx = useMaydonXatolari({
    ...SOTUV_XATO_QOIDALARI,
    ...qatorXatoQoidalari(mahsulotlar.flatMap((mahsulot, indeks) => (tanagaKiradimi(mahsulot) ? [indeks] : []))),
  });
  // SavdoSelect tugmasi (input emas): xato bo'lsa qizil ramka.
  const tugmaXatosi = (yol: string) => (fx.xato(yol) ? xatoRamkasi : "");
  // Narx turlari (Sozlamalar → Sotuv): yoqilganlari tanlanadi; sozlama noma'lum bo'lsa chakana va ulgurji ochiq (tannarx — faqat yoqilgan bo'lsa).
  const narxSozlamasi = useSavdoSozlamalariStore((holat) => holat.narxTurlari);
  const narxSozlamasiniYuklash = useSavdoSozlamalariStore((holat) => holat.yuklash);
  const [narxTuri, setNarxTuri] = useState<SotuvNarxTuri>(() => umumiyNarxTuri(mahsulotlar));
  // Umumiy birlik (masalan "Korobka"): hamma qatorga va keyin qo'shiladigan mahsulotlarga qo'yiladi — shu birligi bor tovarlarga;
  // "" — har tovar o'z asosiy birligida (dona, kg); null — tanlanmagan.
  const [umumiyBirlik, setUmumiyBirlik] = useState<string | null>(null);
  const [birlikXabari, setBirlikXabari] = useState("");
  // Ombordagi tovarlarning qo'shimcha sotuv birliklari (umumiy birlik variantlari uchun), unitId → nomi.
  const katalogBirliklari = useMemo(() => {
    const xarita = new Map<string, string>();
    for (const qoldiq of qoldiqlar) {
      for (const birlik of sotuvBirliklari(qoldiq.birliklar)) {
        if (!birlik.asosiy && !xarita.has(birlik.unitId)) xarita.set(birlik.unitId, birlik.qisqa || birlik.nomi);
      }
    }
    return xarita;
  }, [qoldiqlar]);
  const [narxXabari, setNarxXabari] = useState("");
  // "Umumiy chegirma" (Mahsulotlar qadami): foizda — har bir qatorning CHEGIRMA maydoniga yoziladi; summada — butun sotuvga beriladi va
  // qatorlarga (o'z chegirmasidan keyingi) summasiga mutanosib taqsimlanadi (foyda hisobotida to'g'ri chiqishi uchun).
  const [umumiyCheg, setUmumiyCheg] = useState<UmumiyChegirma>({ tur: "foiz", qiymat: "" });
  const umumiyFoiz = faolUmumiyFoiz(umumiyCheg);
  const umumiySumma = faolUmumiySumma(umumiyCheg);
  // "Sotuv narxi" maydoni hisoblangan qiymatni ko'rsatadi (katalog + ustama − chegirma / miqdor), shuning uchun yozilayotgan matn alohida
  // saqlanadi: aks holda maydonni bo'shatib bo'lmaydi (bo'sh qiymat darrov katalog narxiga qaytadi). Maydondan chiqilganda hisoblangan narx ko'rinadi.
  const [narxTahriri, setNarxTahriri] = useState<{ qator: number; matn: string } | null>(null);
  // Tahrirlashda narx turi saqlangan qatorlardan olinadi: sozlamaning standart turi uni almashtirmaydi.
  const narxTuriTanlandi = useRef(Boolean(tahrir));
  const turRuxsati = narxTuriRuxsati(narxSozlamasi);
  // Kurs yo'qligi bo'yicha bloklash faqat haqiqiy rejim o'qilgach (boshlang'ich "Faqat so'm" holati ikki valyutali do'konni to'xtatmasin).
  const blokYagona = rejimYuklandi ? yagona : null;
  useEffect(() => {
    void narxSozlamasiniYuklash();
  }, [narxSozlamasiniYuklash]);
  // Sozlama yuklangach (sotuvchi hali tur tanlamagan bo'lsa) standart tur — yoqilganlarning birinchisi.
  useEffect(() => {
    const standart = narxSozlamasi?.[0];
    if (!standart || narxTuriTanlandi.current) return;
    setNarxTuri(standart);
    setMahsulotlar((joriy) => joriy.map((qator) => (qator.modificationId ? qator : { ...qator, priceType: standart })));
  }, [narxSozlamasi]);
  const [xatolik, setXatolik] = useState("");
  // Klaviatura bilan tez kiritish: keyingi fokus (mahsulot ro'yxati yoki miqdor maydoni) va shtrix-kod skaneri.
  const [fokusSorovi, setFokusSorovi] = useState<{ qator: number; maydon: "mahsulot" | "miqdor"; n: number } | null>(null);
  const fokusNavbati = useRef(0);
  const [skanMatni, setSkanMatni] = useState("");
  const [skanXabari, setSkanXabari] = useState<{ xato: boolean; matn: string; ogoh?: boolean } | null>(null);
  const skanInputRef = useRef<HTMLInputElement | null>(null);
  const qatorlarRef = useRef<HTMLDivElement | null>(null);
  // UI: ixtiyoriy izoh (backend izohiga qo'shiladi), import natijasi va bosqichlar uchun bo'limlarga o'tish.
  const [izoh, setIzoh] = useState(asl?.izoh.slice(0, IZOH_MAKS_UZUNLIK) ?? "");
  const [importXabari, setImportXabari] = useState<{ xato: boolean; matn: string } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const mijozKartasiRef = useRef<HTMLElement | null>(null);
  const mahsulotKartasiRef = useRef<HTMLElement | null>(null);
  const xulosaKartasiRef = useRef<HTMLDivElement | null>(null);
  const saqlashTugmasiRef = useRef<HTMLButtonElement | null>(null);
  // Stepper pastga surilganda ko'rinayotgan kartani kuzatadi (`null` — oyna tepada, qadam to'ldirilganlikdan olinadi).
  const [suzilganQadam, setSuzilganQadam] = useState<number | null>(null);
  // Ko'rinish: To'liq (barcha bo'limlar) yoki Qisqa (faqat sotuvga kerakli). Faqat KO'RINISH — forma holati bitta, almashtirish hech
  // qaysi qiymatni tozalamaydi va qayta hisoblamaydi. Oyna har safar To'liq rejimda ochiladi. Qoralama o'zgarishlari hisobiga kirmaydi.
  const [korinish, setKorinish] = useState<"toliq" | "qisqa">("toliq");
  const qisqa = korinish === "qisqa";
  // Qisqa ko'rinishdagi ixtiyoriy kartalar va matnlar — foydalanuvchi tanlovi ("⚙ Ko'rinishni sozlash"), Sotuv tafsiloti bilan bitta.
  // Faqat ko'rinish: yashirilgan karta/matn qiymatlari formada qoladi, hisob va saqlash o'zgarmaydi. To'liq rejimda hammasi ko'rinadi.
  const qisqaSozlama = useQisqaSozlamasi() ?? null;
  // Mahsulotlar jadvali ustunlari tartibi (To'liq rejim): foydalanuvchi sarlavhadan sudrab o'zgartiradi, o'zi bo'yicha saqlanadi.
  // Qisqa rejim tartibi o'zgarmas: Mahsulot · Miqdor · Sotuv narxi (· xato bo'lsa chegirma).
  const ustunSozlamasi = useSotuvUstunTartibi() ?? null;
  const ustunTartibi: SotuvUstuni[] = ustunSozlamasi?.tartib ?? ["mahsulot", "katalog", "sotuvNarxi", "miqdor", "chegirma"];
  const ustunSudrash = useUstunSudrash<SotuvUstuni>({ tartib: ustunTartibi, onKochir: (yangi) => ustunSozlamasi?.saqlash(yangi) }) ?? null;
  const korinadiganUstunlar: SotuvUstuni[] = qisqa ? ["mahsulot", "miqdor", "sotuvNarxi", "chegirma"] : (ustunSudrash?.korinadigan ?? ustunTartibi);
  // Enter tartibi ko'rinishga mos: sotuv narxi miqdordan keyin tursa — miqdordan narxga, narxdan keyingi qatorga (va aksincha).
  const narxMiqdordanKeyin = korinadiganUstunlar.indexOf("sotuvNarxi") > korinadiganUstunlar.indexOf("miqdor");
  const kartaKor = (kalit: QisqaKarta) => !qisqa || Boolean(qisqaSozlama?.korinish.kartalar[kalit]);
  const matnKor = (kalit: QisqaMatn) => !qisqa || Boolean(qisqaSozlama?.korinish.matnlar[kalit]);
  // Qisqa rejimda kompaniya maydoni faqat kerak bo'lganda (tanlangan/xato) yoki "+ Kompaniya" bosilganda chiqadi.
  const [qisqaKompaniya, setQisqaKompaniya] = useState(false);
  // Qisqa rejimda xato sabab ko'rsatilgan maydonlar (izoh, sana, kompaniya, qator chegirmasi): xato tuzatilayotganda yo'qolib
  // qolmasin — rejim almashguncha ochiq turadi.
  const [qisqaOchiqMaydonlar, setQisqaOchiqMaydonlar] = useState<string[]>([]);
  // Sotuv valyutasi almashtirilib, qator tegilmay qaytarilsa aniq narxlar tiklanadi (yaxlitlash xatosi yig'ilmasin).
  const valyutaOldingi = useRef<{ oldingi: MahsulotQatori[]; natija: MahsulotQatori[] } | null>(null);

  // Saqlanmagan o'zgarishlar: oyna ochilgandagi holat bilan solishtiriladi (ikkala rejimda bir xil).
  const joriyHolat: QoralamaHolati = {
    maydonlar: { warehouseId, customerId, clientCompanyId, obyektId, sotuvNomi, bosqich, valyuta, boshlanishSanasi, tugashSanasi, izoh, hujjatSanasi, walkInNomi, walkInTelefon, qolKurs: qolKurs == null ? "" : String(qolKurs) },
    qatorlar: mahsulotlar,
  };
  const [aslHolat, setAslHolat] = useState<QoralamaHolati>(joriyHolat);

  // Kurs modal ochilgandan keyin kelsa, kurs yo'qligi sababli o'girilmagan saqlangan qatorlar endi sotuv valyutasiga keltiriladi.
  useEffect(() => {
    if (!tahrir || !(aniqKurs > 0) || !mahsulotlar.some((qator) => qator.kutilayotganValyuta)) return;
    const saqlangan = saqlanganQatorlar();
    const yangi = mahsulotlar.map((qator, indeks) => (qator.kutilayotganValyuta ? saqlangan[indeks] ?? qator : qator));
    setMahsulotlar(yangi);
    setAslHolat((joriy) => ({ ...joriy, qatorlar: joriy.qatorlar.map((qator, indeks) => (qator.kutilayotganValyuta ? saqlangan[indeks] ?? qator : qator)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aniqKurs]);

  // Bir valyutali rejimda boshqa valyutadagi forma (rejim almashgan yoki boshqa valyutada saqlangan qoralama) rejim valyutasiga o'tkaziladi:
  // boshqa valyutadagi yozuvni backend rad etadi (errors.currency.not_allowed). Qoralamani o'girish uchun kurs kerak — kelguncha kutiladi.
  useEffect(() => {
    if (!rejimYuklandi || !yagona || sotuvVal === yagona) return;
    if (tahrir && !(aniqKurs > 0)) {
      if (mahsulotlar.some((qator) => qator.modificationId)) fx.ornat({ currency: t("errors.modeCurrencyNeedsRate") });
      else setValyuta(yagona);
      return;
    }
    // Rejim majburlagan o'tish: tasdiq so'ralmaydi.
    if (yagona === "USD" && !usdMumkin) return;
    valyutaniQollash(yagona);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejimYuklandi, yagona, sotuvVal, aniqKurs]);

  // Mahsulot ro'yxatini ochishni SavdoSelect o'zi bajaradi (`ochishSorovi`); miqdor maydoniga fokusni shu yerda beramiz.
  useEffect(() => {
    if (!fokusSorovi) return;
    if (fokusSorovi.maydon === "miqdor") {
      const maydon = qatorlarRef.current?.querySelector<HTMLInputElement>(`input[data-sotuv-miqdor="${fokusSorovi.qator}"]`);
      maydon?.focus();
      maydon?.select();
    }
    setFokusSorovi(null);
  }, [fokusSorovi]);

  // Umumiy chegirma summada: har bir yuboriladigan qatorning ulushi (qolganlariga 0).
  const umumiyUlushlar = useMemo(
    () =>
      summaUlushlari(
        mahsulotlar.map((mahsulot) =>
          tanagaKiradimi(mahsulot) ? raqamgaAylantirish(mahsulot.quantity) * qatorBirNarxi(mahsulot) - qatorChegirmasi(mahsulot) : 0
        ),
        umumiySumma,
        // So'mda butun so'm, dollarda sent.
        sotuvVal === "UZS" ? 0 : 2
      ),
    [mahsulotlar, umumiySumma, sotuvVal]
  );
  const umumiyUlushJami = umumiyUlushlar.reduce((summa, ulush) => summa + ulush, 0);
  const jami = useMemo(
    () =>
      mahsulotlar.reduce(
        (summa, mahsulot) =>
          summa +
          raqamgaAylantirish(mahsulot.quantity) *
            qatorBirNarxi(mahsulot) -
          qatorChegirmasi(mahsulot),
        0
      ) - umumiyUlushJami,
    [mahsulotlar, umumiyUlushJami]
  );
  // Jami asosiy valyutada (taxminiy, bugungi kurs): "≈ 4 320 000 so'm (kurs 12 850)". Savdo asosiy valyutada yoki kurs yo'q bo'lsa — yo'q.
  const jamiEkvivalenti = !yagona && sotuvVal !== asosiyVal && aniqKurs > 0 && jami > 0
    ? t("valyutaTanlovi.ekvivalent", {
        summa: pulniFormatlash(sotuvVal === "USD" ? Math.round(jami * aniqKurs) : Math.round((jami / aniqKurs) * 100) / 100, asosiyVal),
        kurs: aniqKurs.toLocaleString("uz-UZ", { maximumFractionDigits: 2 }),
      })
    : undefined;
  const bosqichlar = useMemo(
    () => bosqichKodlari.map((item) => ({ value: item.value, label: t(item.labelKey) })),
    [t]
  );
  const valyutalar = useMemo(
    () =>
      valyutaKodlari.map((item) => {
        const yopiq = item.value === "USD" && !usdMumkin;
        return { value: item.value, label: yopiq ? t("currencies.usdNoRate") : t(item.labelKey), disabled: yopiq };
      }),
    [t, usdMumkin]
  );
  const tanlanganMijoz = barchaMijozlar.find((item) => item.id === customerId);
  const mijozVariantlari = useMemo(() => barchaMijozlar.map((mijoz) => {
    const nom = `${mijozKorinishi(mijoz, t)}${mijoz.phone ? ` - ${mijoz.phone}` : ""}`;
    return {
      value: mijoz.id,
      searchLabel: nom,
      outletStatus: mijoz.outletStatus,
      label: (
        <span className="block min-w-0">
          <span className="block truncate">{nom}</span>
          {mijoz.debt?.length === 0 && <span className="block text-xs opacity-80">{t("labels.noCustomerDebt")}</span>}
          {mijoz.debt?.map(({ currency, amount }) => (
            <span key={currency} className="block text-xs opacity-90">
              {t("labels.customerDebt", { amount: aslValyutadagiSumma(amount, currency) })}
            </span>
          ))}
        </span>
      ),
    };
  }), [barchaMijozlar, t]);
  const tanlanganKompaniya = mijozKompaniyalari.find((item) => item.id === clientCompanyId);
  const tanlanganXodim = xodimlar.find((item) => item.id === responsibleId);
  const draftMode = variant === "draft";
  const masulXodim = tahrir ? sotuvMasulTafsiloti(tahrir.sotuv, xodimlar, joriyProfil) : null;
  const modalMatnlari = draftMode
    ? {
        title: t(tahrir ? "modal.draftEditTitle" : "modal.draftTitle"),
        badge: t("modal.draftBadge"),
        sectionTitle: t("modal.draftSectionTitle"),
        nameLabel: t("modal.draftNameLabel"),
        namePlaceholder: t("modal.draftNamePlaceholder"),
        amountLabel: t("modal.draftAmountLabel"),
        notePrefix: t("modal.draftNotePrefix"),
        stockWarning: t("modal.draftStockWarning"),
        submitLabel: t("modal.draftSubmitLabel"),
      }
    : {
        title: t("modal.saleTitle"),
        badge: t("modal.saleBadge"),
        sectionTitle: t("modal.saleSectionTitle"),
        nameLabel: t("modal.saleNameLabel"),
        namePlaceholder: t("modal.saleNamePlaceholder"),
        amountLabel: t("modal.saleAmountLabel"),
        notePrefix: t("modal.saleNotePrefix"),
        stockWarning: t("modal.saleStockWarning"),
        submitLabel: t("modal.saleSubmitLabel"),
      };
  function backendIzohiniYigish() {
    const metadata = [
      sotuvNomiIzohi(sotuvNomi, modalMatnlari.notePrefix),
      bosqich ? `${t("note.stageLabel")}: ${bosqich}` : "",
      `${t("note.currencyLabel")}: ${valyutalar.find((item) => item.value === valyuta)?.label ?? valyuta}`,
      boshlanishSanasi ? `${t("note.startDateLabel")}: ${boshlanishSanasi}` : "",
      // Tugash sanasi izohga yozilmaydi: alohida `dueDate` maydonida yuboriladi.
      izoh.trim() ? `${t("note.commentLabel")}: ${izoh.trim()}` : "",
    ].filter(Boolean);

    return metadata.join("\n");
  }

  async function faoliyatniBackendgaSaqlash() {
    const faoliyatOzgarilgan = faoliyatSaqlangan || Boolean(faoliyatSarlavha.trim()) || Boolean(faoliyatTafsilot.trim());
    if (!faoliyatOzgarilgan) return true;
    // Tahrirlashda saqlangan mijoz va kompaniyaning hamkori sotuv javobida keladi (ro'yxatda bo'lmasligi mumkin).
    const saqlanganPartnerId = tahrir?.sotuv.customer?.id === customerId
      ? tahrir?.sotuv.customer?.partner?.id
      : !customerId && tahrir?.sotuv.clientCompany?.id === clientCompanyId
        ? tahrir?.sotuv.clientCompany?.partner?.id
        : undefined;
    const partnerId = tanlanganMijoz?.partner?.id ?? saqlanganPartnerId;
    if (!partnerId) {
      fx.ornat({ customerId: t("errors.selectClientForActivity") });
      return false;
    }
    try {
      const faolTabMatni = faoliyatMatnlari[faolTab];
      const sarlavha = faoliyatSarlavha.trim() || (faolTabMatni ? t(faolTabMatni.title) : "") || t("activity.fallbackName");
      const matn = faoliyatTafsilot.trim() || sarlavha;
      if (faolTab === "Izoh") {
        await crmApi.partnerCommentYaratish(partnerId, { text: matn });
      } else if (faolTab === "Xabar") {
        await crmApi.partnerChatXabarYuborish(partnerId, matn);
      } else {
        if (!responsibleId) {
          fx.ornat({ assigneeId: t("errors.selectResponsibleForTask") });
          return false;
        }
        const dueAt = new Date(`${faoliyatSana}T${faoliyatSoat || "00:00"}`).toISOString();
        const faoliyatTuri = faolTab === "Vazifa" ? "TASK" : faolTab === "Uchrashuv" ? "MEETING" : "CALL";
        await crmApi.activityYaratish({
          type: faoliyatTuri,
          partnerId,
          subject: sarlavha,
          description: faoliyatTafsilot.trim() || undefined,
          dueAt,
          assigneeId: responsibleId,
        });
      }
      return true;
    } catch (error) {
      setXatolik(getApiErrorMessage(error));
      fx.serverdan((error as { response?: { data?: unknown } } | null)?.response?.data);
      return false;
    }
  }

  // Valyuta almashtirish: savatda tovar bo'lsa avval tasdiq ("Narxlar USD ga qayta hisoblanadi. Davom etasizmi?").
  async function valyutaniOzgartirish(yangi: string) {
    const yangiVal: "UZS" | "USD" = yangi === "USD" ? "USD" : "UZS";
    if (yangiVal === sotuvVal) return false;
    if (yangiVal === "USD" && !usdMumkin) {
      fx.ornat({ currency: t("errors.usdUnavailable") });
      return false;
    }
    if (mahsulotlar.some((qator) => qator.modificationId)) {
      const javob = await tasdiqSorash(t("valyutaTanlovi.almashtirishSavol", { valyuta: yangiVal }), {
        sarlavha: t("valyutaTanlovi.almashtirishSarlavha"),
        ha: t("valyutaTanlovi.almashtirishHa"),
      });
      if (!javob.rozi) return false;
    }
    return valyutaniQollash(yangiVal);
  }

  // Valyuta almashganda tanlangan mahsulotlarning narxi va chegirmasi yangi valyutaga o'giriladi (bugungi kurs bo'yicha).
  // Narx — katalogdagi narx (o'sha valyutada bo'lsa o'zi, bo'lmasa kurs bilan). Kassir qo'lda o'zgartirgan narx `ustama`/`discount`
  // da saqlanadi (narx maydoni katalog narxi bo'lib qoladi) — ular kurs bo'yicha o'giriladi ($ — 0.01, so'm — butun).
  // Natija: valyuta haqiqatan almashdimi (tahrirda kurs yo'q bo'lsa — yo'q).
  function valyutaniQollash(yangiVal: "UZS" | "USD"): boolean {
    // Qo'lda kurs bo'lsa o'tish shu kursda (dollar summalari aynan shu kursda hosil bo'lgan / bo'ladi), aks holda kunlik kurs.
    const qolBor = qolKurs != null && qolKurs > 0;
    const otishKursi = qolBor ? qolKurs : kunlikKurs;
    const otishAniqKursi = qolBor ? qolKurs : kunlikAniqKurs;
    setXatolik("");
    fx.tozala("currency");
    if (tahrir) {
      const qaytish = valyutaOldingi.current?.natija === mahsulotlar ? valyutaOldingi.current.oldingi : null;
      if (!qaytish && !(otishAniqKursi > 0)) {
        fx.ornat({ currency: t("errors.rateRequired") });
        return false;
      }
      // Umumiy chegirma summasi eski valyutada kiritilgan: valyuta almashganda olib tashlanadi (foizi valyutaga bog'liq emas, qoladi).
      if (umumiyCheg.tur === "sum") setUmumiyCheg({ tur: "sum", qiymat: "" });
      const natija = qaytish ?? mahsulotlar.map((qator) => qoralamaQatoriniOgirish(qator, yangiVal, otishAniqKursi));
      valyutaOldingi.current = qaytish ? null : { oldingi: mahsulotlar, natija };
      setMahsulotlar(natija);
      setValyuta(yangiVal);
      return true;
    }
    if (umumiyCheg.tur === "sum") setUmumiyCheg({ tur: "sum", qiymat: "" });
    setMahsulotlar((joriy) =>
      joriy.map((qator) => {
        const qoldiq = qatorQoldigi(qator.qoldiqKaliti);
        if (!qoldiq) return qator;
        const narx = qoldiqNarxiValyutada(qoldiq, yangiVal, otishKursi, qator.priceType, birlikTopish(qoldiq.birliklar, qator.birlikId));
        // Foizdagi chegirma valyutaga bog'liq emas; summadagisi yangi valyutaga o'giriladi.
        // Kurs yo'q bo'lsa ("Faqat dollar" rejimiga o'tilganda) summalarni o'girib bo'lmaydi: chegirma va ustama 0 bo'ladi.
        const ogir = (son: number) =>
          !(otishKursi > 0) ? 0 : yangiVal === "USD" ? Math.round((son / otishKursi) * 100) / 100 : Math.round(son * otishKursi);
        const eskiChegirma = qator.discountTuri === "sum" ? raqamgaAylantirish(qator.discount) : 0;
        const yangiChegirma = ogir(eskiChegirma);
        const eskiUstama = raqamgaAylantirish(qator.ustama);
        const yangiUstama = ogir(eskiUstama);
        return {
          ...qator,
          price: narx ? String(narx) : "",
          discount: qator.discountTuri === "sum" ? (eskiChegirma > 0 ? String(yangiChegirma) : "") : qator.discount,
          ustama: eskiUstama > 0 && yangiUstama > 0 ? String(yangiUstama) : "",
        };
      })
    );
    setValyuta(yangiVal);
    return true;
  }

  // Yangi kurs saqlangach (Kurs kiritish oynasi) savatdagi katalog narxlari shu kurs bilan qayta hisoblanadi: aks holda dollar
  // savdoda so'mdagi tovarlar eski kurs bilan o'girilgan narxda qolib ketardi. Qo'lda kiritilgan ustama/chegirma o'zgarmaydi.
  // Qo'lda kurs (✏️) qo'llansa yoki olib tashlansa: yangi sotuvda savatdagi katalog narxlari samarali kurs bilan qayta hisoblanadi.
  function qolKursniOzgartirish(yangi: number | null) {
    setQolKurs(yangi);
    fx.tozala("currency");
    const samarali = yangi ?? kunlikAniqKurs;
    if (samarali > 0) narxlarniKursBilanYangilash(samarali);
  }

  function narxlarniKursBilanYangilash(yangiKurs: number) {
    if (tahrir || !(yangiKurs > 0)) return;
    setMahsulotlar((joriy) =>
      joriy.map((qator) => {
        const qoldiq = qatorQoldigi(qator.qoldiqKaliti);
        if (!qoldiq) return qator;
        const narx = qoldiqNarxiValyutada(qoldiq, sotuvVal, yangiKurs, qator.priceType, birlikTopish(qoldiq.birliklar, qator.birlikId));
        return narx ? { ...qator, price: String(narx) } : qator;
      })
    );
  }

  function mahsulotniYangilash(index: number, yangilanish: Partial<MahsulotQatori>) {
    setMahsulotlar((joriy) =>
      joriy.map((mahsulot, qatorIndex) =>
        qatorIndex === index ? { ...mahsulot, ...yangilanish } : mahsulot
      )
    );
  }

  function modifikatsiyaniTanlash(index: number, tanlanganQoldiqKaliti: string) {
    // Bitta mahsulot bir nechta omborda mavjud bo'lishi mumkin, shuning uchun
    // faqat modificationId emas, aynan modificationId+warehouseId kombinatsiyasi
    // bo'yicha aniq qoldiq yozuvini topamiz (aks holda boshqa ombordagi
    // qoldiq/narx tasodifan tanlanib qolishi mumkin edi).
    const qoldiq = qatorQoldigi(tanlanganQoldiqKaliti);
    // Ro'yxat xatosi ("kamida bitta mahsulot") bo'lsa u, aks holda shu qatorning xatolari tozalanadi.
    if (fx.xato("items")) fx.tozala("items");
    else fx.tozala(`items.${index}`);
    // Tanlangan narx turida narx yo'q bo'lsa (masalan, ulgurji narx belgilanmagan) mos boshqa tur olinadi.
    const tur = sotiladiganNarxTuri(qoldiq, narxTuri, turRuxsati, kurs, blokYagona) ?? narxTuri;
    // Umumiy birlik tanlangan bo'lsa (masalan, korobka) va tovarda shu birlik bo'lsa — qator shu birlikda qo'shiladi.
    // Shu birlikda narx chiqmasa — asosiy birlikda.
    const birlik = umumiyBirlikTovarda(qoldiq);
    const birlikNarxi = birlik ? qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, tur, birlik) : 0;
    const birlikBilan = Boolean(birlik && birlikNarxi);
    const narx = birlikBilan ? birlikNarxi : qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, tur);
    mahsulotniYangilash(index, {
      modificationId: qoldiq?.modificationId ?? tanlanganQoldiqKaliti,
      qoldiqKaliti: tanlanganQoldiqKaliti,
      priceType: tur,
      price: narx ? String(narx) : "",
      birlikId: birlikBilan && birlik ? birlik.unitId : "",
      ustama: "",
      kutilayotganValyuta: undefined,
      tuzatilgan: undefined,
    });

    if (qoldiq?.warehouseId && qoldiq.warehouseId !== warehouseId) {
      fx.tozala("warehouseId");
      setWarehouseId(qoldiq.warehouseId);
      onOmborTanlash(qoldiq.warehouseId);
    }
  }

  // Qator qoldig'i: aniq ombor yozuvi. Tahrirlashda saqlangan mahsulotning shu omborda yozuvi bo'lmasa, omborsiz katalog yozuvi olinadi.
  function qatorQoldigi(kalit: string) {
    const mos = qoldiqIndeksi.aniq.get(kalit);
    if (mos || !tahrir || !kalit.includes("::")) return mos;
    const modificationId = kalit.split("::")[0];
    return qoldiqIndeksi.omborsiz.get(modificationId);
  }

  // Saqlangan qatordagi mahsulot hozirgi qoldiq ro'yxatida bo'lmasa ham tanlangan holda ko'rinadi.
  function mahsulotOptionlari(qator?: MahsulotQatori): SavdoSelectOption[] {
    const royxat = katalogOptionlariRoyxati;
    if (!qator?.saqlanganNom || katalogQiymatlari.has(qator.qoldiqKaliti)) return royxat;
    return [{ value: qator.qoldiqKaliti, searchLabel: qator.saqlanganNom, label: qator.saqlanganNom }, ...royxat];
  }

  // Mahsulot tanlash ro'yxati: tanlangan ombordagi qoldig'i borlar tanlanadi, qoldig'i yo'qlar
  // (ombordan tugagan yoki umuman kirim qilinmagan) qizil belgi bilan o'chirilgan holda pastda ko'rsatiladi.
  // Butun katalog har qator va har renderda qayta saralanmasin: ro'yxat faqat qoldiq, ombor, valyuta yoki kurs o'zgarganda qayta quriladi.
  const katalogOptionlariRoyxati = useMemo<SavdoSelectOption[]>(() => {
    const korinadigan = qoldiqlar.filter(
      (item) => !warehouseId || !item.warehouseId || item.warehouseId === warehouseId
    );
    const omborniBilganlar = new Set(
      korinadigan.filter((item) => item.warehouseId).map((item) => item.modificationId)
    );
    const royxat = korinadigan.filter(
      // Ombor ma'lumotisiz katalog yozuvi, shu mahsulotning haqiqiy ombor yozuvi bor bo'lsa, takrorlanmaydi.
      (item) => item.warehouseId || !omborniBilganlar.has(item.modificationId)
    );

    // Tarjimalar va har yozuv nomi bir marta olinadi (6 000+ tovarda har biri uchun qayta-qayta t() chaqirilmaydi).
    const nomaLum = t("common.unknownProduct");
    const narxYorligi = t("products.priceLabelShort");
    const qoldiqYorligi = t("products.stockLabelShort");
    const yozuvNomlari = new Map<QoldiqTanlovi, string>();
    const yozuvNomi = (item: QoldiqTanlovi) => {
      let nom = yozuvNomlari.get(item);
      if (nom === undefined) {
        nom = qoldiqNomi(item, t);
        yozuvNomlari.set(item, nom);
      }
      return nom;
    };
    const omborNomlari = new Map<string, string | undefined>();
    for (const ombor of omborlar) if (!omborNomlari.has(ombor.id)) omborNomlari.set(ombor.id, ombor.name);

    // Shu mahsulotning boshqa ombordagi yozuvlaridan nom va narx olinadi (qoldig'i yo'q yozuvda ular bo'sh bo'lishi mumkin).
    const nomlar = new Map<string, string>();
    const narxlar = new Map<string, number>();
    for (const item of qoldiqlar) {
      if (!item.modificationId) continue;
      const nom = yozuvNomi(item);
      if (nom !== nomaLum && !nomlar.has(item.modificationId)) nomlar.set(item.modificationId, nom);
      const narx = Number(qoldiqNarxi(item)) || 0;
      if (narx > 0 && !narxlar.has(item.modificationId)) narxlar.set(item.modificationId, narx);
    }

    const ruxsat = narxTuriRuxsati(narxSozlamasi);
    return royxat
      .map((item) => {
        const miqdor = qoldiqMiqdori(item);
        // Dollarda narxlangan mahsulotga kurs kiritilmagan bo'lsa so'mdagi narx yo'q: sotuvga qo'shib bo'lmaydi
        // ("Faqat dollar" rejimida so'mdagi narx kerak emas — dollar narxi o'zi ishlatiladi).
        // "Faqat dollar" rejimida esa teskarisi: so'mda narxlangan mahsulotning kurssiz dollar narxi yo'q ("mavjud, $0" bo'lmasin).
        const kursYoq = dollarKursYoq(item, yagona);
        const rejimKursYoq = !kursYoq && rejimdaKursYoq(item, blokYagona, kurs, ruxsat);
        // Qoralama omborga tegmaydi (qoldiq faqat "Ombordan chiqarish"da tekshiriladi): qoldig'i 0 bo'lgan tovar ham tanlanadi.
        // Faqat narxi kurssiz o'girilmaydigan tovar bloklanadi.
        const mavjud = !kursYoq && !rejimKursYoq;
        const qoldiqYoq = !(miqdor > 0);
        const oziNomi = yozuvNomi(item);
        const nom =
          oziNomi !== nomaLum
            ? oziNomi
            : (item.modificationId ? nomlar.get(item.modificationId) : undefined) ??
              `${oziNomi} #${String(item.modificationId ?? "").slice(-6)}`;
        const itemOmborNomi =
          item.warehouse?.name ?? (item.warehouseId ? omborNomlari.get(item.warehouseId) : undefined);
        const narxMatni =
          kursYoq && item.valyuta
            ? dollarNarxi(item.valyuta)
            : rejimKursYoq
            ? blokNarxMatni(item, kurs, ruxsat)
            : sotuvVal === "USD"
              ? pulniFormatlash(
                  // Bir valyutali rejimda kurs bo'lmasa: chakana so'mda, ulgurji dollarda bo'lgan tovar ulgurji narxda sotiladi —
                  // yorliqda ham shu (sotiladigan) narx turi ko'rsatiladi ("$0" emas).
                  qoldiqNarxiValyutada(item, "USD", kurs, (blokYagona ? sotiladiganNarxTuri(item, "RETAIL", ruxsat, kurs, blokYagona) : null) ?? "RETAIL") ||
                    (kurs > 0 && item.modificationId ? Math.round(((narxlar.get(item.modificationId) ?? 0) / kurs) * 100) / 100 : 0),
                  "USD"
                )
              : pulniFormatlash(Number(qoldiqNarxi(item)) || (item.modificationId ? narxlar.get(item.modificationId) : 0) || 0) +
                (item.valyuta ? ` (${dollarNarxi(item.valyuta)})` : "");

        // Qidiruv va aniq moslik uchun: shtrix-kod/artikul va aniq nom variantlari.
        const kodlar = [item.modification?.barcode, item.modification?.article].filter((kod): kod is string => Boolean(kod?.trim()));
        const aniqNomlar = [nom, item.modification?.product?.name].filter((matn): matn is string => Boolean(matn?.trim()));

        return {
          mavjud,
          qoldiqYoq,
          nom,
          option: mavjud
            ? {
                value: qoldiqKaliti(item),
                searchLabel: nom,
                kodlar,
                nomlar: aniqNomlar,
                label: qoldiqYoq && !canSellNegative ? (
                  <span className="flex w-full min-w-0 items-center justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {nom}{itemOmborNomi ? ` (${itemOmborNomi})` : ""} - {narxYorligi}: {narxMatni}
                    </span>
                    <span className="shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-700">
                      ⚠ {qoldiqYorligi}: {miqdor}
                    </span>
                  </span>
                ) : `${nom}${itemOmborNomi ? ` (${itemOmborNomi})` : ""} - ${qoldiqYorligi}: ${miqdor} - ${narxYorligi}: ${narxMatni}`,
              }
            : {
                value: qoldiqKaliti(item),
                searchLabel: nom,
                kodlar,
                nomlar: aniqNomlar,
                disabled: true,
                xavf: true,
                label: (
                  <span className="flex w-full min-w-0 items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-slate-500">
                      {nom} - {narxYorligi}: {narxMatni}
                    </span>
                    <span className="shrink-0 rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-black uppercase text-red-600">
                      {kursYoq ? t("products.noRate") : rejimKursYoq ? t(blokYagona === "USD" ? "products.somPriceNoRate" : "products.noRate") : t("products.outOfStock")}
                    </span>
                  </span>
                ),
              },
        };
      })
      // Avval qoldig'i borlar, keyin qoldig'i 0 (tanlanadi), oxirida tanlab bo'lmaydiganlar; ichida nom bo'yicha.
      .sort((x, y) => Number(y.mavjud) - Number(x.mavjud) || Number(x.qoldiqYoq) - Number(y.qoldiqYoq) || UZ_TARTIBI.compare(x.nom, y.nom))
      .map((x) => x.option);
  }, [qoldiqlar, warehouseId, omborlar, canSellNegative, sotuvVal, kurs, yagona, blokYagona, narxSozlamasi, t]);
  // Saqlangan (qoralama) qator mahsuloti ro'yxatda bormi — har renderda 6 000+ variantni ko'rib chiqmaslik uchun.
  const katalogQiymatlari = useMemo(() => new Set(katalogOptionlariRoyxati.map((option) => option.value)), [katalogOptionlariRoyxati]);
  // Tanlangan mahsulot maydonida faqat nomi ko'rinadi (to'liq yorliq — ombor, qoldiq, narx — ro'yxatda).
  const katalogNomlari = useMemo(() => new Map(katalogOptionlariRoyxati.map((option) => [option.value, option.searchLabel])), [katalogOptionlariRoyxati]);
  // Katalog oynasi uchun barqaror funksiyalar: oyna filtri ularga bog'liq, har renderda yangilansa butun ro'yxat qayta filtrlanardi.
  const katalogQoldiqSoni = useMemo(
    () => (kalit: string) => { const qoldiq = qoldiqIndeksi.aniq.get(kalit) ?? (tahrir && kalit.includes("::") ? qoldiqIndeksi.omborsiz.get(kalit.split("::")[0]) : undefined); return qoldiq ? qoldiqMiqdori(qoldiq) : 0; },
    [qoldiqIndeksi, tahrir]
  );
  const katalogModifikatsiyaId = useMemo(
    () => (kalit: string) => (qoldiqIndeksi.aniq.get(kalit) ?? (tahrir && kalit.includes("::") ? qoldiqIndeksi.omborsiz.get(kalit.split("::")[0]) : undefined))?.modificationId ?? kalit.split("::")[0],
    [qoldiqIndeksi, tahrir]
  );

  function mijozniTanlash(tanlanganCustomerId: string) {
    fx.tozala("customerId", "clientCompanyId", "obyektId");
    if (tanlanganCustomerId !== customerId) setObyektTanlovi("");
    setCustomerId(tanlanganCustomerId);
    const mijoz = barchaMijozlar.find((item) => item.id === tanlanganCustomerId);
    // Tahrirlashda avtomatik sotuv nomi yangi mijozga moslanadi (qo'lda yozilgan nom saqlanadi).
    if (tahrir) setSotuvNomi((joriy) => mijozgaMosSotuvNomi(joriy, mijoz ? mijozKorinishi(mijoz, t) : ""));

    if (!tanlanganCustomerId) {
      setClientCompanyId("");
      return;
    }

    const boglanganKompaniyaId = mijozKompaniyaId(mijoz);

    if (boglanganKompaniyaId) {
      setClientCompanyId(boglanganKompaniyaId);
    } else {
      setClientCompanyId("");
    }

    mijozValyutasigaOtish(mijoz?.currency);
  }

  // Mijoz valyutasi (TZ 1): savdo mijoz kartasidagi valyutaga o'tadi (savatda tovar bo'lsa — tasdiq bilan). Backend qoidasi: ikki
  // valyutali rejimda `currency: null` — dollar (mijozli savdo backendda ham shunday hisoblanadi). Dollar uchun kurs bo'lishi shart.
  function mijozValyutasigaOtish(currency: string | null | undefined) {
    if (yagona) return;
    const mijozVal: "UZS" | "USD" = currency === "UZS" ? "UZS" : "USD";
    if (mijozVal === sotuvVal || (mijozVal === "USD" && !usdMumkin)) return;
    void valyutaniOzgartirish(mijozVal).then((otdi) => {
      if (otdi) ogohlantirishXabari(t("valyutaTanlovi.mijozValyutasi", { valyuta: mijozVal }));
    });
  }

  async function yangiMijozniSaqlash(xaridor: Xaridor) {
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
        firstName: xaridor.ism.trim(), lastName: xaridor.familiya.trim() || undefined,
        phone: xaridor.telefonlar.find((item) => item.trim())?.trim() ?? "",
        address: xaridor.manzil.trim() || undefined,
        telegramId: xaridor.ijtimoiy.telegram.trim() || undefined,
        // Bir valyutali rejimda mijoz valyutasi rejim valyutasi (boshqasini backend rad etadi).
        companyId: xaridor.kompaniyaId || undefined, ...yaratishValyutasi(yagona ?? xaridor.valyuta), customFields,
      });
      const mijoz: MijozTanlovi = {
        id: saved.id, firstName: saved.firstName, lastName: saved.lastName,
        phone: saved.phone, address: saved.address ?? undefined,
        companyId: saved.companyId, balance: saved.balance, balanceCurrency: saved.balanceCurrency,
      };
      setQoshilganMijozlar((current) => [...current.filter((item) => item.id !== mijoz.id), { ...mijoz, debt: [] }]);
      useSavdoStore.getState().mijozMalumotiniYangilash(mijoz);
      fx.tozala("customerId", "clientCompanyId", "obyektId");
      setCustomerId(mijoz.id);
      setObyektTanlovi("");
      setClientCompanyId(mijozKompaniyaId(mijoz));
      setMijozQidiruvMatni("");
      setMijozQoshishOchiq(false);
      mijozValyutasigaOtish((saved as { currency?: string | null }).currency);
    } finally {
      mijozSaqlanmoqda.current = false;
    }
  }

  function kompaniyaniTanlash(tanlanganCompanyId: string) {
    fx.tozala("customerId", "clientCompanyId", "obyektId");
    setObyektTanlovi("");
    if (tahrir && !customerId) {
      const kompaniya = mijozKompaniyalari.find((item) => item.id === tanlanganCompanyId);
      setSotuvNomi((joriy) => (kompaniya ? mijozgaMosSotuvNomi(joriy, kompaniyaNomi(kompaniya)) : joriy));
    }
    setClientCompanyId(tanlanganCompanyId);

    if (!tanlanganCompanyId) {
      setCustomerId("");
      return;
    }

    const vakil = barchaMijozlar.find((mijoz) => mijozKompaniyaId(mijoz) === tanlanganCompanyId);
    setCustomerId(vakil?.id ?? "");
  }

  function qatorQoshish() {
    fx.tozala("items");
    // Umumiy foiz qo'yilgan bo'lsa, yangi qatorga ham shu foiz qo'yiladi.
    setMahsulotlar((joriy) => [...joriy, qatorgaUmumiyFoiz(bosQator(narxTuri), umumiyFoiz)]);
  }

  function fokusSoralish(qator: number, maydon: "mahsulot" | "miqdor") {
    fokusNavbati.current += 1;
    setFokusSorovi({ qator, maydon, n: fokusNavbati.current });
  }

  // Miqdor/chegirma maydonida Enter: keyingi qatorga o'tadi. Keyingi qator yo'q bo'lsa va joriy qatorda mahsulot bor bo'lsa,
  // yangi qator qo'shiladi va uning mahsulot ro'yxati ochiladi. Enter hech qachon sotuvni saqlamaydi.
  function keyingiQatorgaOtish(index: number) {
    const joriy = mahsulotlar[index];
    if (!joriy?.modificationId || raqamgaAylantirish(joriy.quantity) <= 0) return;
    const keyingi = mahsulotlar[index + 1];
    if (keyingi) {
      fokusSoralish(index + 1, keyingi.modificationId ? "miqdor" : "mahsulot");
      return;
    }
    qatorQoshish();
    fokusSoralish(index + 1, "mahsulot");
  }

  // Shtrix-kod (yoki artikul) to'liq mos kelsa mahsulot qo'shiladi; qator bor bo'lsa miqdori 1 taga oshadi (takror qator yo'q).
  function shtrixKodniQoshish() {
    const kod = skanMatni.trim().toLowerCase();
    if (!kod) return;
    const xato = (matn: string) => {
      setSkanXabari({ xato: true, matn });
      // Xato kod matni belgilanadi: keyingi skan uni almashtiradi.
      skanInputRef.current?.select();
    };
    const korinadigan = qoldiqlar.filter((item) => !warehouseId || !item.warehouseId || item.warehouseId === warehouseId);
    const mos = korinadigan.filter(
      (item) =>
        item.modification?.barcode?.trim().toLowerCase() === kod ||
        item.modification?.article?.trim().toLowerCase() === kod ||
        Boolean(shtrixBirligi(item.birliklar, kod))
    );
    if (mos.length === 0) {
      xato(t("products.scanNotFound"));
      return;
    }
    const sotuvga = mos.filter(
      // Qoralamada qoldiq tekshirilmaydi: qoldig'i 0 bo'lgan (yoki omborga hali kirim qilinmagan) tovar ham qo'shiladi.
      (item) => (item.warehouseId || warehouseId) && !(item.valyuta?.currency === "USD" && item.valyuta.uzs === null && yagona !== "USD")
    );
    if (sotuvga.length === 0) {
      const nom = qoldiqNomi(mos[0], t);
      const kursYoq = dollarKursYoq(mos[0], yagona);
      xato(t(kursYoq ? "products.scanNoRate" : "products.scanOutOfStock", { name: nom }));
      return;
    }
    // Bir valyutali rejimda kurs yo'q: narxi boshqa valyutada bo'lgan tovar qo'shilmaydi ("Faqat dollar"da so'mdagi narx $0 bo'lib qolardi).
    const sotiladigan = sotuvga.filter((item) => !rejimdaKursYoq(item, blokYagona, kurs, turRuxsati));
    if (sotiladigan.length === 0) {
      xato(t(blokYagona === "USD" ? "products.scanSomPriceNoRate" : "products.scanNoRate", { name: qoldiqNomi(sotuvga[0], t) }));
      return;
    }
    if (!warehouseId && new Set(sotiladigan.map((item) => item.warehouseId)).size > 1) {
      xato(t("products.scanPickWarehouse", { name: qoldiqNomi(sotiladigan[0], t) }));
      return;
    }
    const item = [...sotiladigan].sort((x, y) => qoldiqMiqdori(y) - qoldiqMiqdori(x))[0];
    const nom = qoldiqNomi(item, t);
    const kalit = qoldiqKaliti(item);
    const mavjudMiqdor = qoldiqMiqdori(item);
    // Pochka shtrix-kodi o'qilsa — shu birlik tanlanadi (qoldiq asosiy birlikda tekshiriladi).
    // Oddiy (asosiy) shtrix-kod o'qilsa va umumiy birlik tanlangan bo'lsa — tovarda shu birlik bo'lsa, o'sha birlikda.
    const shtrixdagiBirlik = shtrixBirligi(item.birliklar, kod);
    const umumiydagiBirlik = shtrixdagiBirlik ? undefined : umumiyBirlikTovarda(item);
    const skanBirligi = shtrixdagiBirlik
      ?? (umumiydagiBirlik && qoldiqNarxiValyutada(item, sotuvVal, kurs, sotiladiganNarxTuri(item, narxTuri, turRuxsati, kurs, blokYagona) ?? narxTuri, umumiydagiBirlik) ? umumiydagiBirlik : undefined);
    const skanBirlikId = skanBirligi?.unitId ?? "";
    // Xabardagi birliklar: qo'shilgani shu birlikda (korobka), qoldiq esa asosiy birlikda (dona, kg).
    const asosiyBirlikNomi = item.birliklar?.find((birlik) => birlik.asosiy)?.qisqa || t("common.unit");
    const skanBirlikNomi = skanBirligi ? skanBirligi.qisqa || skanBirligi.nomi : asosiyBirlikNomi;
    const bor = mahsulotlar.findIndex((mahsulot) => mahsulot.qoldiqKaliti === kalit && mahsulot.birlikId === skanBirlikId);

    if (bor >= 0) {
      const yangiMiqdor = raqamgaAylantirish(mahsulotlar[bor].quantity) + 1;
      fx.tozala(`items.${bor}.quantity`);
      mahsulotniYangilash(bor, { quantity: String(yangiMiqdor) });
      const yetmaydi = !canSellNegative && qoldiqYetmaydimi(asosiyMiqdor(skanBirligi, yangiMiqdor), mavjudMiqdor);
      setSkanXabari({
        xato: false,
        ogoh: yetmaydi,
        matn: yetmaydi ? t("products.scanAddedLowStock", { name: nom, qty: yangiMiqdor, unit: skanBirlikNomi, available: mavjudMiqdor, baseUnit: asosiyBirlikNomi }) : t("products.scanAdded", { name: nom, qty: yangiMiqdor, unit: skanBirlikNomi }),
      });
    } else {
      const tur = sotiladiganNarxTuri(item, narxTuri, turRuxsati, kurs, blokYagona) ?? narxTuri;
      const narx = qoldiqNarxiValyutada(item, sotuvVal, kurs, tur, skanBirligi);
      const yangiQator: MahsulotQatori = {
        ...qatorgaUmumiyFoiz(bosQator(tur), umumiyFoiz),
        modificationId: item.modificationId,
        qoldiqKaliti: kalit,
        price: narx ? String(narx) : "",
        birlikId: skanBirlikId,
      };
      // Birinchi bo'sh qator to'ldiriladi, bo'lmasa yangi qator qo'shiladi.
      fx.tozala("items");
      setMahsulotlar((joriy) => {
        const bosh = joriy.findIndex((mahsulot) => !mahsulot.modificationId);
        return bosh >= 0 ? joriy.map((mahsulot, qatorIndex) => (qatorIndex === bosh ? yangiQator : mahsulot)) : [...joriy, yangiQator];
      });
      if (item.warehouseId && item.warehouseId !== warehouseId) {
        fx.tozala("warehouseId");
        setWarehouseId(item.warehouseId);
        onOmborTanlash(item.warehouseId);
      }
      const yetmaydi = !canSellNegative && qoldiqYetmaydimi(asosiyMiqdor(skanBirligi, 1), mavjudMiqdor);
      setSkanXabari({
        xato: false,
        ogoh: yetmaydi,
        matn: yetmaydi ? t("products.scanAddedLowStock", { name: nom, qty: 1, unit: skanBirlikNomi, available: mavjudMiqdor, baseUnit: asosiyBirlikNomi }) : t("products.scanAdded", { name: nom, qty: 1, unit: skanBirlikNomi }),
      });
    }
    setSkanMatni("");
    skanInputRef.current?.focus();
  }

  function nusxaOlish() {
    if (typeof window === "undefined") return;
    void navigator.clipboard?.writeText(window.location.href);
  }

  function qoralamaniYuklash() {
    if (typeof window === "undefined") return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            warehouseId,
            customerId,
            clientCompanyId,
            responsibleId,
            sotuvNomi: sotuvNomi.trim(),
            bosqich,
            valyuta,
            boshlanishSanasi,
            tugashSanasi,
            note: backendIzohiniYigish(),
            items: mahsulotlar,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yangi-sotuv-qoralama-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setXatolik("");
    fx.ornat({});

    // Backendga ketadigan qatorlar: narx turi (priceType), narx va chegirma summasi (foizda kiritilsa discountPercent ham).
    // Yangi sotuvda mahsulot o'z valyutasida (dollarda yoki so'mda) yuboriladi: backend tasdiqlash kunidagi kurs bilan o'giradi.
    // Tahrirlashda (PATCH) qator valyutasi doim sotuv valyutasi.
    // Umumiy chegirma summada bo'lsa, qatorning ulushi uning chegirmasiga qo'shiladi (foizi yuborilmaydi — summa foizdan farq qiladi).
    const yuboriladiganQatorlar = mahsulotlar
      .flatMap((mahsulot, indeks) => (tanagaKiradimi(mahsulot) ? [{ mahsulot, ulush: umumiyUlushlar[indeks] ?? 0 }] : []))
      .map(({ mahsulot, ulush }) => tahrir
        ? qoralamaQatorTanasi({
            modificationId: mahsulot.modificationId,
            miqdor: raqamgaAylantirish(mahsulot.quantity),
            narx: qatorBirNarxi(mahsulot),
            chegirma: chegirmaUlushBilan(qatorChegirmasi(mahsulot), ulush),
            birlikId: mahsulot.birlikId,
            sotuvVal,
            tur: mahsulot.priceType,
            turRuxsati,
            foiz: mahsulot.discountTuri === "foiz" && !(ulush > 0) ? raqamgaAylantirish(mahsulot.discountFoiz) : null,
          })
        : yuboriladiganQator({
          modificationId: mahsulot.modificationId,
          miqdor: raqamgaAylantirish(mahsulot.quantity),
          tur: mahsulot.priceType,
          qoldiq: qatorQoldigi(mahsulot.qoldiqKaliti),
          sotuvVal,
          kurs,
          narx: raqamgaAylantirish(mahsulot.price),
          chegirma: chegirmaUlushBilan(qatorChegirmasi(mahsulot), ulush),
          chegirmaTuri: ulush > 0 ? "sum" : mahsulot.discountTuri,
          foiz: raqamgaAylantirish(mahsulot.discountFoiz),
          ustama: raqamgaAylantirish(mahsulot.ustama),
          birlik: birlikTopish(qatorQoldigi(mahsulot.qoldiqKaliti)?.birliklar, mahsulot.birlikId),
          donalikNarx: true,
          yagonaValyuta: Boolean(yagona),
        })
      );

    // Mijoz tekshiruvi: xato o'z maydoni ostida ko'rsatiladi; bir vaqtda bir nechta maydon xatoli bo'lsa hammasi belgilanadi.
    const formaXatolari: Record<string, string> = {};
    if (!warehouseId) formaXatolari.warehouseId = t("errors.selectWarehouseFirst");
    if (boshlanishSanasi && tugashSanasi && tugashSanasi < boshlanishSanasi) formaXatolari.endDate = t("errors.endDateBeforeStart");
    if (sotuvVal === "USD" && !usdMumkin && valyuta !== asl?.currency) formaXatolari.currency = t("errors.usdUnavailable");
    // Bir valyutali rejimda boshqa valyutadagi sotuv yuborilmaydi (backend rad etadi): qoralama hali o'girilmagan (kurs yo'q).
    if (rejimYuklandi && yagona && sotuvVal !== yagona) formaXatolari.currency = t("errors.modeCurrencyNeedsRate");
    mahsulotlar.forEach((mahsulot, indeks) => {
      if (mahsulot.kutilayotganValyuta) formaXatolari[`items.${indeks}`] = t("errors.lineNeedsRate");
      // Bir valyutali rejimda narxi 0 bo'lgan qator yuborilmaydi: odatda boshqa valyutadagi narx kurssiz o'girilmagan (masalan "Faqat
      // dollar"da so'mda narxlangan tovar $0). Narxni rejim valyutasida kiritish so'raladi.
      else if (qatorNarxiYoqmi(mahsulot, blokYagona)) {
        formaXatolari[`items.${indeks}.price`] = t(blokYagona === "USD" ? "errors.linePriceUsd" : "errors.linePriceUzs");
      }
    });
    if (yuboriladiganQatorlar.length === 0) formaXatolari.items = t("errors.selectAtLeastOneProduct");
    if (Object.keys(formaXatolari).length) {
      fx.ornat(formaXatolari);
      return;
    }

    const qatorXatolari: Record<string, string> = {};
    for (const [indeks, mahsulot] of mahsulotlar.entries()) {
      const soralganMiqdor = raqamgaAylantirish(mahsulot.quantity);
      if (!mahsulot.modificationId || soralganMiqdor <= 0) continue;
      const tanlanganQoldiq = qatorQoldigi(mahsulot.qoldiqKaliti);
      if (tanlanganQoldiq?.warehouseId && tanlanganQoldiq.warehouseId !== warehouseId) {
        qatorXatolari[`items.${indeks}`] = t("errors.productOtherWarehouse");
        continue;
      }
      const birlik = birlikTopish(tanlanganQoldiq?.birliklar, mahsulot.birlikId);
      if (!miqdorYaroqlimi(birlik, soralganMiqdor)) {
        qatorXatolari[`items.${indeks}.quantity`] = t("errors.quantityNotWhole");
        continue;
      }
      // Qoldiq yetmasligi qoralamani to'xtatmaydi (backend ham POST/PATCH /sales da tekshirmaydi): qatorda sariq ogohlantirish
      // turadi, qoldiq faqat "Ombordan chiqarish"da tekshiriladi.
    }
    if (Object.keys(qatorXatolari).length) {
      fx.ornat(qatorXatolari);
      return;
    }

    if (jami <= 0) {
      fx.ornat({ items: t("errors.totalMustBePositive") });
      return;
    }

    // Qo'lda kurs: faqat ✏️ bilan o'zgartirilgan bo'lsa (raqam) yoki olib tashlangan bo'lsa (null, asl qoralamada bor edi) yuboriladi;
    // kassir/omborchi uchun hech qachon (backend 403 rate_not_allowed).
    const qolKursTanasi = qolKursMaydoni({ ruxsat: qolKursRuxsati, dollarBor: sotuvVal === "USD", qolKurs, aslQolKurs });
    let muvaffaqiyatli = sotuvBackendgaSaqlandi;
    if (!sotuvBackendgaSaqlandi && tahrir && asl) {
      const patch = qoralamaPatch(tahrir.sotuv, {
        ...asl,
        nom: sotuvNomi,
        bosqich,
        boshlanish: boshlanishSanasi,
        tugash: tugashSanasi,
        izoh,
        warehouseId,
        customerId,
        clientCompanyId,
        obyektId,
        currency: sotuvVal,
        date: hujjatSanasi,
        walkInCustomerName: walkInNomi,
        walkInCustomerPhone: walkInTelefon,
      });
      // Server xatosi maydonlarga bog'lanadi (qator yo'li tanadagi tartibdan ko'rinadigan qatorga — qatorXatoQoidalari).
      muvaffaqiyatli = await fx.kuzat(() => tahrir.onYangilash(tahrir.sotuv.id, { ...patch, ...qolKursTanasi, items: yuboriladiganQatorlar as SotuvYaratishMalumoti["items"] }));
      if (muvaffaqiyatli) setSotuvBackendgaSaqlandi(true);
    } else if (!sotuvBackendgaSaqlandi) {
      muvaffaqiyatli = (await fx.kuzat(async () => onSaqlash?.({
        ...yangiHujjatSanasi(hujjatSanasi),
        warehouseId,
        customerId: customerId || undefined,
        clientCompanyId: clientCompanyId || undefined,
        ...obyektMaydoni(customerId, obyektId),
        responsibleId: responsibleId || undefined,
        saleType: customerId || clientCompanyId ? "CLIENT" : "QUICK",
        note: backendIzohiniYigish() || undefined,
        dueDate: tugashSanasi || undefined,
        // Tanlangan sotuv valyutasi har doim aniq yuboriladi (berilmasa backend mijozli savdoni USD deb oladi).
        currency: sotuvVal,
        ...qolKursTanasi,
        items: yuboriladiganQatorlar,
      }))) ?? false;
      if (muvaffaqiyatli) setSotuvBackendgaSaqlandi(true);
    }

    if (muvaffaqiyatli && await faoliyatniBackendgaSaqlash()) onYopish();
  }

  // ── UI: bosqichlar, xulosa kartalari va yordamchi funksiyalar (hisob-kitob va saqlash mantiqi o'zgarmagan) ──
  // "Umumiy birlik" variantlari: savatdagi va ombordagi tovarlarning qo'shimcha sotuv birliklari (korobka, qop, blok...) — unitId bo'yicha.
  const umumiyBirlikVariantlari = (() => {
    const xarita = new Map(katalogBirliklari);
    for (const qator of mahsulotlar) {
      if (!qator.modificationId) continue;
      for (const birlik of sotuvBirliklari(qatorQoldigi(qator.qoldiqKaliti)?.birliklar)) {
        if (!birlik.asosiy && !xarita.has(birlik.unitId)) xarita.set(birlik.unitId, birlik.qisqa || birlik.nomi);
      }
    }
    return [...xarita].map(([unitId, nom]) => ({ unitId, nom }));
  })();
  const mahsulotTanlanganQatorlar = mahsulotlar.filter((mahsulot) => mahsulot.modificationId);
  const mahsulotlarSoni = mahsulotTanlanganQatorlar.length;
  // Umumiy miqdor har tovarning o'z birligi bo'yicha (5 korobka · 12 kg · 3 dona): qatorda tanlangan birlik, bo'lmasa tovarning asosiy birligi.
  const birlikMiqdorlari = birlikBoyichaMiqdor(mahsulotTanlanganQatorlar.map((mahsulot) => {
    const birliklar = qatorQoldigi(mahsulot.qoldiqKaliti)?.birliklar;
    const birlik = birlikTopish(birliklar, mahsulot.birlikId) ?? birliklar?.find((item) => item.asosiy);
    return { birlik: birlik?.qisqa || birlik?.nomi || t("common.unit"), miqdor: raqamgaAylantirish(mahsulot.quantity) };
  }));
  const umumiyChegirma = mahsulotlar.reduce((summa, mahsulot) => summa + qatorChegirmasi(mahsulot), 0) + umumiyUlushJami;
  // Qoldiq yetmaydigan qatorlar (faqat "Manfiy qoldiqqa ruxsat" o'chiq bo'lsa): qoralama saqlanadi, lekin ombordan chiqarishda tovar yetmaydi.
  const qoldiqOgohlantirishlari = new Map<number, { mavjud: number; talab: number }>();
  if (!canSellNegative) {
    mahsulotlar.forEach((mahsulot, indeks) => {
      const soralgan = raqamgaAylantirish(mahsulot.quantity);
      if (!mahsulot.modificationId || !(soralgan > 0)) return;
      const qoldiq = qatorQoldigi(mahsulot.qoldiqKaliti);
      if (!qoldiq) return;
      const talab = asosiyMiqdor(birlikTopish(qoldiq.birliklar, mahsulot.birlikId), soralgan);
      const mavjud = qoldiqMiqdori(qoldiq);
      if (qoldiqYetmaydimi(talab, mavjud)) qoldiqOgohlantirishlari.set(indeks, { mavjud: Math.max(mavjud, 0), talab });
    });
  }
  // "Aralash": umumiy foizdan keyin ayrim qatorlar qo'lda o'zgartirilgan.
  const umumiyAralash = aralashmi(mahsulotlar, umumiyFoiz);
  // Chegirmalardan keyin bir dona narxi tannarxdan past qatorlar (tannarx ko'rinadigan rollarda): ogohlantirish, saqlashni to'xtatmaydi.
  const tannarxdanArzonSoni = mahsulotlar.filter((mahsulot, indeks) => {
    if (!tanagaKiradimi(mahsulot)) return false;
    const qoldiq = qatorQoldigi(mahsulot.qoldiqKaliti);
    const tannarx = qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, "COST", birlikTopish(qoldiq?.birliklar, mahsulot.birlikId));
    return tannarxdanArzonmi({
      miqdor: raqamgaAylantirish(mahsulot.quantity),
      birNarx: qatorBirNarxi(mahsulot),
      chegirma: qatorChegirmasi(mahsulot) + (umumiyUlushlar[indeks] ?? 0),
      tannarx,
    });
  }).length;

  // Umumiy chegirma qiymati: foizda hamma qatorga darrov yoziladi (0 yoki bo'sh — umumiy foiz qo'ygan chegirmalar olib tashlanadi).
  function umumiyChegirmaniOrnatish(tur: UmumiyChegirmaTuri, qiymat: string) {
    fx.tozala("items");
    if (tur === "foiz") {
      const matn = chegirmaSoni(qiymat) > 100 ? "100" : qiymat;
      setUmumiyCheg({ tur, qiymat: matn });
      setMahsulotlar((joriy) => umumiyFoizniQollash(joriy, foizChegarasi(chegirmaSoni(matn))));
      return;
    }
    if (umumiyCheg.tur === "foiz") setMahsulotlar((joriy) => umumiyChegirmaniTozalash(joriy));
    setUmumiyCheg({ tur, qiymat });
  }

  // % ↔ summa: avvalgi umumiy chegirma olib tashlanadi, qiymat qaytadan kiritiladi.
  function umumiyTuriniAlmashtirish(tur: UmumiyChegirmaTuri) {
    if (tur === umumiyCheg.tur) return;
    setMahsulotlar((joriy) => umumiyChegirmaniTozalash(joriy));
    setUmumiyCheg({ tur, qiymat: "" });
  }

  function umumiyChegirmaniOlibTashlash() {
    setMahsulotlar((joriy) => umumiyChegirmaniTozalash(joriy));
    setUmumiyCheg((joriy) => ({ tur: joriy.tur, qiymat: "" }));
  }
  const mijozQadamiTayyor = Boolean(customerId || clientCompanyId);
  const mahsulotQadamiTayyor = mahsulotTanlanganQatorlar.some((mahsulot) => raqamgaAylantirish(mahsulot.quantity) > 0);
  const tolovQadamiTayyor = mahsulotQadamiTayyor && jami > 0;
  const qadamHolatlari = [mijozQadamiTayyor, mahsulotQadamiTayyor, tolovQadamiTayyor, false];
  // Joriy bosqich: birinchi tugallanmagan bosqich (mahsulot tanlangan bo'lsa mijoz bosqichi ixtiyoriy deb o'tkazib yuboriladi).
  const toldirishQadami = Math.min(Math.max(qadamHolatlari.findIndex((tayyor, index) => !tayyor && index >= (mahsulotQadamiTayyor ? 1 : 0)), 0), 3);
  const joriyQadam = suzilganQadam ?? toldirishQadami;
  const qadamlar = [
    { kalit: "customer", ikonka: UserRound },
    { kalit: "products", ikonka: Package },
    { kalit: "payment", ikonka: CreditCard },
    { kalit: "confirm", ikonka: BadgeCheck },
  ] as const;
  const formaBandmi = sotuvBackendgaSaqlandi || amalBajarilmoqda;
  // Tepadagi xato: maydoni ekranda bo'lmagan xato, aks holda (maydon xatosi yo'q bo'lsa) umumiy xato.
  const tepaXatosi = fx.tepadagi || (fx.bor ? "" : xatolik ? t(xatolik) : "");
  // Faoliyat maydonlariga yozilgan, hali yuborilmagan matn ham saqlanmagan o'zgarish.
  const ozgarishlarSoni = sotuvBackendgaSaqlandi
    ? 0
    : qoralamaOzgarishlari(aslHolat, joriyHolat) + (faoliyatSarlavha.trim() || faoliyatTafsilot.trim() ? 1 : 0);

  // Pastga surilganda stepper ko'rinayotgan bo'limni ko'rsatadi: mijoz, mahsulotlar, xulosa.
  function suzishKuzatuvi(event: UIEvent<HTMLDivElement>) {
    const oyna = event.currentTarget;
    const tepa = oyna.getBoundingClientRect().top;
    const tepalar = [mijozKartasiRef, mahsulotKartasiRef, xulosaKartasiRef].map((ref) => ref.current?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY);
    const oxirida = oyna.scrollHeight - oyna.scrollTop - oyna.clientHeight < 8;
    // Oxirigacha surilganda to'ldirilgan forma "Yakun" bosqichida; to'ldirilmagan bo'lsa oxirgi karta.
    setSuzilganQadam(oxirida && toldirishQadami === 3 ? 3 : suzishQadami(tepalar, tepa + oyna.clientHeight / 3, { tepada: oyna.scrollTop < 24, oxirida }));
  }

  function qadamgaOtish(index: number) {
    if (index === 3) {
      saqlashTugmasiRef.current?.focus();
      return;
    }
    [mijozKartasiRef, mahsulotKartasiRef, xulosaKartasiRef][index]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Hamma qatorga bir xil narx turi: tanlangan turda narxi bor qatorlarning narxi almashadi, qolganlari avvalgi turda qoladi.
  function narxTuriniTanlash(tur: SotuvNarxTuri) {
    narxTuriTanlandi.current = true;
    setNarxTuri(tur);
    const narxi = (qator: MahsulotQatori) => {
      const qoldiq = qatorQoldigi(qator.qoldiqKaliti);
      return qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, tur, birlikTopish(qoldiq?.birliklar, qator.birlikId));
    };
    setMahsulotlar((joriy) =>
      joriy.map((qator) => {
        if (!qator.modificationId) return { ...qator, priceType: tur };
        const narx = narxi(qator);
        return narx ? { ...qator, priceType: tur, price: String(narx), ustama: "" } : qator;
      })
    );
    const narxsiz = mahsulotlar.filter((qator) => qator.modificationId && !narxi(qator)).length;
    setNarxXabari(
      narxsiz > 0
        ? t("priceTypes.skipped", { count: narxsiz, type: t(`priceTypes.${tur === "COST" ? "cost" : tur === "RETAIL" ? "retail" : "wholesale"}`) })
        : ""
    );
  }

  // Bitta qator uchun narx turi (sotuvchi shu mahsulotni boshqa narxda sotishi mumkin).
  function qatorNarxTuriniOzgartirish(index: number, tur: SotuvNarxTuri) {
    const qator = mahsulotlar[index];
    const qoldiq = qatorQoldigi(qator?.qoldiqKaliti);
    const narx = qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, tur, birlikTopish(qoldiq?.birliklar, qator?.birlikId));
    if (!qator || !narx) return;
    setNarxXabari("");
    fx.tozala(`items.${index}.price`);
    mahsulotniYangilash(index, { priceType: tur, price: String(narx), ustama: "" });
  }

  // Sotuv birligini almashtirish (dona ↔ pochka): narx yangi birlikdagi narxga o'tadi, ustama va summadagi chegirma tozalanadi.
  function birlikniOzgartirish(index: number, birlikId: string) {
    const qator = mahsulotlar[index];
    const qoldiq = qatorQoldigi(qator?.qoldiqKaliti);
    const narx = qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, qator?.priceType, birlikTopish(qoldiq?.birliklar, birlikId));
    if (!qator || !narx) return;
    setNarxXabari("");
    fx.tozala(`items.${index}.quantity`);
    mahsulotniYangilash(index, { birlikId, price: String(narx), ustama: "", discount: qator.discountTuri === "sum" ? "" : qator.discount });
  }

  // Umumiy birlik tovarda bormi: qo'shimcha sotuv birligi (korobka, qop) bo'lsa — o'sha; asosiy yoki yo'q bo'lsa — undefined.
  function umumiyBirlikTovarda(qoldiq?: QoldiqTanlovi) {
    if (!umumiyBirlik) return undefined;
    return sotuvBirliklari(qoldiq?.birliklar).find((birlik) => !birlik.asosiy && birlik.unitId === umumiyBirlik);
  }

  // "Umumiy birlik": hamma mahsulot qatori shu birlikka o'tadi (narx shu birlikdagi narxga, xuddi qatorda birlik almashtirgandek).
  // Tovarda bu birlik bo'lmasa yoki shu birlikda narx chiqmasa — qator o'z birligida qoladi va bu haqda xabar beriladi.
  function umumiyBirlikniTanlash(unitId: string) {
    setUmumiyBirlik(unitId);
    let qolgan = 0;
    const yangi = mahsulotlar.map((qator, index) => {
      if (!qator.modificationId) return qator;
      const qoldiq = qatorQoldigi(qator.qoldiqKaliti);
      const birlik = unitId ? sotuvBirliklari(qoldiq?.birliklar).find((item) => !item.asosiy && item.unitId === unitId) : undefined;
      if (unitId && !birlik) {
        qolgan += 1;
        return qator;
      }
      const birlikId = birlik?.unitId ?? "";
      if (qator.birlikId === birlikId) return qator;
      const narx = qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, qator.priceType, birlik);
      if (!narx) {
        qolgan += 1;
        return qator;
      }
      fx.tozala(`items.${index}.quantity`);
      return { ...qator, birlikId, price: String(narx), ustama: "", discount: qator.discountTuri === "sum" ? "" : qator.discount };
    });
    setMahsulotlar(yangi);
    setNarxXabari("");
    const nom = unitId ? umumiyBirlikVariantlari.find((item) => item.unitId === unitId)?.nom ?? "" : t("generalUnit.base");
    setBirlikXabari(qolgan > 0 ? t("generalUnit.skipped", { count: qolgan, unit: nom }) : "");
  }

  // Chegirma birligi (summa yoki foiz): kiritilgan qiymat shu qator uchun ikkinchi birlikka o'giriladi.
  function chegirmaBirliginiOzgartirish(index: number, yangi: ChegirmaTuri) {
    fx.tozala(`items.${index}.discount`);
    setMahsulotlar((joriy) =>
      joriy.map((qator, qatorIndex) => {
        if (qatorIndex !== index || qator.discountTuri === yangi) return qator;
        const miqdor = raqamgaAylantirish(qator.quantity);
        const narx = qatorBirNarxi(qator);
        if (yangi === "foiz") {
          const foiz = chegirmaFoizi(miqdor, narx, raqamgaAylantirish(qator.discount));
          return { ...qator, discountTuri: "foiz", discountFoiz: foiz > 0 ? String(foiz) : "", umumiyChegirmadan: false };
        }
        const summa = chegirmaSummasi({ miqdor, narx, tur: "foiz", summa: 0, foiz: raqamgaAylantirish(qator.discountFoiz) });
        return { ...qator, discountTuri: "sum", discount: summa > 0 ? String(summa) : "", umumiyChegirmadan: false };
      })
    );
  }

  function qatorniOchirish(index: number) {
    setNarxTahriri(null);
    // Qatorlar tartibi siljiydi: ro'yxatning barcha xatolari tozalanadi.
    fx.tozala("items");
    setMahsulotlar((joriy) => joriy.filter((_, qatorIndex) => qatorIndex !== index));
  }

  // Ombor o'zgarganda: bitta sotuv bitta ombordan bo'ladi, boshqa ombordan tanlangan qatorlar tozalanadi.
  // Ombor tanlangach birinchi bo'sh qatorning mahsulot ro'yxati ochiladi: klaviaturada to'xtamay davom etish mumkin.
  function omborniOzgartirish(value: string) {
    // Ombor almashganda qatorlar qoldig'i ham yangi ombor bo'yicha: ombor va qatorlar xatolari tozalanadi.
    fx.tozala("warehouseId", "items");
    setWarehouseId(value);
    onOmborTanlash(value);
    if (tahrir) {
      // Saqlangan qatorlar yangi omborga o'tadi; qoldig'i saqlashda shu ombor bo'yicha tekshiriladi.
      setMahsulotlar((joriy) => joriy.map((qator) => (qator.modificationId ? { ...qator, qoldiqKaliti: value ? `${qator.modificationId}::${value}` : qator.modificationId } : qator)));
      return;
    }
    const yangiQatorlar = mahsulotlar.map((qator) => {
      const tanlangan = qatorQoldigi(qator.qoldiqKaliti);
      return tanlangan?.warehouseId && tanlangan.warehouseId !== value
        ? qatorgaUmumiyFoiz(bosQator(narxTuri), umumiyFoiz)
        : qator;
    });
    setMahsulotlar(yangiQatorlar);
    const bosh = yangiQatorlar.findIndex((qator) => !qator.modificationId);
    if (value && bosh >= 0) fokusSoralish(bosh, "mahsulot");
  }

  // Katalogdan tanlanganlar: bor tovarning miqdori qo'shiladi, yangisi bo'sh qatorga yoki oxiriga (narx turi, narx va umumiy foiz bilan).
  function katalogdanQoshish(tanlangan: KatalogTanlovi[]) {
    fx.tozala("items");
    setMahsulotlar((joriy) =>
      katalogniQatorlargaQoshish(joriy, tanlangan, {
        kalit: (qator) => qator.qoldiqKaliti,
        asosiyBirlikda: (qator) => !qator.birlikId,
        boshmi: (qator) => !qator.modificationId,
        miqdorQosh: (qator, miqdor) => ({ ...qator, quantity: String(Math.round((raqamgaAylantirish(qator.quantity) + miqdor) * 1000) / 1000) }),
        yangi: (kalit, miqdor) => {
          const qoldiq = qatorQoldigi(kalit);
          const tur = sotiladiganNarxTuri(qoldiq, narxTuri, turRuxsati, kurs, blokYagona) ?? narxTuri;
          const narx = qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, tur);
          return {
            ...qatorgaUmumiyFoiz(bosQator(tur), umumiyFoiz),
            modificationId: qoldiq?.modificationId ?? kalit.split("::")[0],
            qoldiqKaliti: kalit,
            quantity: String(miqdor),
            price: narx ? String(narx) : "",
          };
        },
      })
    );
    setKatalogOchiq(false);
  }

  function katalogNarxi(kalit: string) {
    const qoldiq = qatorQoldigi(kalit);
    const tur = sotiladiganNarxTuri(qoldiq, narxTuri, turRuxsati, kurs, blokYagona) ?? narxTuri;
    return qoldiqNarxiValyutada(qoldiq, sotuvVal, kurs, tur);
  }

  // "Mahsulot qo'shish": yangi qator qo'shiladi va uning mahsulot ro'yxati darrov ochiladi (sichqoncha ham, klaviatura ham).
  function yangiMahsulotQatorini() {
    qatorQoshish();
    fokusSoralish(mahsulotlar.length, "mahsulot");
  }

  // Ro'yxatda Shift+Enter: mahsulot tanlanadi (miqdor 1) va keyingi bo'sh qatorning (yo'q bo'lsa yangi qatorning) ro'yxati ochiladi.
  function tezQoshish(index: number, value: string) {
    modifikatsiyaniTanlash(index, value);
    const bosh = mahsulotlar.findIndex((qator, qatorIndex) => qatorIndex > index && !qator.modificationId);
    if (bosh >= 0) {
      fokusSoralish(bosh, "mahsulot");
      return;
    }
    qatorQoshish();
    fokusSoralish(mahsulotlar.length, "mahsulot");
  }

  // Qatordagi maydonga fokus beradi (yo'q yoki o'chirilgan bo'lsa false).
  function fokusQoyish(qator: number, maydon: "mahsulot" | "narx" | "miqdor" | "chegirma") {
    const element =
      maydon === "mahsulot"
        ? qatorlarRef.current?.querySelector<HTMLElement>(`[data-sotuv-mahsulot="${qator}"] button`)
        : qatorlarRef.current?.querySelector<HTMLInputElement>(`input[data-sotuv-${maydon}="${qator}"]`);
    if (!element || (element as HTMLInputElement).disabled) return false;
    element.focus();
    if (element instanceof HTMLInputElement) element.select();
    return true;
  }

  // Klaviatura bilan jadvalda yurish:
  //   ↑ / ↓            — narx, miqdor, chegirma maydonlarida oldingi / keyingi qatorning shu maydoniga o'tadi;
  //   Ctrl + ↑ / ↓     — har qanday maydondan oldingi / keyingi qatorning mahsulot maydoniga o'tadi;
  //   Ctrl + Delete    — shu qatorni o'chiradi (kamida bitta qator qoladi).
  // Boshqa klavishlar (Enter, Tab va h.k.) avvalgidek ishlaydi. Klavish ishlatilgan bo'lsa true qaytaradi.
  function qatorKlavishlari(event: ReactKeyboardEvent<HTMLElement>, index: number, maydon: "mahsulot" | "narx" | "miqdor" | "chegirma") {
    if (event.nativeEvent.isComposing || event.altKey || event.shiftKey) return false;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      // Mahsulot maydonida oddiy ↑/↓ ro'yxatni ochadi (SavdoSelect); qatorlar orasida faqat Ctrl bilan yuriladi.
      if (maydon === "mahsulot" && !event.ctrlKey) return false;
      event.preventDefault();
      const nishon = index + (event.key === "ArrowDown" ? 1 : -1);
      if (nishon < 0 || nishon >= mahsulotlar.length) return true;
      if (!fokusQoyish(nishon, event.ctrlKey ? "mahsulot" : maydon)) fokusQoyish(nishon, "mahsulot");
      return true;
    }
    if (event.key === "Delete" && event.ctrlKey) {
      event.preventDefault();
      if (mahsulotlar.length <= 1) return true;
      qatorniOchirish(index);
      const nishon = Math.min(index, mahsulotlar.length - 2);
      window.requestAnimationFrame(() => {
        if (!fokusQoyish(nishon, maydon)) fokusQoyish(nishon, "mahsulot");
      });
      return true;
    }
    return false;
  }

  // Formani boshlang'ich holatga qaytaradi (faqat shu oynadagi kiritilgan ma'lumotlar; saqlangan sotuvga tegmaydi).
  function formaniTozalash() {
    if (formaBandmi) return;
    if (tahrir && asl) {
      // Tahrirlashda "Tozalash" oynani saqlangan qiymatlarga qaytaradi.
      if (warehouseId !== asl.warehouseId) onOmborTanlash(asl.warehouseId);
      setWarehouseId(asl.warehouseId);
      setCustomerId(asl.customerId);
      setObyektTanlovi(asl.obyektId);
      setClientCompanyId(asl.clientCompanyId);
      setSotuvNomi(asl.nom);
      setBosqich(asl.bosqich || "Yangi");
      setValyuta(asl.currency);
      setBoshlanishSanasi(asl.boshlanish);
      setTugashSanasi(asl.tugash);
      setIzoh(asl.izoh.slice(0, IZOH_MAKS_UZUNLIK));
      setHujjatSanasi(asl.date || bugungiToshkentKuni());
      setWalkInNomi(asl.walkInCustomerName);
      setWalkInTelefon(asl.walkInCustomerPhone);
      setMahsulotlar(aslHolat.qatorlar);
      setQolKurs(aslQolKurs);
      setUmumiyCheg({ tur: "foiz", qiymat: "" });
      setNarxTuri(umumiyNarxTuri(aslHolat.qatorlar));
      valyutaOldingi.current = null;
      setNarxXabari("");
      setSkanMatni("");
      setSkanXabari(null);
      setImportXabari(null);
      setXatolik("");
      fx.ornat({});
      return;
    }
    if (warehouseId) onOmborTanlash("");
    setWarehouseId("");
    setCustomerId("");
    setObyektTanlovi("");
    setClientCompanyId("");
    setSotuvNomi("");
    setBosqich("Yangi");
    setValyuta(yagona ?? asosiyValyuta());
    setBoshlanishSanasi(bugungiSana());
    setTugashSanasi(kelasiHafta());
    setIzoh("");
    setMahsulotlar([bosQator(narxTuri)]);
    setUmumiyBirlik(null);
    setBirlikXabari("");
    setUmumiyCheg({ tur: "foiz", qiymat: "" });
    setNarxXabari("");
    setSkanMatni("");
    setSkanXabari(null);
    setImportXabari(null);
    setXatolik("");
    fx.ornat({});
    setFaolTab("Ish");
    setFaoliyatSarlavha("");
    setFaoliyatTafsilot("");
    setFaoliyatSana(bugungiSana());
    setFaoliyatSoat("15:00");
    setFaoliyatSaqlangan(false);
    setFaoliyatOchiq(false);
    setSanaMenyuOchiq(false);
  }

  // "Qoralamani yuklash" (JSON) bilan saqlangan faylni formaga qaytaradi. Faqat hozir mavjud ombor, mijoz va qoldiq yozuvlari olinadi;
  // narx joriy qoldiqdan olinadi (fayldagi eski narx ishlatilmaydi).
  async function qoralamaniImportQilish(fayl: File) {
    try {
      const malumot = JSON.parse(await fayl.text()) as {
        warehouseId?: unknown;
        customerId?: unknown;
        clientCompanyId?: unknown;
        sotuvNomi?: unknown;
        bosqich?: unknown;
        valyuta?: unknown;
        boshlanishSanasi?: unknown;
        tugashSanasi?: unknown;
        items?: unknown;
      };
      if (!malumot || typeof malumot !== "object" || !Array.isArray(malumot.items)) throw new Error("format");

      const sanami = (qiymat: unknown): qiymat is string => typeof qiymat === "string" && /^\d{4}-\d{2}-\d{2}$/.test(qiymat);
      // Fayldagi narx va chegirmalar fayl valyutasida saqlangan: dollar mumkin bo'lmasa joriy (so'm) valyuta qoladi va chegirmalar olinmaydi.
      const faylValyutasi = malumot.valyuta === "USD" ? "USD" : malumot.valyuta === "UZS" ? "UZS" : sotuvVal;
      // Bir valyutali rejimda doim rejim valyutasi (fayl boshqa valyutada bo'lsa chegirma va ustama olinmaydi).
      const yangiVal: "UZS" | "USD" = yagona ?? (faylValyutasi === "USD" && !usdMumkin ? "UZS" : faylValyutasi);
      const chegirmaOlinadi = yangiVal === faylValyutasi;
      const ombor = omborlar.find((item) => item.id === malumot.warehouseId)?.id ?? "";
      const qatorlar: MahsulotQatori[] = [];
      let otkazilgan = 0;
      for (const qator of malumot.items as Array<Partial<MahsulotQatori>>) {
        const qoldiq = qatorQoldigi(qator?.qoldiqKaliti ?? "");
        const mosOmbor = !ombor || !qoldiq?.warehouseId || qoldiq.warehouseId === ombor;
        if (!qoldiq || !mosOmbor) {
          if (qator?.qoldiqKaliti) otkazilgan += 1;
          continue;
        }
        const miqdor = raqamgaAylantirish(String(qator?.quantity ?? ""));
        const chegirma = raqamgaAylantirish(String(qator?.discount ?? ""));
        // Eski fayllarda narx turi va chegirma birligi bo'lmaydi: standart tur va summa olinadi.
        const faylTuri = (["COST", "RETAIL", "WHOLESALE"] as const).find((tur) => tur === qator?.priceType);
        const tur = qatorNarxTuri(qoldiq, faylTuri ?? narxTuri, turRuxsati, kurs) ?? narxTuri;
        const chegirmaTuri: ChegirmaTuri = qator?.discountTuri === "foiz" ? "foiz" : "sum";
        const faylFoizi = raqamgaAylantirish(String(qator?.discountFoiz ?? ""));
        const faylUstamasi = raqamgaAylantirish(String(qator?.ustama ?? ""));
        const faylBirligi = birlikTopish(qoldiq.birliklar, typeof qator?.birlikId === "string" ? qator.birlikId : "");
        const narx = qoldiqNarxiValyutada(qoldiq, yangiVal, kurs, tur, faylBirligi);
        qatorlar.push({
          modificationId: qoldiq.modificationId,
          qoldiqKaliti: qoldiqKaliti(qoldiq),
          quantity: miqdor > 0 ? String(miqdor) : "1",
          price: narx ? String(narx) : "",
          discount: chegirmaOlinadi && chegirmaTuri === "sum" && chegirma > 0 ? String(chegirma) : "",
          priceType: tur,
          discountTuri: chegirmaTuri,
          birlikId: faylBirligi?.unitId ?? "",
          // Foiz valyutaga bog'liq emas: har doim olinadi.
          discountFoiz: chegirmaTuri === "foiz" && faylFoizi > 0 ? String(Math.min(faylFoizi, 100)) : "",
          // Ustama summa kabi fayl valyutasida: valyuta o'zgargan bo'lsa olinmaydi.
          ustama: chegirmaOlinadi && faylUstamasi > 0 ? String(faylUstamasi) : "",
        });
      }

      if (ombor) {
        setWarehouseId(ombor);
        onOmborTanlash(ombor);
      }
      const mijoz = barchaMijozlar.find((item) => item.id === malumot.customerId)?.id ?? "";
      const kompaniya = mijozKompaniyalari.find((item) => item.id === malumot.clientCompanyId)?.id ?? "";
      setCustomerId(mijoz);
      setObyektTanlovi("");
      setClientCompanyId(kompaniya);
      if (typeof malumot.sotuvNomi === "string") setSotuvNomi(malumot.sotuvNomi);
      if (bosqichKodlari.some((item) => item.value === malumot.bosqich)) setBosqich(String(malumot.bosqich));
      setValyuta(yangiVal);
      if (sanami(malumot.boshlanishSanasi)) setBoshlanishSanasi(malumot.boshlanishSanasi);
      if (sanami(malumot.tugashSanasi)) setTugashSanasi(malumot.tugashSanasi);
      if (qatorlar.length > 0) setMahsulotlar(qatorlar);
      setXatolik("");
      fx.ornat({});
      setImportXabari({
        xato: false,
        matn:
          (qatorlar.length > 0 ? t("import.done", { count: qatorlar.length }) : t("import.doneNoItems")) +
          (otkazilgan > 0 ? ` ${t("import.skipped", { count: otkazilgan })}` : ""),
      });
    } catch {
      setImportXabari({ xato: true, matn: t("import.invalid") });
    }
  }

  // Qisqa rejimda ko'rinmaydigan maydonlardagi xatolar (masalan, valyuta yoki tugash sanasi): nima yetishmayotgani aytiladi va
  // "To'liq rejimda ochish" tegishli maydonga olib boradi. Majburiy qiymat yashirincha to'ldirilmaydi.
  const qisqaYashirinXatolar = qisqa
    ? ([
        ["name", modalMatnlari.nameLabel],
        ["stage", t("note.stageLabel")],
        // Valyuta segmenti mijoz kartasida — qisqa rejimda ham ko'rinadi (yashirin maydon emas).
        ["startDate", t("note.startDateLabel")],
        ["endDate", t("note.endDateLabel")],
        ["assigneeId", t("sections.activity")],
      ] as const)
        .flatMap(([yol, nom]) => {
          const matn = fx.xato(yol);
          return matn ? [{ yol, nom, matn }] : [];
        })
    : [];

  // Qisqa rejimda xato kelgan (odatda yashirin) maydonni ochiladiganlar ro'yxatiga qo'shadi.
  const qisqaKorsat = (yol: string) => !qisqa || Boolean(fx.xato(yol)) || qisqaOchiqMaydonlar.includes(yol);
  useEffect(() => {
    if (!qisqa) return;
    const yangilari = ["note", "date", "clientCompanyId", ...mahsulotlar.map((_, i) => `items.${i}.discount`)].filter(
      (yol) => Boolean(fx.xato(yol)) && !qisqaOchiqMaydonlar.includes(yol)
    );
    if (yangilari.length) setQisqaOchiqMaydonlar((joriy) => [...joriy, ...yangilari]);
    // Faqat yangi yo'l paydo bo'lganda holat o'zgaradi — sikl bo'lmaydi.
  }, [qisqa, mahsulotlar, fx, qisqaOchiqMaydonlar]);

  function korinishniAlmashtirish(yangi: "toliq" | "qisqa") {
    if (yangi === korinish) return;
    // Mijoz tanlovi qayta paydo bo'lganda o'z-o'zidan ochilib ketmasin (ochish so'rovi faqat yangi so'rovda ishlaydi).
    setKontaktOchishSorovi(0);
    setQisqaOchiqMaydonlar([]);
    setQisqaKompaniya(Boolean(clientCompanyId));
    setKorinish(yangi);
    // Yashirin bo'lgan maydon endi ko'rinadi (yoki aksincha): xatolar qayta joylanadi — tepadagi umumiy xabar ortiqcha qolmaydi.
    xatolarniQaytaJoylash();
  }

  function xatolarniQaytaJoylash() {
    const joriy = fx.hammasi ?? {};
    if (Object.keys(joriy).length) window.setTimeout(() => fx.ornat({ ...joriy }), 0);
  }

  function toliqdaOchish() {
    setKontaktOchishSorovi(0);
    setQisqaOchiqMaydonlar([]);
    setKorinish("toliq");
    // To'liq ko'rinish chizilgach xatolar qayta joylanadi: ornat birinchi xatoli maydonga aylantiradi; maydonga fokus beriladi.
    xatolarniQaytaJoylash();
    window.setTimeout(() => {
      const oynalar = [...document.querySelectorAll<HTMLElement>(".app-modal-compact")].reverse();
      const maydon = oynalar.map((oyna) => oyna.querySelector<HTMLElement>("[data-maydon-xato='true']")).find(Boolean);
      maydon?.querySelector<HTMLElement>("input:not([disabled]), textarea, button:not([disabled])")?.focus({ preventScroll: true });
    }, 160);
  }

  return (
    <>
    <AppModal ozgarishBor={ozgarishlarSoni > 0} className="items-start justify-start bg-slate-950/55 p-0 py-3 pl-3 pr-3 backdrop-blur-[3px] sm:pl-[78px]">
      <div className="relative h-[calc(100dvh-24px)] w-full min-w-0">
        <div className="absolute -left-[46px] top-5 z-[90] hidden flex-col items-center gap-2 sm:flex">
          <button
            type="button"
            data-modal-yopish onClick={onYopish}
            title={t("header.closeButtonTitle")}
            className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#2563EB] text-white shadow-[0_10px_22px_rgba(37,99,235,.32)] ring-2 ring-white/80 transition duration-300 hover:-translate-x-0.5 hover:scale-105 hover:bg-[#1D4ED8]"
          >
            <X size={18} />
          </button>
          <button
            type="button"
            onClick={nusxaOlish}
            title={t("header.copyLinkTitle")}
            className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-white text-[#2563EB] shadow-md ring-2 ring-orange-100 transition hover:-translate-x-0.5 hover:bg-orange-50"
          >
            <Link size={15} />
          </button>
          <button
            type="button"
            onClick={qoralamaniYuklash}
            title={t("header.downloadDraftTitle")}
            className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-white text-[#2563EB] shadow-md ring-2 ring-orange-100 transition hover:-translate-x-0.5 hover:bg-orange-50"
          >
            <Download size={15} />
          </button>
          <button
            type="button"
            onClick={() => window.open(window.location.href, "_blank", "noopener,noreferrer")}
            title={t("header.openNewWindowTitle")}
            className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-white text-[#2563EB] shadow-md ring-2 ring-orange-100 transition hover:-translate-x-0.5 hover:bg-orange-50"
          >
            <ExternalLink size={15} />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title={t("header.printTitle")}
            className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-white text-[#2563EB] shadow-md ring-2 ring-orange-100 transition hover:-translate-x-0.5 hover:bg-orange-50"
          >
            <Printer size={15} />
          </button>
        </div>

        <form
          onSubmit={submit}
          className="relative flex h-full w-full flex-col overflow-hidden rounded-[22px] bg-[#F8FAFC] text-[#1E293B] shadow-[0_24px_80px_rgba(15,23,42,.30)] ring-2 ring-slate-300/80"
        >
          <header className="z-30 shrink-0 border-b-2 border-slate-300 bg-white px-4 pb-4 pt-4 sm:px-7">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
                <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-[30px]">{modalMatnlari.title}</h2>
                <button
                  type="button"
                  onClick={nusxaOlish}
                  title={t("header.copyLinkTitle")}
                  aria-label={t("header.copyLinkTitle")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#2563EB]"
                >
                  <Copy size={17} />
                </button>
                <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#2563EB] ring-2 ring-blue-200">
                  {tahrir ? `№${sotuvJadvalId(tahrir.sotuv)}` : modalMatnlari.badge}
                </span>
                {/* Ko'rinish almashtirgichi: modalda qancha ma'lumot ko'rinishini boshqaradi (forma holatiga tegmaydi). */}
                <div role="radiogroup" aria-label={t("viewMode.label")} data-sotuv-korinish className="inline-flex shrink-0 rounded-xl bg-slate-100 p-1 ring-2 ring-slate-200">
                  {(["toliq", "qisqa"] as const).map((kalit) => {
                    const faol = korinish === kalit;
                    const Ikonka = kalit === "toliq" ? Maximize2 : Minimize2;
                    return (
                      <button
                        key={kalit}
                        type="button"
                        role="radio"
                        aria-checked={faol}
                        data-korinish={kalit}
                        title={t(kalit === "toliq" ? "viewMode.fullTitle" : "viewMode.shortTitle")}
                        onClick={() => korinishniAlmashtirish(kalit)}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200",
                          faol ? "bg-[#2563EB] text-white shadow-[0_4px_10px_rgba(37,99,235,.30)]" : "text-slate-600 hover:bg-white hover:text-[#2563EB]"
                        )}
                      >
                        <Ikonka size={14} aria-hidden />
                        {t(kalit === "toliq" ? "viewMode.full" : "viewMode.short")}
                      </button>
                    );
                  })}
                </div>
                {qisqa && qisqaSozlama && (
                  <KorinishSozlash korinish={qisqaSozlama.korinish} onSaqlash={qisqaSozlama.saqlash} joriyOyna="yaratish" />
                )}
              </div>

              <button
                type="button"
                data-modal-yopish onClick={onYopish}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white text-slate-600 shadow-sm ring-2 ring-slate-300 transition hover:bg-slate-50 hover:text-slate-900"
                aria-label={t("header.closeAriaLabel")}
              >
                <X size={19} />
              </button>
            </div>

            {qisqa ? (
              <ol aria-label={t("stepper.aria")} data-qisqa-qadamlar className="mt-3 flex flex-wrap items-center gap-1.5">
                {(["customer", "products", "total", "save"] as const).map((kalit, index) => {
                  const tayyor = qadamHolatlari[index];
                  const faol = index === joriyQadam;
                  return (
                    <li key={kalit} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => qadamgaOtish(index)}
                        aria-current={faol ? "step" : undefined}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200",
                          faol
                            ? "border-blue-300 bg-[#EFF6FF] text-[#2563EB]"
                            : tayyor
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-300 bg-white text-slate-600 hover:border-blue-300"
                        )}
                      >
                        {tayyor && !faol ? <Check size={13} strokeWidth={3} aria-hidden /> : <span className="tabular-nums">{index + 1}</span>}
                        {t(`viewMode.steps.${kalit}`)}
                        {matnKor("bosqichTavsifi") && (
                          <span className="hidden font-semibold opacity-70 sm:inline">· {t(`viewMode.stepHints.${kalit}`)}</span>
                        )}
                      </button>
                      {index < 3 && <ChevronRight size={14} className="shrink-0 text-slate-300" aria-hidden />}
                    </li>
                  );
                })}
              </ol>
            ) : (
            <ol aria-label={t("stepper.aria")} className="mt-3 grid grid-cols-4 gap-1.5 sm:mt-4 sm:grid-cols-2 sm:gap-2 lg:grid-cols-4">
              {qadamlar.map((qadam, index) => {
                const tayyor = qadamHolatlari[index];
                const faol = index === joriyQadam;
                const Ikonka = qadam.ikonka;
                return (
                  <li key={qadam.kalit} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => qadamgaOtish(index)}
                      aria-current={faol ? "step" : undefined}
                      className={`group flex w-full min-w-0 flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 sm:flex-row sm:gap-3 sm:px-3 sm:text-left ${
                        faol
                          ? "border-blue-300 bg-[#EFF6FF] shadow-[0_6px_16px_rgba(37,99,235,.10)]"
                          : "border-slate-300 bg-slate-50/70 hover:border-blue-300 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black transition sm:h-10 sm:w-10 sm:text-base ${
                          faol
                            ? "bg-[#2563EB] text-white shadow-[0_6px_14px_rgba(37,99,235,.35)]"
                            : tayyor
                              ? "bg-emerald-500 text-white"
                              : "border-2 border-slate-300 bg-white text-slate-500"
                        }`}
                      >
                        {tayyor && !faol ? <Check size={17} strokeWidth={3} /> : index + 1}
                      </span>
                      <Ikonka size={20} className={`hidden shrink-0 sm:block ${faol ? "text-[#2563EB]" : "text-slate-400"}`} aria-hidden />
                      <span className="min-w-0 max-w-full sm:flex-1">
                        <span className={`block truncate text-[11px] font-extrabold sm:text-sm ${faol ? "text-[#0F172A]" : "text-slate-700"}`}>
                          {t(`stepper.${qadam.kalit}.title`)}
                        </span>
                        <span className="hidden truncate text-xs font-medium text-slate-500 sm:block">{t(`stepper.${qadam.kalit}.hint`)}</span>
                      </span>
                      {index < qadamlar.length - 1 && (
                        <ChevronRight size={16} className="hidden shrink-0 text-slate-300 lg:block" aria-hidden />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
            )}
          </header>

          {tepaXatosi && !(qisqa && qisqaYashirinXatolar.length > 0 && tepaXatosi === fx.tepadagi) && (
            <div className="mx-4 mt-4 flex shrink-0 items-start justify-between gap-4 rounded-2xl border-2 border-red-200 bg-red-50 px-5 py-3.5 text-sm font-bold text-red-600 shadow-sm sm:mx-7">
              <span>{tepaXatosi}</span>
              <button
                type="button"
                onClick={() => {
                  if (fx.tepadagi) fx.ornat({});
                  setXatolik("");
                }}
                className="shrink-0 text-xs font-black uppercase text-red-500 hover:text-red-700"
              >
                {t("errors.dismiss")}
              </button>
            </div>
          )}

          {qisqaYashirinXatolar.length > 0 && (
            <div role="alert" data-qisqa-yashirin-xato className="mx-4 mt-3 flex shrink-0 flex-wrap items-start justify-between gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50 px-5 py-3 text-sm font-bold text-amber-800 sm:mx-7">
              {/* Maydon nomi bilan birga xatoning o'zi ham (sababi Qisqa rejimda ham ko'rinadi). */}
              <div className="min-w-0 flex-1 space-y-1">
                <p>{t("viewMode.hiddenErrors", { maydonlar: qisqaYashirinXatolar.map((x) => x.nom).join(", ") })}</p>
                <ul className="space-y-0.5 text-xs font-semibold text-red-600">
                  {qisqaYashirinXatolar.map((x) => (
                    <li key={x.yol} data-qisqa-yashirin-xato-matni={x.yol}>
                      <span className="font-extrabold">{x.nom}:</span> {x.matn}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={toliqdaOchish}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#1D4ED8]"
              >
                <Maximize2 size={14} aria-hidden />
                {t("viewMode.openFull")}
              </button>
            </div>
          )}

          {qisqa && yagona && tahrir && asl && asl.currency !== yagona && sotuvVal === yagona && (
            <p role="status" className="mx-4 mt-3 shrink-0 rounded-2xl bg-amber-50 px-5 py-3 text-xs font-semibold leading-5 text-amber-700 ring-2 ring-amber-100 sm:mx-7">
              {t("hints.modeConverted", { from: asl.currency, to: yagona })}
            </p>
          )}

          <div onScroll={suzishKuzatuvi} data-sotuv-aylantirish className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-7">
            <div className={cn("grid items-start", qisqa ? "gap-4" : "gap-5 xl:grid-cols-[minmax(360px,0.42fr)_minmax(0,1fr)]")}>
              <div className="min-w-0 space-y-4">
                <section ref={mijozKartasiRef} data-mijoz-karta className={qisqa ? qisqaKartaKlassi : kartaKlassi}>
                  {!qisqa && <KartaBoshi ikonka={UserRound} sarlavha={t("sections.clientInfo")} />}
                  <div className={qisqa ? "space-y-3" : "space-y-4"}>
                    <XatoliMaydon xato={fx.xato("customerId")}>
                    <label className="grid gap-1.5">
                      <span className={yorliqKlassi}>{qisqa ? t("common.client") : t("labels.contact")}</span>
                      <div className="relative">
                        <UserRound
                          size={18}
                          className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
                        />
                        <SavdoSelect
                          value={customerId}
                          onChange={(id) => { setMijozQidiruvMatni(""); mijozniTanlash(id); }}
                          klaviatura
                          placeholder={t("placeholders.clientSearch")}
                          className="w-full"
                          buttonClassName={`${selectTugmasiKlassi} pl-10 ${tugmaXatosi("customerId")}`}
                          options={mijozVariantlari}
                          selectedLabel={mijozVariantlari.find((option) => option.value === customerId)?.searchLabel}
                          qidiruvMosligi={mijozQidiruvMosligi}
                          boshlangichQidiruv={mijozQidiruvMatni}
                          ochishSorovi={kontaktOchishSorovi}
                          boshNatijaAmali={{
                            label: t("actions.addCustomer"),
                            doim: true,
                            onClick: (matn) => { setMijozQidiruvMatni(matn); setMijozQoshishOchiq(true); },
                          }}
                          dropdownClassName="[&>div>div]:text-center min-w-[360px]"
                          portal
                        />
                      </div>
                      {matnKor("mijozIzohi") && customerId && clientCompanyId && (
                        <p className="text-xs font-semibold text-emerald-600">
                          {t("messages.clientAutoAttachedToCompany", {
                            company: kompaniyaNomi(tanlanganKompaniya),
                          })}
                        </p>
                      )}
                    </label>
                    </XatoliMaydon>

                    {/* Valyuta: [UZS so'm] [USD $] + kurs. Bir valyutali rejimda yashirin (sotuv doim rejim valyutasida). */}
                    {!yagona && (
                      <XatoliMaydon xato={fx.xato("currency")}>
                        <SotuvValyutaTanlovi valyuta={sotuvVal} onChange={(v) => void valyutaniOzgartirish(v).then((otdi) => { if (otdi && !tahrir) valyutaniEslash(v); })} usdMumkin={usdMumkin} asosiy={asosiyVal} onKursSaqlandi={(yangi) => { if (!qolKursFaol) narxlarniKursBilanYangilash(yangi); }} qolKurs={qolKursFaol} onQolKurs={qolKursRuxsati ? qolKursniOzgartirish : undefined} />
                      </XatoliMaydon>
                    )}

                    {customerId && (faolObyektlar.length > 0 || obyektId || mijozObyektlari.xato || fx.xato("obyektId")) && (
                      <ObyektTanlovi
                        key={customerId}
                        customerId={customerId}
                        obyektlar={faolObyektlar}
                        value={obyektId}
                        tozalashMumkinmi={Boolean(tahrir)}
                        onChange={(id) => { fx.tozala("obyektId"); setObyektTanlovi(id); }}
                        saqlangan={customerId === asl?.customerId ? saqlanganObyekt : null}
                        xato={fx.xato("obyektId")}
                        yuklanmoqda={mijozObyektlari?.yuklanmoqda}
                        yuklashXatosi={mijozObyektlari?.xato}
                        onQaytaYuklash={mijozObyektlari?.qaytaYuklash}
                        onQoshildi={(yangi) => { fx.tozala("obyektId"); setObyektTanlovi(yangi.id); mijozObyektlari?.qaytaYuklash(); }}
                        izoh={obyektId ? undefined : t("obyekt.requiredOnConfirm")}
                        yorliqKlassi={yorliqKlassi}
                        buttonClassName={`${selectTugmasiKlassi} ${tugmaXatosi("obyektId")}`}
                      />
                    )}

                    {!qisqa || clientCompanyId || qisqaKompaniya || qisqaKorsat("clientCompanyId") ? (
                    <XatoliMaydon xato={fx.xato("clientCompanyId")}>
                    <label className="grid gap-1.5">
                      <span className={yorliqKlassi}>{t("labels.company")}</span>
                      <div className="relative">
                        <Building2
                          size={18}
                          className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
                        />
                        <SavdoSelect
                          value={clientCompanyId}
                          onChange={kompaniyaniTanlash}
                          klaviatura
                          placeholder={t("placeholders.companySearch")}
                          className="w-full"
                          buttonClassName={`${selectTugmasiKlassi} pl-10 ${tugmaXatosi("clientCompanyId")}`}
                          options={mijozKompaniyalari.map((kompaniya) => ({
                            value: kompaniya.id,
                            label: `${kompaniyaNomi(kompaniya)}${kompaniya.phone ? ` - ${kompaniya.phone}` : ""}`,
                          }))}
                          dropdownClassName="[&>div>div]:text-center min-w-[360px]"
                          portal
                        />
                      </div>
                      {matnKor("mijozIzohi") && clientCompanyId && customerId && (
                        <p className="text-xs font-semibold text-emerald-600">
                          {t("messages.companyRepAutoSelected", {
                            client: mijozKorinishi(tanlanganMijoz, t),
                          })}
                        </p>
                      )}
                    </label>
                    </XatoliMaydon>
                    ) : (
                      <button
                        type="button"
                        data-qisqa-kompaniya
                        onClick={() => setQisqaKompaniya(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        <Building2 size={14} aria-hidden />
                        {t("viewMode.addCompany")}
                      </button>
                    )}

                    {tahrir && !customerId && !clientCompanyId && (asl?.walkInCustomerName || asl?.walkInCustomerPhone) && (
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                        <XatoliMaydon xato={fx.xato("walkInCustomerName")}>
                        <label className="grid gap-1.5">
                          <span className={yorliqKlassi}>{t("labels.walkInName")}</span>
                          <input value={walkInNomi} maxLength={200} onChange={(event) => { fx.tozala("walkInCustomerName"); setWalkInNomi(event.target.value); }} className={maydonKlassi} />
                        </label>
                        </XatoliMaydon>
                        <XatoliMaydon xato={fx.xato("walkInCustomerPhone")}>
                        <label className="grid gap-1.5">
                          <span className={yorliqKlassi}>{t("labels.walkInPhone")}</span>
                          <input type="tel" value={walkInTelefon} maxLength={50} onChange={(event) => { fx.tozala("walkInCustomerPhone"); setWalkInTelefon(event.target.value); }} className={maydonKlassi} />
                        </label>
                        </XatoliMaydon>
                      </div>
                    )}
                  </div>
                </section>

                {!qisqa && (
                <section className={kartaKlassi}>
                  <KartaBoshi ikonka={Settings} sarlavha={draftMode ? t("sections.draftSettings") : t("sections.saleSettings")} />
                  <div className="space-y-4">
                    <XatoliMaydon xato={fx.xato("name")}>
                    <label className="grid gap-1.5">
                      <span className={yorliqKlassi}>{modalMatnlari.nameLabel}</span>
                      <input
                        value={sotuvNomi}
                        onChange={(event) => {
                          fx.tozala("name");
                          setSotuvNomi(event.target.value);
                        }}
                        placeholder={modalMatnlari.namePlaceholder}
                        className={maydonKlassi}
                      />
                    </label>
                    </XatoliMaydon>

                    <XatoliMaydon xato={fx.xato("stage")}>
                    <label className="grid gap-1.5">
                      <span className={yorliqKlassi}>{t("note.stageLabel")}</span>
                      <div className="relative">
                        <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-emerald-500 ring-4 ring-emerald-200" />
                        <SavdoSelect
                          value={bosqich}
                          onChange={(value) => {
                            fx.tozala("stage");
                            setBosqich(value);
                          }}
                          klaviatura
                          options={bosqichlar.some((item) => item.value === bosqich) ? bosqichlar : [{ value: bosqich, label: bosqich }, ...bosqichlar]}
                          className="w-full"
                          buttonClassName={`${selectTugmasiKlassi} pl-10 ${tugmaXatosi("stage")}`}
                          dropdownClassName="[&>div>div]:text-center min-w-[320px]"
                          portal
                        />
                      </div>
                    </label>
                    </XatoliMaydon>

                    {/* Valyuta tanlovi (TZ: segment) mijoz maydoni ostida — SotuvValyutaTanlovi. */}
                    <div className="grid gap-4">
                      <label className="grid gap-1.5">
                        <span className={yorliqKlassi}>{modalMatnlari.amountLabel}</span>
                        <input
                          value={jami > 0 ? pulniFormatlash(jami, sotuvVal) : ""}
                          readOnly
                          className={cn(maydonKlassi, "bg-slate-50 font-black")}
                          placeholder={sotuvVal === "USD" ? "$0" : t("labels.zeroAmountPlaceholder")}
                        />
                      </label>
                    </div>

                    {/* Boshqa valyutada saqlangan qoralama rejim valyutasiga o'girildi: summalarni tekshirish kerak. */}
                    {yagona && tahrir && asl && asl.currency !== yagona && sotuvVal === yagona && (
                      <p className="-mt-2 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-semibold leading-5 text-amber-700 ring-2 ring-amber-100">
                        {t("hints.modeConverted", { from: asl.currency, to: yagona })}
                      </p>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                      <XatoliMaydon xato={fx.xato("startDate")}>
                      <label className="grid gap-1.5">
                        <span className={yorliqKlassi}>{t("note.startDateLabel")}</span>
                        <SanaMaydoni
                          value={boshlanishSanasi}
                          onChange={(value) => {
                            fx.tozala("startDate", "endDate");
                            setBoshlanishSanasi(value);
                          }}
                        />
                      </label>
                      </XatoliMaydon>
                      <XatoliMaydon xato={fx.xato("endDate")}>
                      <label className="grid gap-1.5">
                        <span className={yorliqKlassi}>{t("note.endDateLabel")}</span>
                        <SanaMaydoni
                          value={tugashSanasi}
                          onChange={(value) => {
                            fx.tozala("startDate", "endDate");
                            setTugashSanasi(value);
                          }}
                        />
                      </label>
                      </XatoliMaydon>
                    </div>

                    <div className="grid gap-1.5">
                      <span className={yorliqKlassi}>{t("labels.responsible")}</span>
                      <div className="flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-600">
                        <UserRound size={16} className="shrink-0 text-slate-400" />
                        <span className="truncate">
                          {masulXodim
                            ? masulXodim.nom || "—"
                            : joriyProfil
                              ? joriyProfil.fullName?.trim() || joriyProfil.username
                              : t("common.loading")}
                        </span>
                        {(masulXodim ? masulXodim.rol : joriyProfil?.role) && (
                          <span className="ml-auto shrink-0 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-black uppercase text-[#2563EB]">
                            {masulXodim ? masulXodim.rol : joriyProfil?.role}
                          </span>
                        )}
                      </div>
                      {!tahrir && <p className="text-xs text-slate-400">{t("hints.saleCreatedByCurrentUser")}</p>}
                    </div>
                  </div>
                </section>
                )}
              </div>

              <div className="min-w-0 space-y-4">
                <section ref={mahsulotKartasiRef} className={cn(kartaKlassi, "@container")}>
                  {!qisqa && (
                  <KartaBoshi
                    ikonka={Package}
                    sarlavha={t("sections.productList")}
                    amal={
                      <>
                        <input
                          ref={importInputRef}
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={(event) => {
                            const fayl = event.target.files?.[0];
                            event.target.value = "";
                            if (fayl) void qoralamaniImportQilish(fayl);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => importInputRef.current?.click()}
                          disabled={formaBandmi}
                          title={t("import.title")}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Upload size={16} />
                          {t("actions.import")}
                        </button>
                      </>
                    }
                  />
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={yangiMahsulotQatorini}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-extrabold text-white shadow-[0_10px_22px_rgba(37,99,235,.28)] transition hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
                    >
                      <Plus size={18} />
                      {t("actions.addProduct")}
                    </button>
                    {kartaKor("katalogImport") && (
                    <button
                      type="button"
                      onClick={() => setKatalogOchiq(true)}
                      data-katalog-tugma
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-extrabold text-[#2563EB] ring-2 ring-blue-200 transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300"
                    >
                      <PackageSearch size={18} />
                      {t("katalog.button")}
                    </button>
                    )}
                    {/* Qisqa rejimda sarlavha yo'q — Import shu yerda (kartasi yoqilgan bo'lsa). */}
                    {qisqa && kartaKor("katalogImport") && (
                      <>
                        <input
                          ref={importInputRef}
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={(event) => {
                            const fayl = event.target.files?.[0];
                            event.target.value = "";
                            if (fayl) void qoralamaniImportQilish(fayl);
                          }}
                        />
                        <button
                          type="button"
                          data-qisqa-import
                          onClick={() => importInputRef.current?.click()}
                          disabled={formaBandmi}
                          title={t("import.title")}
                          className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-extrabold text-slate-700 ring-2 ring-slate-300 transition hover:text-[#2563EB] hover:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Upload size={16} />
                          {t("actions.import")}
                        </button>
                      </>
                    )}
                    {!qisqaKorsat("date") ? (
                      hujjatSanasi !== bugungiToshkentKuni() && (
                        <span data-qisqa-sana className="inline-flex h-9 items-center rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-600 ring-1 ring-slate-200 sm:ml-auto">
                          {t("labels.saleDate")}: {kunMatni(hujjatSanasi)}
                        </span>
                      )
                    ) : (
                    <div className="flex min-w-[200px] items-center gap-2 sm:ml-auto">
                      <span className="hidden shrink-0 text-sm font-semibold text-slate-600 sm:inline">{t("labels.saleDate")}</span>
                      <XatoliMaydon xato={fx.xato("date")}>
                        <HujjatSanasiMaydoni
                          value={hujjatSanasi}
                          onChange={(value) => {
                            fx.tozala("date");
                            setHujjatSanasi(value);
                          }}
                          disabled={formaBandmi}
                          aria-label={t("labels.saleDate")}
                          className={maydonKlassi}
                        />
                      </XatoliMaydon>
                    </div>
                    )}
                    <div className={cn("flex min-w-[220px] flex-1 items-center gap-2 sm:max-w-[420px]", qisqa && "sm:ml-auto")}>
                      <span className="hidden shrink-0 text-sm font-semibold text-slate-600 sm:inline">{t("labels.warehouse")}</span>
                      <XatoliMaydon xato={fx.xato("warehouseId")} className="flex-1">
                        <SavdoSelect
                          className="min-w-0 flex-1"
                          value={warehouseId}
                          onChange={omborniOzgartirish}
                          klaviatura
                          placeholder={t("placeholders.selectWarehouse")}
                          options={omborlar.map((ombor) => ({
                            value: ombor.id,
                            label: ombor.name ?? ombor.id,
                          }))}
                          buttonClassName={`${selectTugmasiKlassi} ${tugmaXatosi("warehouseId")}`}
                          dropdownClassName="[&>div>div]:text-center"
                          portal
                        />
                      </XatoliMaydon>
                    </div>
                  </div>

                  <div className="mt-3">
                    {kartaKor("shtrixkod") && (
                    <div className="relative">
                      <ScanLine size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        ref={skanInputRef}
                        value={skanMatni}
                        onChange={(event) => setSkanMatni(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "ArrowDown" && !event.nativeEvent.isComposing) {
                            // ↓ — birinchi qatorga (miqdoriga, mahsulot tanlanmagan bo'lsa mahsulot maydoniga) o'tadi.
                            event.preventDefault();
                            if (!fokusQoyish(0, "miqdor")) fokusQoyish(0, "mahsulot");
                            return;
                          }
                          if (event.key !== "Enter") return;
                          // Skaner kod + Enter yuboradi: forma yuborilmaydi, mahsulot qo'shiladi.
                          event.preventDefault();
                          if (!event.nativeEvent.isComposing) shtrixKodniQoshish();
                        }}
                        autoComplete="off"
                        placeholder={t("products.scanPlaceholder")}
                        aria-label={t("products.scanAriaLabel")}
                        className={cn(maydonKlassi, "pl-10 pr-10")}
                      />
                      {skanMatni && (
                        <button
                          type="button"
                          onClick={() => {
                            setSkanMatni("");
                            setSkanXabari(null);
                            skanInputRef.current?.focus();
                          }}
                          aria-label={t("actions.clear")}
                          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                    )}
                    {skanXabari && (
                      <p role="status" className={`mt-2 text-xs font-bold ${skanXabari.xato ? "text-red-600" : skanXabari.ogoh ? "text-amber-600" : "text-emerald-600"}`}>
                        {skanXabari.matn}
                      </p>
                    )}
                    {importXabari && (
                      <p role="status" className={`mt-2 text-xs font-bold ${importXabari.xato ? "text-red-600" : "text-emerald-600"}`}>
                        {importXabari.matn}
                      </p>
                    )}
                  </div>

                  {/* Narx turi, Umumiy birlik, Umumiy chegirma va Yakuniy summalar: foydalanuvchi ⋮⋮ tutqichdan sudrab jadval tepasiga yoki
                      ostiga qo'yadi (joylashuv foydalanuvchi bo'yicha saqlanadi — refresh va qayta kirishda ham qoladi). */}
                  <SotuvKartalari ixcham={qisqa}>
                  <SotuvJadvali>
                  {matnKor("klaviatura") && <p className="mt-3 hidden text-xs font-medium leading-5 text-slate-400 @min-[900px]:block">{t("products.keyboardHint")}</p>}

                  <div className="mt-4" style={qisqa ? undefined : ({ "--sotuv-ustunlar": ustunShabloni(korinadiganUstunlar) } as CSSProperties)}>
                    {qisqa ? (
                      // Qisqa: Mahsulot · Miqdor · Sotuv narxi · Jami (katalog narxi va chegirma ustunlari yo'q).
                      <div className={`hidden rounded-t-2xl border-2 border-slate-300 bg-slate-50 px-4 py-2.5 text-[11px] font-black uppercase tracking-wide text-slate-500 @min-[900px]:grid ${qisqaQatorUstunlari} @min-[900px]:gap-3`}>
                        <span>{t("table.number")}</span>
                        <span>{t("table.product")}</span>
                        <span>{t("table.quantity")}</span>
                        <span>{t("table.salePrice")}</span>
                        <span className="text-right">{t("table.total")}</span>
                        <span />
                      </div>
                    ) : (
                    // To'liq: ustunlarni sarlavhadan sudrab (yoki ⋮⋮ tutqichda ←/→) joyini o'zgartirish; № , Jami va o'chirish joyida qoladi.
                    <div data-sotuv-sarlavha className={`hidden items-center rounded-t-2xl border-2 border-slate-300 bg-slate-50 px-4 py-2 text-[11px] font-black uppercase tracking-wide text-slate-500 @min-[900px]:grid ${qatorUstunlari} @min-[900px]:gap-3`}>
                      <span style={{ order: 0 }}>{t("table.number")}</span>
                      {/* Kataklar DOM'da saqlangan tartibda qoladi (sudralayotgan katak ko'chirilsa brauzer pointer capture'ni yo'qotadi),
                          sudrash paytidagi oldindan ko'rish CSS `order` bilan. */}
                      {ustunTartibi.map((kalit) => (
                        <div
                          key={kalit}
                          {...ustunSudrash?.katakProps(kalit)}
                          style={{ order: korinadiganUstunlar.indexOf(kalit) + 1 }}
                          title={t("table.dragColumn")}
                          className={cn(
                            "group/ustun relative -mx-1.5 flex min-w-0 cursor-grab touch-pan-y select-none items-center rounded-lg px-1.5 py-1 transition hover:bg-white active:cursor-grabbing",
                            ustunSudrash?.sudralayotgan === kalit && "bg-white text-[#2563EB] shadow-md ring-2 ring-blue-200"
                          )}
                        >
                          <button
                            type="button"
                            {...ustunSudrash?.tutqichProps(kalit)}
                            aria-label={t("table.moveColumn", { nom: t(USTUN_YORLIQLARI[kalit]) })}
                            // Tutqich ustunlar orasidagi bo'shliqda turadi — tor ustun nomi ("Miqdor") kesilmaydi.
                            className="absolute -left-2.5 top-1/2 flex h-6 w-3.5 -translate-y-1/2 items-center justify-center rounded text-slate-300 transition group-hover/ustun:text-slate-500 focus-visible:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
                          >
                            <GripVertical size={13} aria-hidden />
                          </button>
                          <span className="truncate">{t(USTUN_YORLIQLARI[kalit])}</span>
                        </div>
                      ))}
                      <span className="text-right" style={{ order: 98 }}>{t("table.total")}</span>
                      <span className="flex justify-end" style={{ order: 99 }}>
                        {ustunSozlamasi && !ustunSozlamasi.standartmi && (
                          <button
                            type="button"
                            data-ustun-standart
                            onClick={() => ustunSozlamasi.saqlash(["mahsulot", "katalog", "sotuvNarxi", "miqdor", "chegirma"])}
                            title={t("table.resetColumns")}
                            aria-label={t("table.resetColumns")}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-[#2563EB]"
                          >
                            <RotateCcw size={14} aria-hidden />
                          </button>
                        )}
                      </span>
                    </div>
                    )}

                    <div ref={qatorlarRef} className="space-y-3 @min-[900px]:space-y-0 @min-[900px]:rounded-b-2xl @min-[900px]:border-2 @min-[900px]:border-slate-300">
                      {mahsulotlar.map((mahsulot, index) => {
                        const qoldiq = qatorQoldigi(mahsulot.qoldiqKaliti);
                        const miqdor = raqamgaAylantirish(mahsulot.quantity);
                        const qatorBirliklari = sotuvBirliklari(qoldiq?.birliklar);
                        const tanlanganBirlik = birlikTopish(qoldiq?.birliklar, mahsulot.birlikId);
                        const asosiyBirlikNomi = qoldiq?.birliklar?.find((birlik) => birlik.asosiy)?.qisqa ?? "";
                        // Qo'shimcha birlikda (pochka, korobka) faqat butun miqdor mumkin (kasrli birlik bundan mustasno).
                        const butunMiqdor = Boolean(tanlanganBirlik && !tanlanganBirlik.asosiy && !tanlanganBirlik.kasr);
                        const katalogNarxi = raqamgaAylantirish(mahsulot.price);
                        const ustama = raqamgaAylantirish(mahsulot.ustama);
                        // UI narxi asosiy birlikda (dona); holat va backend narxi tanlangan sotuv birligida qoladi.
                        const narxKoeff = tanlanganBirlik && !tanlanganBirlik.asosiy ? tanlanganBirlik.koeff : 1;
                        const donaNarxi = (qiymat: number) => Number((qiymat / narxKoeff).toFixed(6));
                        const narxBirligi = asosiyBirlikNomi || t("common.unit");
                        const oxirgiKirim = joriyKirimNarxlari?.get(mahsulot.modificationId);
                        // Bir dona narxi = katalog narxi + ustama.
                        const narx = qatorBirNarxi(mahsulot);
                        const chegirma = qatorChegirmasi(mahsulot);
                        const qatorJami = Math.max(miqdor * narx - chegirma, 0);
                        // Sotuv narxi = katalog narxi + ustama − chegirma / miqdor. Narxni pasaytirsangiz chegirma, oshirsangiz ustama avtomatik hisoblanadi.
                        const aniqSotuvNarxi = Math.max(narx - chegirma / Math.max(miqdor, 1), 0);
                        // Juda kichik musbat narx (o'girilgan 0.0001$) 0 ga yaxlitlanib ko'rinmaydi.
                        const sotuvNarxi = miqdor > 0 ? (Math.round(aniqSotuvNarxi * 100) / 100 || aniqSotuvNarxi) : narx;
                        const birDonaChegirma = Math.max(narx - sotuvNarxi, 0);
                        // Qator xatolari ko'rinadigan qator tartibida (server tanadagi tartibi qatorXatoQoidalari orqali o'giriladi).
                        const qatorXatosi = fx.xato(`items.${index}`);
                        // Sotuv narxi va miqdor kataklari: To'liq — narx, miqdor; Qisqa — miqdor, narx (DOM va Tab tartibi ham).
                        const narxKatagi = (
                                <div key="sotuvNarxi" className="min-w-0">
                                  <p className={mobilYorliqKlassi}>{t(sotuvVal === "USD" ? "labels.salePriceUsd" : "labels.salePrice")}</p>
                                  <XatoliMaydon xato={fx.xato(`items.${index}.price`)}>
                                  <SummaMaydoni
                                    disabled={narx <= 0}
                                    value={narxTahriri?.qator === index ? narxTahriri.matn : narx > 0 ? donaNarxi(sotuvNarxi) : ""}
                                    kasr={6}
                                    aria-label={`${t("table.salePrice")} / ${narxBirligi}`}
                                    data-sotuv-narx={index}
                                    onFocus={(event) => event.currentTarget.select()}
                                    onBlur={() => setNarxTahriri(null)}
                                    onKeyDown={(event) => {
                                      if (qatorKlavishlari(event, index, "narx")) return;
                                      if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                                      event.preventDefault();
                                      // Narx miqdordan keyin tursa (Qisqa doim) — keyingi qatorga, aks holda shu qatorning miqdoriga.
                                      if (narxMiqdordanKeyin) keyingiQatorgaOtish(index);
                                      else fokusSoralish(index, "miqdor");
                                    }}
                                    onChange={(qiymat) => {
                                      fx.tozala(`items.${index}.price`);
                                      setNarxTahriri({ qator: index, matn: qiymat });
                                      const kiritilgan = raqamgaAylantirish(qiymat) * narxKoeff;
                                      // Bo'sh yoki noto'g'ri qiymat katalog narxiga qaytaradi; katalogdan past narx chegirma, baland narx ustama bo'ladi.
                                      const { ustama: yangiUstama, chegirma: yangiChegirma } = kiritilganNarx({ katalog: katalogNarxi, kiritilgan, miqdor });
                                      const ustamaMatni = yangiUstama > 0 ? String(yangiUstama) : "";
                                      if (mahsulot.discountTuri === "foiz") {
                                        const foiz = kiritilgan > 0 && kiritilgan < katalogNarxi ? chegirmaFoizi(1, katalogNarxi, katalogNarxi - kiritilgan) : 0;
                                        mahsulotniYangilash(index, { ustama: ustamaMatni, discountFoiz: foiz > 0 ? String(foiz) : "", umumiyChegirmadan: false });
                                        return;
                                      }
                                      mahsulotniYangilash(index, { ustama: ustamaMatni, discount: yangiChegirma > 0 ? String(yangiChegirma) : "", umumiyChegirmadan: false });
                                    }}
                                    className={cn(
                                      maydonKlassi,
                                      birDonaChegirma > 0 && "border-emerald-300 text-emerald-700 focus:border-emerald-500 focus:ring-emerald-200",
                                      ustama > 0 && "border-amber-300 text-amber-700 focus:border-amber-500 focus:ring-amber-100"
                                    )}
                                    placeholder={t("placeholders.price")}
                                  />
                                  </XatoliMaydon>
                                  {matnKor("birlik") && <p className="mt-1 text-[11px] font-semibold text-slate-400">/ {narxBirligi}</p>}
                                </div>
                        );
                        const miqdorKatagi = (
                                <div key="miqdor" className="min-w-0">
                                  <p className={mobilYorliqKlassi}>{t("labels.quantity")}</p>
                                  <XatoliMaydon xato={fx.xato(`items.${index}.quantity`)}>
                                  <input
                                    type="number"
                                    min="0.001"
                                    step={butunMiqdor ? "any" : "0.001"}
                                    value={mahsulot.quantity}
                                    data-sotuv-miqdor={index}
                                    onChange={(event) => {
                                      fx.tozala(`items.${index}.quantity`);
                                      mahsulotniYangilash(index, { quantity: event.target.value });
                                    }}
                                    onKeyDown={(event) => {
                                      if (qatorKlavishlari(event, index, "miqdor")) return;
                                      if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                                      event.preventDefault();
                                      // Narx miqdordan keyin tursa (Qisqa doim) — shu qatorning sotuv narxi (narx o'chiq bo'lsa — keyingi qator).
                                      if (narxMiqdordanKeyin && fokusQoyish(index, "narx")) return;
                                      keyingiQatorgaOtish(index);
                                    }}
                                    className={cn(maydonKlassi, qoldiqOgohlantirishlari.has(index) && "border-amber-300 focus:border-amber-500 focus:ring-amber-100")}
                                    placeholder={t("placeholders.quantity")}
                                  />
                                  </XatoliMaydon>
                                  {qoldiqOgohlantirishlari.has(index) && (
                                    <p
                                      data-qoldiq-ogohlantirish={index}
                                      className="mt-1 inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold leading-4 text-amber-700"
                                      title={t("stockWarning.row", {
                                        available: qoldiqOgohlantirishlari.get(index)!.mavjud.toLocaleString("uz-UZ", { maximumFractionDigits: 3 }),
                                        requested: qoldiqOgohlantirishlari.get(index)!.talab.toLocaleString("uz-UZ", { maximumFractionDigits: 3 }),
                                      })}
                                    >
                                      ⚠ {t("stockWarning.rowShort", {
                                        available: qoldiqOgohlantirishlari.get(index)!.mavjud.toLocaleString("uz-UZ", { maximumFractionDigits: 3 }),
                                      })}
                                    </p>
                                  )}
                                  {qatorBirliklari.length > 0 && (
                                    <div className="mt-1.5">
                                      <select
                                        aria-label={t("labels.unit")}
                                        value={mahsulot.birlikId}
                                        onChange={(event) => birlikniOzgartirish(index, event.target.value)}
                                        className="h-9 w-full min-w-0 rounded-xl border-2 border-slate-300 bg-white px-1 text-[11px] font-bold text-slate-700 outline-none focus:border-[#2563EB]"
                                      >
                                        {qatorBirliklari.map((birlik) => (
                                          <option key={birlik.unitId} value={birlik.asosiy ? "" : birlik.unitId}>{birlik.qisqa || birlik.nomi}</option>
                                        ))}
                                      </select>
                                      {matnKor("birlik") && tanlanganBirlik && !tanlanganBirlik.asosiy && miqdor > 0 && (
                                        <p className="mt-1 text-[11px] font-semibold text-slate-400">
                                          {t("products.baseEquivalent", { qty: asosiyMiqdor(tanlanganBirlik, miqdor).toLocaleString("uz-UZ", { maximumFractionDigits: 3 }), unit: asosiyBirlikNomi })}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                        );
                        // Ustun kataklari: qatorda foydalanuvchi tartibida chiziladi (DOM va Tab tartibi ham ko'ringanidek).
                        const kataklar: Record<SotuvUstuni, ReactNode> = {
                          mahsulot: (
<div key="mahsulot" className="min-w-0 sm:col-span-2 @min-[900px]:col-span-1">
                              <p className={mobilYorliqKlassi}>{t("labels.product")}</p>
                              <div className="flex items-start gap-2">
                                {!qisqa && (
                                <button
                                  type="button"
                                  className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 transition hover:border-[#2563EB] hover:text-[#2563EB] sm:flex @min-[900px]:hidden @min-[1100px]:flex"
                                  title={t("products.imageButtonTitle")}
                                  aria-label={t("labels.image")}
                                >
                                  <ImageIcon size={18} />
                                </button>
                                )}
                                <div
                                  className="min-w-0 flex-1"
                                  data-sotuv-mahsulot={index}
                                  onKeyDownCapture={(event) => {
                                    // Faqat shu maydonning o'z tugmasidan kelgan klavishlar (ochiq ro'yxatniki emas).
                                    if (!event.currentTarget.contains(event.target as Node)) return;
                                    if (qatorKlavishlari(event, index, "mahsulot")) event.stopPropagation();
                                  }}
                                >
                                  <XatoliMaydon xato={fx.xato(`items.${index}.modificationId`)}>
                                  <SavdoSelect
                                    value={mahsulot.qoldiqKaliti}
                                    onChange={(value) => {
                                      modifikatsiyaniTanlash(index, value);
                                      // Mahsulot tanlangach fokus shu qatorning miqdoriga o'tadi.
                                      fokusSoralish(index, "miqdor");
                                    }}
                                    tezTanlash={(value) => tezQoshish(index, value)}
                                    klaviatura
                                    ochishSorovi={fokusSorovi?.maydon === "mahsulot" && fokusSorovi.qator === index ? fokusSorovi.n : 0}
                                    placeholder={t("placeholders.selectProduct")}
                                    options={mahsulotOptionlari(mahsulot)}
                                    selectedLabel={(() => {
                                      const nom = katalogNomlari.get(mahsulot.qoldiqKaliti) ?? mahsulot.saqlanganNom;
                                      return mahsulot.qoldiqKaliti && nom ? (
                                        <span className="line-clamp-2 whitespace-normal break-words text-[13px] font-semibold leading-[1.2] text-slate-800">{nom}</span>
                                      ) : undefined;
                                    })()}
                                    buttonClassName={`${selectTugmasiKlassi} h-auto min-h-11 py-1 ${tugmaXatosi(`items.${index}.modificationId`)}`}
                                    dropdownClassName="[&>div>div]:text-center min-w-[600px] max-w-[min(720px,calc(100vw-32px))]"
                                    portal
                                  />
                                  </XatoliMaydon>
                                  {matnKor("qoldiq") && (
                                  <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                                    {t("labels.availableStock")}:{" "}
                                    <span className="font-bold text-[#2563EB]">
                                      {qoldiq ? (qoldiq.birliklar && qoldiq.birliklar.length > 1 ? qoldiqMatni(qoldiqMiqdori(qoldiq), qoldiq.birliklar) : `${qoldiqMiqdori(qoldiq)} ${qoldiqBirligi(qoldiq, t)}`) : "—"}
                                    </span>
                                  </p>
                                  )}
                                  {joriyKirimNarxlari && mahsulot.modificationId && (
                                    <div className="mt-1 break-words text-xs font-semibold text-slate-500">
                                      <p>
                                        {t("labels.lastPurchasePrice")}{": "}
                                        <span className="font-bold text-slate-700">
                                          {oxirgiKirim ? `${aslValyutadagiSumma(oxirgiKirim.price, oxirgiKirim.currency)} / ${narxBirligi}` : "—"}
                                        </span>
                                      </p>
                                      {oxirgiKirim?.unit && (
                                        <p>
                                          {aslValyutadagiSumma(oxirgiKirim.unit.price, oxirgiKirim.currency)} / {oxirgiKirim.unit.name}
                                          {` (${ASL_NARX_FORMATI.format(Number(oxirgiKirim.unit.factor))} ${narxBirligi})`}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ),
                          katalog: qisqa ? null : (
<div key="katalog" className="min-w-0">
                              <p className={mobilYorliqKlassi}>{t(sotuvVal === "USD" ? "labels.priceUsd" : "labels.price")}</p>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={mahsulot.price === "" ? "" : donaNarxi(katalogNarxi)}
                                aria-label={`${t("table.catalogPrice")} / ${narxBirligi}`}
                                readOnly
                                disabled
                                title={t("labels.priceLocked")}
                                className={maydonKlassi}
                                placeholder={t("placeholders.price")}
                              />
                              <p className="mt-1 text-[11px] font-semibold text-slate-400">/ {narxBirligi}</p>
                              <NarxTuriTanlovi
                                kichik
                                qiymat={mahsulot.priceType}
                                disabled={!mahsulot.modificationId}
                                holat={(tur) => ({ ruxsat: turRuxsati(tur), narxBor: turNarxi(qoldiq, tur, kurs) !== null })}
                                onChange={(tur) => qatorNarxTuriniOzgartirish(index, tur)}
                              />
                              {sotuvVal === "UZS" && qoldiq?.valyuta && qoldiq.valyuta.kurs !== null && (
                                <p className="mt-1 text-[11px] font-semibold text-slate-400">
                                  {t("products.usdHint", { usd: dollarNarxi(qoldiq.valyuta), kurs: qoldiq.valyuta.kurs.toLocaleString("uz-UZ", { maximumFractionDigits: 2 }) })}
                                </p>
                              )}
                            </div>
                          ),
                          sotuvNarxi: narxKatagi,
                          miqdor: miqdorKatagi,
                          chegirma: qisqaKorsat(`items.${index}.discount`) ? (
<div key="chegirma" className={cn("min-w-0", qisqa && "sm:col-span-2 @min-[900px]:order-last @min-[900px]:col-span-full")}>
                              <p className={mobilYorliqKlassi}>{t(sotuvVal === "USD" ? "labels.discountUsd" : "labels.discount")}</p>
                              <XatoliMaydon xato={fx.xato(`items.${index}.discount`)}>
                              <div className="relative">
                                <SummaMaydoni
                                  value={mahsulot.discountTuri === "foiz" ? mahsulot.discountFoiz : mahsulot.discount}
                                  data-sotuv-chegirma={index}
                                  onChange={(qiymat) => {
                                    fx.tozala(`items.${index}.discount`);
                                    mahsulotniYangilash(
                                      index,
                                      // Qo'lda o'zgartirilgan qator umumiy chegirmadan ajraladi ("Aralash").
                                      mahsulot.discountTuri === "foiz"
                                        ? { discountFoiz: raqamgaAylantirish(qiymat) > 100 ? "100" : qiymat, umumiyChegirmadan: false }
                                        : { discount: qiymat, umumiyChegirmadan: false }
                                    );
                                  }}
                                  onKeyDown={(event) => {
                                    if (qatorKlavishlari(event, index, "chegirma")) return;
                                    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                                    event.preventDefault();
                                    keyingiQatorgaOtish(index);
                                  }}
                                  title={mahsulot.discountTuri === "foiz" ? t("discountUnit.percentTitle") : t(sotuvVal === "USD" ? "labels.discountUsd" : "labels.discount")}
                                  className={cn(maydonKlassi, "pr-[88px]")}
                                  placeholder="0"
                                />
                                <div
                                  role="group"
                                  aria-label={t("discountUnit.label")}
                                  className="absolute right-1.5 top-1/2 flex -translate-y-1/2 gap-0.5 rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold"
                                >
                                  {(["sum", "foiz"] as const).map((birlik) => (
                                    <button
                                      key={birlik}
                                      type="button"
                                      aria-pressed={mahsulot.discountTuri === birlik}
                                      onClick={() => chegirmaBirliginiOzgartirish(index, birlik)}
                                      className={cn(
                                        "rounded-md px-1.5 py-1 transition",
                                        mahsulot.discountTuri === birlik
                                          ? "bg-white text-[#2563EB] shadow-sm ring-2 ring-blue-200"
                                          : "text-slate-500 hover:text-slate-800"
                                      )}
                                    >
                                      {birlik === "foiz" ? "%" : t(sotuvVal === "USD" ? "table.currencySuffixUsd" : "table.currencySuffix")}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              </XatoliMaydon>
                              {mahsulot.discountTuri === "foiz" && chegirma > 0 && (
                                <p className="mt-1 text-[11px] font-semibold text-emerald-600">= {pulniFormatlash(chegirma, sotuvVal)}</p>
                              )}
                            </div>
                          ) : null,
                        };

                        return (
                          <div
                            key={index}
                            className={`grid grid-cols-1 gap-3 rounded-2xl border-2 border-slate-300 bg-white p-3.5 transition sm:grid-cols-2 @min-[900px]:items-start @min-[900px]:rounded-none @min-[900px]:border-0 @min-[900px]:border-b-2 @min-[900px]:border-slate-200 @min-[900px]:px-4 @min-[900px]:py-3 @min-[900px]:last:border-b-0 ${qisqa ? qisqaQatorUstunlari : qatorUstunlari} ${qatorXatosi ? xatoRamkasi : ""}`}
                          >
                            <div className="flex items-center justify-between sm:col-span-2 @min-[900px]:col-span-1 @min-[900px]:block @min-[900px]:pt-3">
                              <span className="text-sm font-black text-slate-400">
                                <span className="@min-[900px]:hidden">#</span>
                                {index + 1}
                              </span>
                              <button
                                type="button"
                                disabled={mahsulotlar.length === 1}
                                onClick={() => qatorniOchirish(index)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-red-50 text-red-500 transition hover:bg-red-100 disabled:opacity-30 @min-[900px]:hidden"
                                aria-label={t("products.removeRowAriaLabel")}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>

                            {korinadiganUstunlar.map((kalit) => kataklar[kalit])}

                            <div className="min-w-0 @min-[900px]:pt-3 @min-[900px]:text-right">
                              <p className={mobilYorliqKlassi}>{t("labels.rowTotal")}</p>
                              <p className="flex h-11 items-center rounded-xl bg-emerald-50 px-3.5 text-sm font-black text-emerald-600 ring-2 ring-emerald-200 @min-[900px]:h-auto @min-[900px]:justify-end @min-[900px]:bg-transparent @min-[900px]:p-0 @min-[900px]:ring-0">
                                <span className="truncate">{pulniFormatlash(qatorJami, sotuvVal)}</span>
                              </p>
                            </div>

                            <div className="hidden @min-[900px]:flex @min-[900px]:justify-end @min-[900px]:pt-1.5">
                              <button
                                type="button"
                                disabled={mahsulotlar.length === 1}
                                onClick={() => qatorniOchirish(index)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-red-500 transition hover:bg-red-50 disabled:opacity-30"
                                aria-label={t("products.removeRowAriaLabel")}
                              >
                                <Trash2 size={17} />
                              </button>
                            </div>

                            {matnKor("chegirmaIzohi") && ustama > 0 && miqdor > 0 && (
                              <p className="rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-700 ring-2 ring-amber-100 @min-[900px]:col-span-full">
                                {t("products.autoMarkupHint", {
                                  katalog: pulniFormatlash(donaNarxi(katalogNarxi), sotuvVal),
                                  sotuv: pulniFormatlash(donaNarxi(narx), sotuvVal),
                                  bir: pulniFormatlash(donaNarxi(ustama), sotuvVal),
                                  jami: pulniFormatlash(ustama * miqdor, sotuvVal),
                                })}
                              </p>
                            )}

                            {matnKor("chegirmaIzohi") && birDonaChegirma > 0 && miqdor > 0 && ustama <= 0 && (
                              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 ring-2 ring-emerald-200 @min-[900px]:col-span-full">
                                {t("products.autoDiscountHint", {
                                  katalog: pulniFormatlash(donaNarxi(narx), sotuvVal),
                                  sotuv: pulniFormatlash(donaNarxi(sotuvNarxi), sotuvVal),
                                  bir: pulniFormatlash(donaNarxi(birDonaChegirma), sotuvVal),
                                  jami: pulniFormatlash(chegirma, sotuvVal),
                                })}
                              </p>
                            )}

                            {qatorXatosi && (
                              <div className="sm:col-span-2 @min-[900px]:col-span-full">
                                <MaydonXatosi matn={qatorXatosi} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {fx.xato("items") && (
                      <div className="mt-3">
                        <MaydonXatosi matn={fx.xato("items")} />
                      </div>
                    )}
                    {qoldiqOgohlantirishlari.size > 0 && (
                      <p role="status" data-qoldiq-xulosa className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                        ⚠ {t("stockWarning.summary", { count: qoldiqOgohlantirishlari.size })}
                      </p>
                    )}
                    {qisqa && !kartaKor("umumiyChegirma") && tannarxdanArzonSoni > 0 && (
                      <p role="status" data-qisqa-tannarx className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                        ⚠ {t("generalDiscount.belowCost", { count: tannarxdanArzonSoni })}
                      </p>
                    )}
                    {qisqa && !kartaKor("xulosa") && matnKor("tolovIzohi") && (
                      <p className="mt-3 text-xs font-medium leading-5 text-slate-500">{t("summary.paymentHint")}</p>
                    )}
                    {qisqa && !kartaKor("xulosa") && <div ref={xulosaKartasiRef} aria-hidden className="h-px" />}
                  </div>

                  </SotuvJadvali>
                  {kartaKor("narxTuri") && (
                  <SotuvKartasi kalit="narxTuri" nom={t("priceTypes.label")}>
                  <div data-umumiy-narx-turi className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-slate-50 p-3 ring-2 ring-slate-300">
                    <span className="text-sm font-bold text-slate-600">{t("priceTypes.label")}</span>
                    <NarxTuriTanlovi
                      qiymat={narxTuri}
                      holat={(tur) => ({ ruxsat: turRuxsati(tur), narxBor: true })}
                      onChange={narxTuriniTanlash}
                    />
                    {matnKor("kartaIzohi") && <p className="min-w-[200px] flex-1 text-xs font-medium leading-5 text-slate-500">{t("priceTypes.hint")}</p>}
                    {narxXabari && (
                      <p role="status" className="basis-full text-xs font-bold text-amber-600">
                        {narxXabari}
                      </p>
                    )}
                  </div>
                  </SotuvKartasi>
                  )}

                  {/* Umumiy birlik: faqat qo'shimcha birligi (korobka, qop...) bor tovarlar bo'lsa ko'rinadi. */}
                  {kartaKor("umumiyBirlik") && (
                  <SotuvKartasi kalit="umumiyBirlik" nom={t("generalUnit.label")}>
                  {umumiyBirlikVariantlari.length > 0 && (
                    <div data-umumiy-birlik className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-slate-50 p-3 ring-2 ring-slate-300">
                      <span className="text-sm font-bold text-slate-600">{t("generalUnit.label")}</span>
                      <div role="radiogroup" aria-label={t("generalUnit.label")} className="inline-flex flex-wrap gap-0.5 rounded-xl bg-slate-100 p-1">
                        {[{ unitId: "", nom: t("generalUnit.base") }, ...umumiyBirlikVariantlari].map(({ unitId, nom }) => {
                          const faol = umumiyBirlik === unitId;
                          return (
                            <button
                              key={unitId || "asosiy"}
                              type="button"
                              role="radio"
                              aria-checked={faol}
                              data-umumiy-birlik-variant={unitId || "asosiy"}
                              title={unitId ? t("generalUnit.optionTitle", { unit: nom }) : t("generalUnit.baseTitle")}
                              onClick={() => umumiyBirlikniTanlash(unitId)}
                              className={cn(
                                "rounded-lg px-4 py-2 text-xs font-bold transition",
                                faol ? "bg-white text-[#2563EB] shadow-sm ring-2 ring-blue-200" : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
                              )}
                            >
                              {nom}
                            </button>
                          );
                        })}
                      </div>
                      {matnKor("kartaIzohi") && <p className="min-w-[200px] flex-1 text-xs font-medium leading-5 text-slate-500">{t("generalUnit.hint")}</p>}
                      {birlikXabari && (
                        <p role="status" className="basis-full text-xs font-bold text-amber-600">
                          {birlikXabari}
                        </p>
                      )}
                    </div>
                  )}
                  </SotuvKartasi>
                  )}

                  {kartaKor("umumiyChegirma") && (
                  <SotuvKartasi kalit="umumiyChegirma" nom={t("generalDiscount.label")} majburiy={umumiyFoiz > 0 || umumiySumma > 0}>
                  <div data-umumiy-chegirma className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-slate-50 p-3 ring-2 ring-slate-300">
                    <span className="text-sm font-bold text-slate-600">{t("generalDiscount.label")}</span>
                    <div className="flex items-center gap-1.5">
                      <div className="relative w-40">
                        <SummaMaydoni
                          value={umumiyCheg.qiymat}
                          data-umumiy-chegirma-qiymat
                          onChange={(qiymat) => umumiyChegirmaniOrnatish(umumiyCheg.tur, qiymat)}
                          aria-label={t("generalDiscount.label")}
                          title={umumiyCheg.tur === "foiz" ? t("discountUnit.percentTitle") : t(sotuvVal === "USD" ? "labels.discountUsd" : "labels.discount")}
                          placeholder="0"
                          className={cn(maydonKlassi, "pr-[76px]")}
                        />
                        <div
                          role="group"
                          aria-label={t("generalDiscount.unit")}
                          className="absolute right-1.5 top-1/2 flex -translate-y-1/2 gap-0.5 rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold"
                        >
                          {(["foiz", "sum"] as const).map((tur) => (
                            <button
                              key={tur}
                              type="button"
                              aria-pressed={umumiyCheg.tur === tur}
                              onClick={() => umumiyTuriniAlmashtirish(tur)}
                              className={cn(
                                "rounded-md px-1.5 py-1 transition",
                                umumiyCheg.tur === tur ? "bg-white text-[#2563EB] shadow-sm ring-2 ring-blue-200" : "text-slate-500 hover:text-slate-800"
                              )}
                            >
                              {tur === "foiz" ? "%" : t(sotuvVal === "USD" ? "table.currencySuffixUsd" : "table.currencySuffix")}
                            </button>
                          ))}
                        </div>
                      </div>
                      {(umumiyFoiz > 0 || umumiySumma > 0) && (
                        <button
                          type="button"
                          onClick={umumiyChegirmaniOlibTashlash}
                          aria-label={t("generalDiscount.clear")}
                          title={t("generalDiscount.clear")}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[5, 10, 15, 20].map((foiz) => (
                        <button
                          key={foiz}
                          type="button"
                          aria-pressed={umumiyFoiz === foiz}
                          onClick={() => umumiyChegirmaniOrnatish("foiz", String(foiz))}
                          className={cn(
                            "rounded-full px-3 py-1.5 text-xs font-bold transition",
                            umumiyFoiz === foiz
                              ? "bg-[#2563EB] text-white shadow-sm"
                              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#2563EB] hover:ring-blue-200"
                          )}
                        >
                          {foiz}%
                        </button>
                      ))}
                    </div>
                    {umumiyAralash && (
                      <span title={t("generalDiscount.mixedTitle")} className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                        {t("generalDiscount.mixed")}
                      </span>
                    )}
                    {umumiyUlushJami > 0 && (
                      <span className="text-xs font-bold text-emerald-600">
                        {t("generalDiscount.applied", { summa: pulniFormatlash(umumiyUlushJami, sotuvVal) })}
                      </span>
                    )}
                    {matnKor("chegirmaIzohi") && (
                    <p className="basis-full text-xs font-medium leading-5 text-slate-500">
                      {t(umumiyCheg.tur === "sum" ? "generalDiscount.hintSum" : "generalDiscount.hint")}
                    </p>
                    )}
                    {tannarxdanArzonSoni > 0 && (
                      <p role="status" className="basis-full rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                        {t("generalDiscount.belowCost", { count: tannarxdanArzonSoni })}
                      </p>
                    )}
                  </div>
                  </SotuvKartasi>
                  )}

                  {kartaKor("xulosa") && (
                  <SotuvKartasi kalit="xulosa" nom={t("cardLayout.summary")}>
                  <div>
                  <div ref={xulosaKartasiRef} className={qisqa ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-3 @min-[900px]:grid-cols-4"}>
                    <XulosaKarta ikonka={Package} nom={t("summary.productsCount")} qiymat={String(mahsulotlarSoni)} ton="kok" />
                    <MiqdorXulosaKarta nom={t("summary.totalQuantity")} guruhlar={birlikMiqdorlari} />
                    {!qisqa && (
                      <>
                    <XulosaKarta ikonka={Percent} nom={t("summary.discount")} qiymat={pulniFormatlash(umumiyChegirma, sotuvVal)} ton="yashil" />
                    <XulosaKarta ikonka={Wallet} nom={t("summary.grandTotal")} qiymat={pulniFormatlash(jami, sotuvVal)} ton="asosiy" izoh={jamiEkvivalenti} />
                      </>
                    )}
                  </div>
                  {matnKor("tolovIzohi") && <p className="mt-3 text-xs font-medium leading-5 text-slate-500">{t("summary.paymentHint")}</p>}
                  </div>
                  </SotuvKartasi>
                  )}
                  </SotuvKartalari>

                  {omborlar.length === 0 && (
                    <div className="mt-4 rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-700">
                      {modalMatnlari.stockWarning}
                    </div>
                  )}

                  {(kartaKor("izoh") || qisqaKorsat("note")) && (
                  <XatoliMaydon xato={fx.xato("note")}>
                  <label className="mt-5 grid gap-1.5">
                    <span className="flex items-center justify-between gap-3">
                      <span className={yorliqKlassi}>{t("comment.label")}</span>
                      <span className="text-xs font-semibold tabular-nums text-slate-400">{izoh.length}/{IZOH_MAKS_UZUNLIK}</span>
                    </span>
                    <textarea
                      value={izoh}
                      onChange={(event) => {
                        fx.tozala("note");
                        setIzoh(event.target.value.slice(0, IZOH_MAKS_UZUNLIK));
                      }}
                      maxLength={IZOH_MAKS_UZUNLIK}
                      rows={3}
                      placeholder={t("comment.placeholder")}
                      className={cn(maydonKlassi, "h-auto min-h-[88px] resize-y py-3 font-medium")}
                    />
                  </label>
                  </XatoliMaydon>
                  )}
                </section>

                <section data-faoliyat-karta className={cn(kartaKlassi, qisqa && "hidden")}>
                  <KartaBoshi ikonka={CalendarCheck} sarlavha={t("sections.activity")} />
                  <nav className="mb-4 flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-50 p-1.5 text-sm font-semibold text-slate-500 ring-2 ring-slate-200">
                    {faoliyatTablar.map((tab) => {
                      const Ikonka = faoliyatTabIkonkalari[tab] ?? CalendarCheck;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => {
                            setFaolTab(tab);
                            setFaoliyatOchiq(true);
                            setFaoliyatSaqlangan(false);
                          }}
                          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 transition ${
                            faolTab === tab && faoliyatOchiq
                              ? "bg-white text-[#2563EB] shadow-sm ring-2 ring-orange-100"
                              : "hover:bg-white/70 hover:text-[#2563EB]"
                          }`}
                        >
                          <Ikonka size={16} />
                          {t(faoliyatTabKalitlari[tab] ?? tab)}
                        </button>
                      );
                    })}
                  </nav>

                  {!faoliyatOchiq ? (
                    <button
                      type="button"
                      onClick={() => setFaoliyatOchiq(true)}
                      className="flex h-14 w-full items-center gap-3 rounded-xl border-2 border-orange-200 bg-[#F8FAFC]/60 px-5 text-left text-slate-400 transition-all duration-300 ease-in-out hover:-translate-y-0.5 hover:border-orange-200 hover:bg-orange-50 hover:shadow-sm"
                    >
                      <PenLine size={18} className="shrink-0 text-slate-300" />
                      <span>{t("activity.collapsedPlaceholder")}</span>
                    </button>
                  ) : (
                    <div className="animate-in slide-in-from-top-2 fade-in-0 duration-300">
                      <div className={`rounded-2xl border-2 border-orange-300 bg-gradient-to-br from-white to-[#F8FAFC] p-4 shadow-inner transition-all duration-300 ease-in-out focus-within:ring-4 focus-within:ring-orange-100 ${fx.xato("assigneeId") ? xatoRamkasi : ""}`}>
                        <div className="flex items-start gap-4">
                          <div className="min-w-0 flex-1">
                            <input
                              value={faoliyatSarlavha}
                              onChange={(event) => {
                                setFaoliyatSarlavha(event.target.value);
                                setFaoliyatSaqlangan(false);
                              }}
                              placeholder={
                                faoliyatMatnlari[faolTab] ? t(faoliyatMatnlari[faolTab].title) : t("activity.namePlaceholderFallback")
                              }
                              autoFocus
                              className="h-10 w-full bg-transparent text-base text-slate-700 outline-none placeholder:text-slate-700"
                            />
                            <textarea
                              value={faoliyatTafsilot}
                              onChange={(event) => {
                                setFaoliyatTafsilot(event.target.value);
                                setFaoliyatSaqlangan(false);
                              }}
                              rows={3}
                              placeholder={
                                faoliyatMatnlari[faolTab]
                                  ? t(faoliyatMatnlari[faolTab].placeholder)
                                  : t("activity.detailsPlaceholderFallback")
                              }
                              className="mt-4 min-h-[72px] w-full resize-none bg-transparent text-sm text-slate-600 outline-none placeholder:text-slate-400"
                            />
                          </div>
                          <div className="flex h-10 shrink-0 items-center gap-2 text-slate-400">
                            <span className="h-3 w-3 shrink-0 rounded-full bg-amber-400 ring-4 ring-amber-50" />
                            <SavdoSelect
                              value={responsibleId}
                              onChange={(value) => {
                                fx.tozala("assigneeId");
                                setResponsibleId(value);
                                setFaoliyatSaqlangan(false);
                              }}
                              placeholder={t("labels.responsible")}
                              options={xodimlar.map((xodim) => ({
                                value: xodim.id,
                                searchLabel: xodimNomi(xodim, t),
                                label: (
                                  <span className="flex min-w-0 items-center gap-3">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-black text-[#2563EB]">
                                      {xodimBoshHarflari(xodim, t) || <UserRound size={15} />}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate">{xodimNomi(xodim, t)}</span>
                                  </span>
                                ),
                              }))}
                              selectedLabel={
                                tanlanganXodim ? (
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center text-center text-xs font-black leading-none">
                                    {xodimBoshHarflari(tanlanganXodim, t)}
                                  </span>
                                ) : (
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center leading-none">
                                    <UserRound size={18} className="block shrink-0" />
                                  </span>
                                )
                              }
                              className="w-9 shrink-0"
                              buttonClassName="h-9 w-9 justify-center gap-0 rounded-full border-0 bg-orange-100 p-0 text-center text-[#2563EB] shadow-none [&>span]:flex [&>span]:h-9 [&>span]:w-9 [&>span]:items-center [&>span]:justify-center hover:bg-orange-200 focus:ring-orange-100"
                              dropdownClassName="[&>div>div]:text-center min-w-[260px]"
                              portal
                              hideChevron
                            />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setSanaMenyuOchiq((joriy) => !joriy)}
                              className={`inline-flex h-10 items-center gap-2 rounded-xl border-2 bg-white px-3 text-sm font-semibold text-slate-700 transition ${
                                sanaMenyuOchiq ? "border-[#2563EB] ring-4 ring-orange-100" : "border-slate-300 hover:border-orange-200"
                              }`}
                              aria-expanded={sanaMenyuOchiq}
                            >
                              <CalendarDays size={16} className="shrink-0 text-slate-400" />
                              {faoliyatSanasiMatni(faoliyatSana, faoliyatSoat, t)}
                              <ChevronDown size={15} className={`shrink-0 text-slate-400 transition ${sanaMenyuOchiq ? "rotate-180" : ""}`} />
                            </button>
                            {sanaMenyuOchiq && (
                              <>
                                <button
                                  type="button"
                                  aria-label={t("actions.cancel")}
                                  className="fixed inset-0 z-30 cursor-default"
                                  onClick={() => setSanaMenyuOchiq(false)}
                                />
                                <div className="absolute left-0 top-12 z-40 w-72 rounded-2xl bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,.16)] ring-2 ring-orange-100">
                                  <label className="grid gap-1.5 text-xs font-bold text-slate-500">
                                    {t("activity.dateLabel")}
                                    <input
                                      type="date"
                                      value={faoliyatSana}
                                      onChange={(event) => {
                                        setFaoliyatSana(event.target.value);
                                        setFaoliyatSaqlangan(false);
                                      }}
                                      className="h-10 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-orange-100"
                                    />
                                  </label>
                                  <label className="mt-3 grid gap-1.5 text-xs font-bold text-slate-500">
                                    {t("activity.timeLabel")}
                                    <input
                                      type="time"
                                      value={faoliyatSoat}
                                      onChange={(event) => {
                                        setFaoliyatSoat(event.target.value);
                                        setFaoliyatSaqlangan(false);
                                      }}
                                      className="h-10 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-orange-100"
                                    />
                                  </label>
                                  <div className="mt-3 flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFaoliyatSana(bugungiSana());
                                        setFaoliyatSoat("15:00");
                                        setFaoliyatSaqlangan(false);
                                      }}
                                      className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-500 transition hover:bg-slate-100"
                                    >
                                      {t("activity.resetDate")}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setSanaMenyuOchiq(false)}
                                      className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-black text-white transition hover:bg-[#1D4ED8]"
                                    >
                                      {t("activity.dateDone")}
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-orange-50 hover:text-[#2563EB]"
                            title={t("activity.reminderTitle")}
                          >
                            <Bell size={18} />
                          </button>
                        </div>
                      </div>
                      {fx.xato("assigneeId") && (
                        <div className="mt-3">
                          <MaydonXatosi matn={fx.xato("assigneeId")} />
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            if (!faoliyatSarlavha.trim()) {
                              const faolTabMatni = faoliyatMatnlari[faolTab];
                              setFaoliyatSarlavha(faolTabMatni ? t(faolTabMatni.title) : "");
                            }
                            setFaoliyatSaqlangan(true);
                          }}
                          className="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-bold uppercase text-white transition hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-md"
                        >
                          {t("actions.save")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFaoliyatSarlavha("");
                            setFaoliyatTafsilot("");
                            setFaoliyatSana(bugungiSana());
                            setFaoliyatSoat("15:00");
                            setFaoliyatSaqlangan(false);
                            setFaoliyatOchiq(false);
                            fx.tozala("assigneeId");
                          }}
                          className="text-xs font-bold uppercase text-slate-600 transition hover:text-slate-900"
                        >
                          {t("actions.cancel")}
                        </button>
                        {faoliyatSaqlangan && (
                          <span className="text-xs font-bold text-emerald-600">
                            {t("activity.savedNotice")}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {tahrir && <QoralamaFaoliyatlari customerId={customerId} clientCompanyId={clientCompanyId} />}
                </section>
              </div>
            </div>
          </div>

          <footer className="shrink-0 border-t-2 border-slate-300 bg-white px-4 py-3 sm:px-7">
            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
              {qisqa && (
                <div data-qisqa-jami className="mr-auto min-w-0 basis-full sm:basis-auto">
                  <p className="text-xs font-bold text-slate-500">{t("summary.grandTotal")}</p>
                  <p className="truncate text-xl font-black tabular-nums text-[#0F172A]">{pulniFormatlash(jami, sotuvVal)}</p>
                  {jamiEkvivalenti && <p data-jami-ekvivalent className="truncate text-xs font-semibold tabular-nums text-slate-400">{jamiEkvivalenti}</p>}
                  {umumiyChegirma > 0 && (
                    <p className="text-xs font-bold text-emerald-600">{t("viewMode.discountLine", { summa: pulniFormatlash(umumiyChegirma, sotuvVal) })}</p>
                  )}
                </div>
              )}
              {!qisqa && ozgarishlarSoni > 0 && (
                <p role="status" className="mr-auto flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                  {t("unsaved.indicator", { count: ozgarishlarSoni })}
                </p>
              )}
              {!qisqa && (
              <button
                type="button"
                onClick={formaniTozalash}
                disabled={formaBandmi}
                className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-extrabold sm:h-12 sm:px-5 text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={17} />
                <span className="sr-only sm:not-sr-only">{t("actions.clear")}</span>
              </button>
              )}
              <button
                type="button"
                data-modal-yopish onClick={onYopish}
                className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-extrabold text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 sm:h-12 sm:px-5"
              >
                <X size={17} />
                <span className="sr-only sm:not-sr-only">{t("actions.close")}</span>
              </button>
              <button
                ref={saqlashTugmasiRef}
                type="submit"
                disabled={amalBajarilmoqda || omborlar.length === 0}
                className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-sm font-extrabold sm:h-12 sm:min-w-[160px] sm:flex-none sm:px-7 text-white shadow-[0_10px_22px_rgba(37,99,235,.30)] transition hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {amalBajarilmoqda ? <LoaderCircle size={17} className="animate-spin" /> : <Check size={18} strokeWidth={3} />}
                <span className="whitespace-nowrap">{modalMatnlari.submitLabel}</span>
              </button>
            </div>
          </footer>
        </form>
      </div>
    </AppModal>
    {katalogOchiq && (
      <KatalogOynasi
        variantlar={katalogOptionlariRoyxati}
        qoldiqSoni={katalogQoldiqSoni}
        narx={katalogNarxi}
        modificationId={katalogModifikatsiyaId}
        narxMatni={(summa) => pulniFormatlash(summa, sotuvVal)}
        omborTanlanmagan={!warehouseId}
        onQoshish={katalogdanQoshish}
        onYopish={() => setKatalogOchiq(false)}
      />
    )}
    {mijozQoshishOchiq && <XaridorModal
      boshlangich={null}
      boshlangichMatn={mijozQidiruvMatni}
      kompaniyalar={mijozKompaniyalari.map((item) => kompaniyaniUiGa({ id: item.id, name: kompaniyaNomi(item), phone: item.phone }))}
      onYopish={() => {
        if (mijozSaqlanmoqda.current) return;
        setMijozQoshishOchiq(false);
        // Bekor qilindi: Kontakt ro'yxati yozilgan matn bilan qayta ochiladi.
        if (mijozQidiruvMatni) setKontaktOchishSorovi((n) => n + 1);
      }}
      onSaqlash={yangiMijozniSaqlash}
    />}
    </>
  );
}

// Saqlangan qatorlar bitta narx turida bo'lsa shu tur tanlangan ko'rinadi, aks holda standart tur.
function umumiyNarxTuri(qatorlar: MahsulotQatori[]): SotuvNarxTuri {
  const turlar = new Set(qatorlar.filter((qator) => qator.modificationId).map((qator) => qator.priceType));
  return turlar.size === 1 ? [...turlar][0] : "RETAIL";
}

// ── UI qismlari (faqat ko'rinish; mantiq YangiSotuvModal ichida) ──────────────────────────────

const IZOH_MAKS_UZUNLIK = 500;
// Mahsulot jadvali ustunlari (katta ekranda): №, [mahsulot, katalog narxi, sotuv narxi, miqdor, chegirma — foydalanuvchi tartibida], jami, o'chirish.
// Mahsulot ustuni eng keng — uzun nomlar ("DANMI [G] Goldfish ...") tanlangach ham ko'rinsin. Jadval ko'rinishi ekran emas,
// mahsulotlar kartasi (@container) kengligiga bog'liq: 900px dan tor bo'lsa (1280px da oyna ikki ustunli) qatorlar kartochka ko'rinishida.
// Tartib foydalanuvchi bo'yicha (lib/sotuvUstunlari: ustunShabloni) — jadval o'ramidagi `--sotuv-ustunlar` o'zgaruvchisidan olinadi.
const qatorUstunlari = "@min-[900px]:grid-cols-(--sotuv-ustunlar)";
const USTUN_YORLIQLARI: Record<SotuvUstuni, string> = {
  mahsulot: "table.product",
  katalog: "table.catalogPrice",
  sotuvNarxi: "table.salePrice",
  miqdor: "table.quantity",
  chegirma: "table.discount",
};
// Qisqa rejim: №, mahsulot, miqdor, sotuv narxi, jami, o'chirish (katalog narxi va chegirma ustunlari yo'q).
const qisqaQatorUstunlari =
  "@min-[900px]:grid-cols-[32px_minmax(0,2.6fr)_minmax(110px,0.9fr)_minmax(130px,1fr)_minmax(110px,0.9fr)_40px]";
const kartaKlassi = "rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,.04)] ring-2 ring-[#CBD5E1] sm:p-5";
const qisqaKartaKlassi = "rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,.04)] ring-2 ring-[#CBD5E1] sm:p-4";
const yorliqKlassi = "text-sm font-semibold text-slate-600";
const mobilYorliqKlassi = "mb-1.5 text-[11px] font-black uppercase tracking-wide text-slate-500 @min-[900px]:hidden";
const maydonKlassi =
  "h-11 w-full min-w-0 rounded-xl border-2 border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#2563EB] focus:ring-4 focus:ring-orange-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";
const selectTugmasiKlassi =
  "h-11 rounded-xl border-2 border-slate-300 px-3.5 text-sm shadow-none hover:shadow-none focus:border-[#2563EB]";

// Narx turi tugmalari (tan narx / chakana / ulgurji). Sozlamada o'chirilgan yoki mahsulotda narxi yo'q tur o'chiq turadi.

function KartaBoshi({ ikonka: Ikonka, sarlavha, amal }: { ikonka: LucideIcon; sarlavha: string; amal?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] ring-2 ring-blue-200">
          <Ikonka size={20} />
        </span>
        <h3 className="truncate text-lg font-extrabold tracking-tight text-[#0F172A]">{sarlavha}</h3>
      </div>
      {amal}
    </div>
  );
}

function SanaMaydoni({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <CalendarClock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          maydonKlassi,
          "pl-10 pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-11 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
        )}
      />
      <CalendarDays size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2563EB]" />
    </div>
  );
}

const xulosaTonlari = {
  kok: { karta: "bg-[#EFF6FF] ring-blue-200", belgi: "bg-white text-[#2563EB] ring-blue-200", qiymat: "text-[#0F172A]" },
  oddiy: { karta: "bg-white ring-slate-300", belgi: "bg-slate-50 text-[#2563EB] ring-slate-300", qiymat: "text-[#0F172A]" },
  yashil: { karta: "bg-emerald-50 ring-emerald-200", belgi: "bg-white text-emerald-600 ring-emerald-200", qiymat: "text-emerald-600" },
  asosiy: { karta: "bg-[#E8EEFF] ring-blue-200", belgi: "bg-white text-[#2563EB] ring-blue-200", qiymat: "text-[#1D4ED8]" },
} as const;

// "Umumiy miqdor": har birlik alohida ("5 korobka · 12 kg · 3 dona"), ixcham ikki qatorgacha; har xil birliklar bitta songa qo'shilmaydi.
function MiqdorXulosaKarta({ nom, guruhlar }: { nom: string; guruhlar: BirlikMiqdori[] }) {
  const stil = xulosaTonlari.oddiy;
  const son = (qiymat: number) => qiymat.toLocaleString("uz-UZ", { maximumFractionDigits: 3 });
  const matn = guruhlar.length ? birlikMiqdoriMatni(guruhlar, son) : "0";
  return (
    <div data-miqdor-xulosa className={`flex min-w-0 items-center gap-3 rounded-2xl p-3.5 ring-2 ${stil.karta}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-2 ${stil.belgi}`}>
        <ClipboardList size={21} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-slate-500">{nom}</p>
        {guruhlar.length <= 1 ? (
          <p className={`truncate text-xl font-black tabular-nums ${stil.qiymat}`} title={matn}>
            {guruhlar[0] ? son(guruhlar[0].miqdor) : "0"}
            {guruhlar[0] && <span className="ml-1.5 text-sm font-bold text-slate-500">{guruhlar[0].birlik}</span>}
          </p>
        ) : (
          <p className={`mt-0.5 line-clamp-2 text-sm font-black leading-5 tabular-nums ${stil.qiymat}`} title={matn} aria-label={matn}>
            {guruhlar.map((guruh, indeks) => (
              <Fragment key={guruh.birlik}>
                {/* Bo'sh joylar — tor kartada birlik keyingi qatorga o'tishi uchun (birlikning o'zi bo'linmaydi). */}
                {indeks > 0 && <>{" "}<span className="text-slate-300" aria-hidden>·</span>{" "}</>}
                <span data-birlik-chip className="whitespace-nowrap">{son(guruh.miqdor)} <span className="text-xs font-bold text-slate-500">{guruh.birlik}</span></span>
              </Fragment>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}

function XulosaKarta({ ikonka: Ikonka, nom, qiymat, ton, izoh }: { ikonka: LucideIcon; nom: string; qiymat: string; ton: keyof typeof xulosaTonlari; izoh?: string }) {
  const stil = xulosaTonlari[ton];
  return (
    <div className={`flex min-w-0 items-center gap-3 rounded-2xl p-3.5 ring-2 ${stil.karta}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-2 ${stil.belgi}`}>
        <Ikonka size={21} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-slate-500">{nom}</p>
        <p className={`text-lg font-black leading-tight tabular-nums [overflow-wrap:anywhere] @min-[1100px]:text-xl ${stil.qiymat}`} title={qiymat}>
          {qiymat}
        </p>
        {izoh && <p data-jami-ekvivalent className="mt-0.5 text-xs font-semibold tabular-nums text-slate-400">{izoh}</p>}
      </div>
    </div>
  );
}
