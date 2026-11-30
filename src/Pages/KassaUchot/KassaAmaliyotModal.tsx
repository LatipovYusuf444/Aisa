import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Ban,
  Banknote,
  Clock3,
  ExternalLink,
  Info,
  Landmark,
  Lock,
  MessageSquare,
  PackagePlus,
  PenLine,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AppModal from "@/Components/common/AppModal";
import { useOzgarishBormi } from "@/hooks/useOzgarishBormi";
import SummaMaydoni from "@/Components/common/SummaMaydoni";
import HujjatSanasiMaydoni from "@/Components/common/HujjatSanasi";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import { belgidanKeyingiXato, xatoBelgisi, type XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import { bugungiToshkentKuni, kunMatni, toshkentKuni } from "@/lib/hujjatSanasi";
import { ENG_KAM_KURS, kursJudaKichik } from "@/lib/kursChegarasi";
import Tanlov from "@/Pages/XaridorUchot/Tanlov";
import { foydalanuvchilarApi } from "@/api/accountsApi";
import { mijozlarApi, yetkazibBeruvchilarApi } from "@/api/partnersApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { useValyutaStore, valyutaKodi, type Valyuta } from "@/lib/valyuta";
import KassaAmaliyotKorinishi from "./KassaAmaliyotKorinishi";
import KassaEskiTahrir, { type EskiTahrirMalumoti } from "./KassaEskiTahrir";
import { kassaAmallari, type AmalHolati } from "@/lib/kassaTahriri";
import { rolniNormallashtirish } from "@/lib/roles";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import { useDavrStore } from "@/store/davrStore";
import QarzTaqsimotiPaneli, { type ObyektPaneliHolati } from "./QarzTaqsimotiPaneli";
import type { ObyektOrtiqchasi } from "@/types/obyekt";
import type { KassaAmaliyoti, KassaAmaliyotTuri, KassaKanali } from "./types";
import { asosiyValyuta } from "@/lib/asosiyValyuta";
import {
  hozir,
  izohMajburiy,
  kassaSummasi,
  keyingiRaqam,
  maydonKlass,
  partiyaTuri,
  turYonalishi,
  valyutaTanlanadiganTur,
  yangiId,
} from "./yordamchilar";

const kanalIkonlari: Record<KassaKanali, typeof Banknote> = {
  naqd: Banknote,
  bank: Landmark,
  ilova: Smartphone,
};

// Qo'lda yaratiladigan turlar (donalik_savdo savdodan avtomat keladi).
const tushumTurlari: KassaAmaliyotTuri[] = [
  "xaridor_tolovi",
  "hisobdor_qaytardi",
  "taminotchi_qaytardi",
  "boshqa_kirim",
];
const chiqimTurlari: KassaAmaliyotTuri[] = [
  "taminot_tolovi",
  "xaridorga_qaytarish",
  "ish_haqi",
  "boshqa_chiqim",
];

// Server xatosi qaysi maydonga tegishli (kalit — kassa operatsiyasi so'rovidagi backend nomi).
const XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  customerId: { maydonlar: ["customerId"], kodlar: ["customer"], sozlar: ["mijoz", "клиент", "покупател"] },
  employeeId: { maydonlar: ["employeeId"], kodlar: ["employee"], sozlar: ["xodim", "сотрудник"] },
  supplierId: { maydonlar: ["supplierId"], kodlar: ["supplier"], sozlar: ["yetkazib beruvchi", "поставщик"] },
  amount: { maydonlar: ["amount"], kodlar: ["amount"], sozlar: ["summa", "сумм"] },
  rate: { maydonlar: ["rate"], kodlar: ["rate"], sozlar: ["kurs", "курс"] },
  date: { maydonlar: ["date"], kodlar: ["date_in_future", "period_closed", "date"], sozlar: ["sana", "дат"] },
  note: { maydonlar: ["note"], kodlar: ["note", "comment"], sozlar: ["izoh", "комментар", "примечан"] },
  name: { maydonlar: ["name"] },
  // Mijoz obyekti (30.11): barcha errors.obyekt.* (payment_exceeds_debt, sale_mismatch, excess_invalid, not_found...) obyekt tanlovi ostida.
  obyektId: { maydonlar: ["obyektId", "excess"], toliqKodlar: ["errors.obyekt."] },
};

// Tanlov tugmasida aria-haspopup yo'q: xatoli bo'lsa uning ramkasi ham qizil bo'ladi.
const TANLOV_XATOSI = "[&_[data-maydon-boshqaruvi]>div>button:first-child]:!border-red-400";

type Props = {
  boshlangich: KassaAmaliyoti | null;
  boshlangichKanal: KassaKanali;
  boshlangichTuri: KassaAmaliyotTuri;
  boshlangichXaridorId?: string;
  onYopish: () => void;
  // Ota so'rovni yuborib xatoni o'zi ko'rsatadi; Promise qaytarsa, server xatosi maydonlarga ham bog'lanadi.
  // Matn qaytarsa (masalan, almashtirish zanjiri yarim yo'lda to'xtadi) — oynaning tepasida ko'rsatiladi.
  onSaqlash: (amaliyot: KassaAmaliyoti) => void | Promise<void | string>;
  /** Tasdiqlangan amaliyotni sabab bilan bekor qilish (POST …/cancel); muvaffaqiyatda `true` (ota ro'yxatni yangilab oynani yopadi). */
  onBekorQilish?: (amaliyot: KassaAmaliyoti, sabab: string) => Promise<boolean>;
  /** Qoralama yoki bekor qilingan amaliyotni (eski kirim/xarajatni ham) o'chirish (DELETE). */
  onOchirish?: (amaliyot: KassaAmaliyoti) => Promise<boolean>;
  /** Eski kirim/xarajat yozuvini tahrirlash (PATCH /finance/cash-ins|expenses/:id); xato bo'lsa rad etadi. */
  onEskiSaqlash?: (amaliyot: KassaAmaliyoti, malumot: EskiTahrirMalumoti) => Promise<void>;
};

// balans — mijoz hisobi (oldindan to'langan pul) va uning valyutasi (valyuta rejimida dollar).
type XaridorTanlov = { id: string; nomi: string; telefon: string; balans: number; balansValyutasi: Valyuta; outletStatus?: import("@/types/sfa").OutletStatus | null };
type OddiyTanlov = { id: string; nomi: string };

// Kassa amaliyotini yaratish (o'zimizning "Yangi kirim" uslubida).
// Mijozdan to'lov turi tanlansa — mijoz tanlanadi va qarzi (balans) kamayadi.
export default function KassaAmaliyotModal({
  boshlangich,
  boshlangichKanal,
  boshlangichTuri,
  boshlangichXaridorId,
  onYopish,
  onSaqlash,
  onBekorQilish,
  onOchirish,
  onEskiSaqlash,
}: Props) {
  const { t } = useTranslation(["kassa_uchot", "common"]);
  const navigate = useNavigate();
  const kanallar: { kalit: KassaKanali; nom: string; icon: typeof Banknote }[] = (
    ["naqd", "bank", "ilova"] as KassaKanali[]
  ).map((kalit) => ({ kalit, nom: t(`channels.${kalit}`), icon: kanalIkonlari[kalit] }));

  const [xaridorlar, setXaridorlar] = useState<XaridorTanlov[]>([]);
  const [xodimlar, setXodimlar] = useState<OddiyTanlov[]>([]);
  const [yetkazibBeruvchilar, setYetkazibBeruvchilar] = useState<OddiyTanlov[]>([]);

  const [turi, setTuri] = useState<KassaAmaliyotTuri>(boshlangich?.turi ?? boshlangichTuri);
  const [kanal, setKanal] = useState<KassaKanali>(boshlangich?.kanal ?? boshlangichKanal);
  const [nomi, setNomi] = useState(boshlangich?.nomi ?? "");
  // partiya id — xaridorId (mijoz) yoki kontragent nomi (xodim/yetkazib)
  const [xaridorId, setXaridorId] = useState(boshlangich?.xaridorId ?? boshlangichXaridorId ?? "");
  // Mijoz to'lovida birinchi yopiladigan savdo (ixtiyoriy, `saleId`); tanlanmasa eng eski qarzdan boshlanadi.
  const [saleId, setSaleId] = useState(boshlangich?.saleId ?? "");
  // Mijoz to'lovi obyekti: "" — tanlanmagan (butun navbat), "NONE" — obyektsiz qarzlar, yoki obyekt id; va obyekt qarzidan oshgan pul tanlovi.
  // Obyektlar ro'yxati, qarzlar va ortiqcha pul tanlovi panelda (QarzTaqsimotiPaneli) — oyna faqat qiymatlarni saqlaydi.
  const [obyektId, setObyektId] = useState(boshlangich?.obyektId ?? "");
  const [ortiqcha, setOrtiqcha] = useState<ObyektOrtiqchasi | null>(boshlangich?.excess ?? null);
  const [obyektHolati, setObyektHolati] = useState<ObyektPaneliHolati>({ obyektFaol: false, ortiqchaKutilmoqda: false, korishKutilmoqda: false });
  const [supplierId, setSupplierId] = useState(boshlangich?.supplierId ?? "");
  const [employeeId, setEmployeeId] = useState(boshlangich?.employeeId ?? "");
  const [responsibleId, setResponsibleId] = useState(boshlangich?.responsibleId ?? "");
  const [kontragent, setKontragent] = useState(boshlangich?.kontragent ?? "");
  const [summa, setSumma] = useState(boshlangich ? String(boshlangich.summa) : "");
  const [masul, setMasul] = useState(boshlangich?.masul ?? "");
  // Hujjat sanasi (kun, Toshkent): bugun yoki o'tgan kun; kelajak sana backendda rad etiladi.
  const [sana, setSana] = useState(() => toshkentKuni(boshlangich?.sana) || bugungiToshkentKuni());
  const [izoh, setIzoh] = useState(boshlangich?.izoh ?? "");
  const [xato, setXato] = useState("");
  const fx = useMaydonXatolari(XATO_QOIDALARI);
  // Valyuta (so'm/dollar) va kurs: faqat valyuta rejimi yoqilgan va bugungi kurs kiritilgan bo'lsa; kurs yozilmasa backend kunlik kursni oladi.
  const rejimYoniq = useValyutaStore((holat) => holat.rejimYoniq);
  const kursBor = useValyutaStore((holat) => holat.kursBor);
  const kunlikKurs = useValyutaStore((holat) => holat.kurs);
  // Bir valyutali rejim (Faqat so'm / Faqat dollar): pul ham, yopiladigan qarz ham shu valyutada; tanlov va kurs yashirin.
  // Bu rejimda `asosiyValyuta` doim rejim valyutasi (useYagonaValyuta() bilan bir xil; do'kon selektori orqali o'qiladi).
  const yagonaValyuta = useValyutaStore((holat): Valyuta | null => (holat.rejimYoniq ? null : holat.asosiyValyuta));
  const [valyuta, setValyuta] = useState<Valyuta>(boshlangich?.valyuta ?? asosiyValyuta());
  const [kursMatni, setKursMatni] = useState(boshlangich?.kurs ? String(boshlangich.kurs) : "");
  // Yetkazib beruvchiga to'lovda qaysi valyutadagi qarz yopilishi (`settleCurrency`); tanlanmasa to'lov valyutasi bilan bir xil.
  // Mijozda hisob valyutasini backend o'zi qo'yadi.
  const [qarzVal, setQarzVal] = useState<Valyuta | null>(boshlangich?.hisobValyutasi ?? null);

  // Mas'ul shaxs — tizimga kirgan foydalanuvchi; o'zgartirib bo'lmaydi.
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);
  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);
  const joriyMasulNomi = joriyProfil?.fullName?.trim() || joriyProfil?.username || "";
  useEffect(() => {
    if (boshlangich || !joriyProfil) return;
    setResponsibleId(joriyProfil.id);
    setMasul(joriyMasulNomi);
  }, [boshlangich, joriyProfil, joriyMasulNomi]);
  const masulKorinishi = boshlangich ? masul || joriyMasulNomi : joriyMasulNomi;

  useEffect(() => {
    let active = true;
    Promise.all([mijozlarApi.royxat(), foydalanuvchilarApi.royxat(), yetkazibBeruvchilarApi.royxat()])
      .then(([customers, users, suppliers]) => {
        if (!active) return;
        setXaridorlar(customers.map((item) => ({
          id: item.id,
          nomi: [item.firstName, item.lastName].filter(Boolean).join(" ") || item.phone || item.id,
          telefon: item.phone ?? "",
          outletStatus: item.outletStatus,
          balans: Number(item.balance ?? 0),
          balansValyutasi: valyutaKodi(item.balanceCurrency),
        })));
        setXodimlar(users.map((item) => ({ id: item.id, nomi: item.fullName || item.username })));
        setYetkazibBeruvchilar(suppliers.map((item) => ({ id: item.id, nomi: item.name })));
      })
      .catch((error) => setXato(getApiErrorMessage(error)));
    return () => { active = false; };
  }, []);

  // Mavjud hujjat: seed'lar tasdiqlangan; yangi hujjat — qoralama.
  const mavjudHolat = boshlangich?.holat ?? "qoralama";
  // Yangi hujjat darrov tahrirlanadi; mavjudi avval ko'rish rejimida ochiladi.
  const [tahrirRejim, setTahrirRejim] = useState(boshlangich === null);
  // Tasdiqlangan amaliyotni tahrirlash (yangi tuzatilgan amaliyot + eskisini bekor qilish) va eski kirim/xarajat yozuvi tahriri.
  const [almashtirish, setAlmashtirish] = useState(false);
  const [almashtirishSababi, setAlmashtirishSababi] = useState("");
  const [eskiTahrir, setEskiTahrir] = useState(false);
  const [eskiOzgarishBor, setEskiOzgarishBor] = useState(false);
  // Almashtirish tasdiqlashda to'xtasa oyna yangi qoralamaga bog'lanadi: endi u oddiy qoralama tahriri (PATCH + tasdiqlash), qayta almashtirilmaydi.
  useEffect(() => {
    if (boshlangich?.holat !== "tasdiqlangan") setAlmashtirish(false);
  }, [boshlangich?.backendRefId, boshlangich?.holat]);
  const [amalBajarilmoqda, setAmalBajarilmoqda] = useState(false);
  // Oynadagi amallar: davr yopilganligi (Sozlamalar → Davrni yopish) va huquq bo'yicha. Tasdiqlanganni tahrirlash — direktor yoki admin
  // (backendda alohida grant yo'q); qoralamani yaratgan kassir avvalgidek tahrirlaydi.
  const davr = useDavrStore((holat) => holat.holat);
  const davrniYuklash = useDavrStore((holat) => holat.yuklash);
  useEffect(() => { if (boshlangich) void davrniYuklash(); }, [boshlangich, davrniYuklash]);
  const rol = rolniNormallashtirish(joriyProfil?.role);
  const amallar = kassaAmallari({
    manba: boshlangich?.backendSource,
    holat: boshlangich?.holat ?? "tasdiqlangan",
    refId: boshlangich?.backendRefId,
    kun: toshkentKuni(boshlangich?.sana),
    closedUntil: davr?.closedUntil,
    tahrirRuxsati: rol === "DIREKTOR" || rol === "ADMIN",
  });
  // Saqlanmagan o'zgarish: faqat tahrir rejimida (ko'rish rejimida hech narsa o'zgarmaydi). Mas'ul va kurs avtomatik to'ldiriladi — hisobga olinmaydi.
  const ozgarishBor = useOzgarishBormi({ turi, kanal, nomi, xaridorId, saleId, obyektId, ortiqcha: ortiqcha ? JSON.stringify(ortiqcha) : "", supplierId, employeeId, kontragent, summa, sana, izoh, valyuta }, tahrirRejim);
  const readonly =
    Boolean(boshlangich?.readonly) ||
    (mavjudHolat === "tasdiqlangan" && !almashtirish) ||
    mavjudHolat === "bekor_qilingan" ||
    !tahrirRejim;

  // Mavjud amaliyotni ko'rish: modal tarkibiga qarab o'lchamlanadi (pastda bo'sh joy qolmaydi).
  // Yaratish va tahrirlash formasi avvalgidek butun balandlikda.
  const korishRejimi = Boolean(boshlangich) && readonly && !eskiTahrir;

  const yonalish = turYonalishi[turi];
  const tushum = yonalish === "tushum";
  const partiya = partiyaTuri(turi);
  const bugungi = hozir().slice(0, 10);

  const tanlanganXaridor = useMemo(
    () => xaridorlar.find((x) => x.id === xaridorId) ?? null,
    [xaridorlar, xaridorId]
  );
  const summaSoni = Number(summa) || 0;
  // Kurs kiritilmagan kunda ham $ tanlovi qoladi (aks holda $100 "100 so'm" bo'lib saqlanardi); saqlash esa kurs kiritilguncha bloklanadi.
  const valyutaTanlovi = rejimYoniq && valyutaTanlanadiganTur(turi);
  // Valyuta tanlanmaydigan turdagi mavjud hujjat (masalan "Faqat dollar" davrida $ da yozilgan ish haqi) o'z valyutasini saqlaydi.
  const tanlanganValyuta: Valyuta = yagonaValyuta ?? (valyutaTanlovi ? valyuta : boshlangich?.valyuta ?? asosiyValyuta());
  // Rejim almashguncha boshqa valyutada saqlangan qoralama endi rejim valyutasida saqlanadi: kassir summani tekshirsin.
  const eskiValyuta = yagonaValyuta && boshlangich?.valyuta && boshlangich.valyuta !== yagonaValyuta ? boshlangich.valyuta : null;
  // Hisob valyutasi: mijozda — uning hisobi valyutasi (faqat ko'rsatish uchun); yetkazib beruvchida — kassir tanlagan qarz valyutasi.
  const hisobVal: Valyuta | null =
    partiya === "xaridor"
      ? tanlanganXaridor
        ? tanlanganXaridor.balansValyutasi
        : null
      : partiya === "yetkazib"
        ? (yagonaValyuta ?? qarzVal ?? tanlanganValyuta)
        : null;
  const kursKerak = valyutaTanlovi && hisobVal !== null && tanlanganValyuta !== hisobVal;
  const kiritilganKurs = Number(kursMatni.replace(",", ".")) || 0;
  const amalKurs = kiritilganKurs > 0 ? kiritilganKurs : kunlikKurs;
  // Summaning hisob valyutasidagi taxminiy qiymati (aniq qiymatni backend tasdiqlaganda hisoblaydi).
  const hisoblanganSumma =
    // Bir valyutali rejimda kurs so'ralmaydi: boshqa valyutadagi (eski) mijoz hisobiga taxmin ko'rsatilmaydi.
    hisobVal === null || (yagonaValyuta !== null && hisobVal !== tanlanganValyuta)
      ? null
      : !kursKerak
        ? summaSoni
        : amalKurs > 0
          ? tanlanganValyuta === "UZS"
            ? summaSoni / amalKurs
            : summaSoni * amalKurs
          : null;
  // Qaytarish hisobni kamaytiradi. Mijoz to'lovida pul avval ochiq qarzlarni yopadi: hisobga qancha tushishini oldindan ko'rish paneli ko'rsatadi.
  const yangiBalans =
    turi === "xaridorga_qaytarish" && summaSoni > 0 && hisoblanganSumma !== null && tanlanganXaridor
      ? tanlanganXaridor.balans - hisoblanganSumma
      : null;

  function turniOzgartir(yangiTuri: KassaAmaliyotTuri) {
    setTuri(yangiTuri);
    // Tur o'zgarsa partiya tozalanadi (chalkashmasligi uchun).
    setXaridorId("");
    setSaleId("");
    setObyektId("");
    setOrtiqcha(null);
    setObyektHolati({ obyektFaol: false, ortiqchaKutilmoqda: false, korishKutilmoqda: false });
    setSupplierId("");
    setEmployeeId("");
    setKontragent("");
    setValyuta("UZS");
    setKursMatni("");
    setQarzVal(null);
    fx.tozala("customerId", "saleId", "obyektId", "supplierId", "employeeId", "rate", "note");
  }

  // Ikki marta bosish ikkita kassa yozuvi yaratmasin: ref darrov qulflaydi, holat tugmalarni o'chiradi.
  const saqlashQulfi = useRef(false);
  const [saqlanmoqda, setSaqlanmoqda] = useState(false);

  async function yubor(tasdiqla: boolean) {
    if (saqlashQulfi.current || (tasdiqla && !almashtirish && obyektHolati.korishKutilmoqda)) return;
    // Bo'sh/noto'g'ri maydonlar o'z joyida (hammasi birdan) ko'rsatiladi; qoidalar va matnlar avvalgidek.
    const tekshiruv: Record<string, string> = {};
    if (partiya === "xaridor" && !xaridorId) tekshiruv.customerId = t("modal.errors.selectCustomer");
    if (partiya === "xodim" && !employeeId) tekshiruv.employeeId = t("modal.errors.selectEmployee");
    if (partiya === "yetkazib" && !supplierId) tekshiruv.supplierId = t("modal.errors.selectSupplier");
    if (!summa.trim() || Number.isNaN(Number(summa)) || Number(summa) <= 0) tekshiruv.amount = t("modal.errors.invalidAmount");
    if (izohMajburiy(turi) && !izoh.trim()) tekshiruv.note = t("modal.errors.commentRequired");
    if (tanlanganValyuta === "USD" && !yagonaValyuta && !kursBor && !(kursKerak && kiritilganKurs > 0)) tekshiruv.amount = t("modal.errors.dailyRateMissing");
    if (kursKerak && kursMatni.trim() && !(kiritilganKurs > 0)) tekshiruv.rate = t("modal.errors.invalidRate");
    else if (kursKerak && kursJudaKichik(kiritilganKurs)) tekshiruv.rate = t("modal.errors.rateTooLow", { min: ENG_KAM_KURS.toLocaleString("uz-UZ") });
    // Obyekt qarzidan oshgan to'lov ortiqcha pul tanlovisiz tasdiqlanmaydi (backend payment_exceeds_debt). Almashtirishda oldindan ko'rish
    // eski to'lovni ham hisobga oladi (u hali bekor qilinmagan) — "oshdi" noto'g'ri bo'lishi mumkin, shuning uchun bloklanmaydi.
    if (turi === "xaridor_tolovi" && obyektId && obyektHolati.ortiqchaKutilmoqda && !almashtirish) tekshiruv.obyektId = t("obyekt.excessRequired");
    if (Object.keys(tekshiruv).length) {
      fx.ornat(tekshiruv);
      return;
    }
    fx.ornat({});

    const yakuniyKontragent = partiya === "xaridor" && tanlanganXaridor
      ? tanlanganXaridor.nomi
      : partiya === "xodim"
        ? xodimlar.find((item) => item.id === employeeId)?.nomi ?? kontragent.trim()
        : partiya === "yetkazib"
          ? yetkazibBeruvchilar.find((item) => item.id === supplierId)?.nomi ?? kontragent.trim()
          : kontragent.trim();

    // Ota xatoni o'zi ushlaydi (matnga aylantiradi): shu so'rovlardan keyin kelgan server xatosi maydonlarga bog'lanadi.
    const belgi = xatoBelgisi();
    saqlashQulfi.current = true;
    setSaqlanmoqda(true);
    const jarayon = Promise.resolve(onSaqlash({
      id: boshlangich?.id ?? yangiId("ks"),
      kanal,
      yonalish,
      turi,
      holat: tasdiqla ? "tasdiqlangan" : "qoralama",
      xaridorId: partiya === "xaridor" ? xaridorId : undefined,
      supplierId: partiya === "yetkazib" ? supplierId : undefined,
      employeeId: partiya === "xodim" ? employeeId : undefined,
      responsibleId: responsibleId || undefined,
      raqam: boshlangich?.raqam ?? keyingiRaqam([]),
      nomi: nomi.trim() || t(`types.${turi}`),
      kontragent: yakuniyKontragent,
      summa: Number(summa),
      // Bir valyutali rejimda har qanday amal rejim valyutasida aniq yuboriladi (boshqa valyutani backend rad etadi).
      // Almashtirishda yangi hujjat yaratiladi: valyuta doim aniq (yuborilmasa backend so'm qo'yardi — $500 "500 so'm" bo'lib qolardi).
      valyuta: valyutaTanlovi || yagonaValyuta || almashtirish ? tanlanganValyuta : undefined,
      // `settleCurrency` faqat yetkazib beruvchiga to'lovda yuboriladi; mijoz hisobida backend uni o'zi qo'yadi.
      hisobValyutasi: (valyutaTanlovi || (yagonaValyuta && valyutaTanlanadiganTur(turi))) && partiya === "yetkazib" && hisobVal ? hisobVal : undefined,
      kurs: valyutaTanlovi && kursKerak && kiritilganKurs > 0 ? kiritilganKurs : undefined,
      // Faqat kun yuboriladi (YYYY-MM-DD): bugun — hozirgi vaqt, o'tgan kun — shu kunning 23:59:59 (Toshkent).
      sana: sana || bugungiToshkentKuni(),
      masul: masul.trim(),
      izoh: izoh.trim(),
      backendSource: boshlangich?.backendSource,
      backendRefId: boshlangich?.backendRefId,
      saleId: turi === "xaridor_tolovi" ? saleId || undefined : boshlangich?.saleId,
      ...obyektMaydonlari(),
      purchaseId: boshlangich?.purchaseId,
      // Filial saqlanadi (almashtirishda yangi hujjat eski hujjat filialida yaratiladi).
      backendBranchId: boshlangich?.backendBranchId,
      readonly: boshlangich?.readonly,
      // Tasdiqlangan amaliyot tahriri: yangi amaliyot yaratiladi (backendSource/backendRefId'siz), eskisi bekor qilinadi.
      ...(almashtirish && mavjudHolat === "tasdiqlangan" && boshlangich?.backendRefId
        ? {
            backendSource: undefined,
            backendRefId: undefined,
            almashtiriladi: {
              id: boshlangich.backendRefId,
              raqam: boshlangich.hujjatRaqami ?? boshlangich.raqam,
              sabab: almashtirishSababi.trim() || t("amallar.replaceReason"),
              oldin: {
                summa: boshlangich.summa,
                valyuta: boshlangich.valyuta,
                kun: kunMatni(boshlangich.sana),
                tolovTuri: t(`channels.${boshlangich.kanal}`),
                turi: t(`types.${boshlangich.turi}`),
                kontragent: boshlangich.kontragent,
              },
            },
          }
        : {}),
    }));
    try {
      const natija = await jarayon;
      if (typeof natija === "string" && natija) setXato(natija);
    } finally {
      saqlashQulfi.current = false;
      setSaqlanmoqda(false);
    }
    const tafsilot = belgidanKeyingiXato(belgi);
    if (tafsilot !== undefined) fx.serverdan(tafsilot);
  }

  // Mijoz to'lovida obyekt va ortiqcha pul tanlovi. Obyekti yo'q mijozda hech qanday kalit yuborilmaydi (avvalgidek). Qoralama tahririda
  // (PATCH) obyekt ishlatilsa ikkalasi doim aniq yuboriladi: berilmasa backend eski obyekt/tanlovni saqlab qolardi; null — olib tashlash.
  function obyektMaydonlari(): Pick<KassaAmaliyoti, "obyektId" | "excess"> {
    if (turi !== "xaridor_tolovi" || !xaridorId) return {};
    const patch = boshlangich?.backendSource === "CASH_OPERATION" && Boolean(boshlangich.backendRefId) && !almashtirish;
    if (obyektId) return { obyektId, ...(ortiqcha ? { excess: ortiqcha } : patch ? { excess: null } : {}) };
    return patch && (obyektHolati.obyektFaol || Boolean(boshlangich?.obyektId)) ? { obyektId: null, excess: null } : {};
  }

  // Tasdiqlash oynalaridagi nom: "KAS-000001 (−4 500 000 so'm)".
  const hujjatNomi = boshlangich
    ? `${boshlangich.hujjatRaqami ?? boshlangich.raqam} (${boshlangich.yonalish === "tushum" ? "+" : "−"}${kassaSummasi(boshlangich.summa, boshlangich.valyuta)})`
    : "";
  // Tugma o'chiq bo'lsa sababi tooltip'da (davr yopilgan yoki huquq yo'q).
  const amalSababi = (holat: AmalHolati) =>
    holat.sabab === "davrYopilgan"
      ? t("amallar.periodClosedHint", { kun: kunMatni(davr?.closedUntil) })
      : holat.sabab === "ruxsatYoq"
        ? t("amallar.noPermission")
        : undefined;

  function tahrirniBoshlash() {
    if (!amallar.tahrir.mumkin) return;
    if (amallar.tahrirUsuli === "eski") {
      setEskiTahrir(true);
      return;
    }
    setAlmashtirish(amallar.tahrirUsuli === "almashtirish");
    setTahrirRejim(true);
  }

  async function bekorQilish() {
    if (!boshlangich || !onBekorQilish || !amallar.bekor.mumkin || amalBajarilmoqda) return;
    const javob = await tasdiqSorash(t("amallar.cancelQuestion", { nom: hujjatNomi }), { sabab: true, ha: t("amallar.cancel"), ohang: "sariq" });
    if (!javob.rozi) return;
    setAmalBajarilmoqda(true);
    try {
      await onBekorQilish(boshlangich, javob.sabab);
    } finally {
      setAmalBajarilmoqda(false);
    }
  }

  async function ochirish() {
    if (!boshlangich || !onOchirish || !amallar.ochirish.mumkin || amalBajarilmoqda) return;
    if (!(await tasdiqSorash(t("amallar.deleteQuestion", { nom: hujjatNomi }), { ochirish: true })).rozi) return;
    setAmalBajarilmoqda(true);
    try {
      await onOchirish(boshlangich);
    } finally {
      setAmalBajarilmoqda(false);
    }
  }

  function manbaniOchish() {
    const havola = amallar.havola;
    if (!havola) return;
    onYopish();
    navigate(havola.tur === "sotuv" ? `/savdo?sotuv=${encodeURIComponent(havola.id)}` : `/savdo?tab=qaytarish&qaytarish=${encodeURIComponent(havola.id)}`);
  }

  const amalTugmasi = "inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <AppModal onClose={onYopish} ozgarishBor={ozgarishBor || (eskiTahrir && eskiOzgarishBor)} className={`${korishRejimi ? "!items-center" : "!items-stretch"} !p-3 sm:!p-5 sm:!pl-[88px]`}>
      <div className={`relative flex min-h-0 w-full ${korishRejimi ? "max-h-full max-w-[1120px]" : ""}`}>
        {/* Modaldan chiqib turadigan yopish (X) — chap chetда */}
        <button
          type="button"
          data-modal-yopish
          onClick={onYopish}
          aria-label={t("common:actions.close")}
          className="absolute -left-[58px] top-3 z-50 flex h-12 w-12 items-center justify-center rounded-[15px] bg-[#2563EB] text-white shadow-[0_10px_24px_rgba(15,23,42,.18)] ring-1 ring-white/70 transition hover:-translate-x-0.5 hover:bg-[#1D4ED8]"
        >
          <X size={21} strokeWidth={2.3} />
        </button>

        <form
          onSubmit={(event) => event.preventDefault()}
          className={`flex min-h-0 w-full flex-col overflow-hidden rounded-[32px] border border-orange-100 bg-[#F8FAFC] shadow-[0_28px_90px_rgba(15,23,42,.32)] ${korishRejimi ? "max-h-full" : ""}`}
        >
        <header className="flex shrink-0 items-center justify-between border-b border-orange-100 bg-white/75 px-5 py-4 sm:px-8">
          {/* Chapda: sarlavha (X modaldan tashqarida) */}
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              {boshlangich ? t("modal.titleExisting") : tushum ? t("modal.titleNewIncome") : t("modal.titleNewExpense")}
            </h2>
            {!boshlangich ? (
              <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-black text-orange-500">
                {t("modal.badgeNew")}
              </span>
            ) : (
              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${
                  mavjudHolat === "qoralama"
                    ? "bg-amber-50 text-amber-600"
                    : mavjudHolat === "bekor_qilingan"
                      ? "bg-red-50 text-red-600"
                      : "bg-emerald-50 text-emerald-600"
                }`}
              >
                {mavjudHolat === "qoralama"
                  ? t("modal.badgeDraft")
                  : mavjudHolat === "bekor_qilingan"
                    ? t("modal.badgeCancelled")
                    : t("modal.badgeConfirmed")}
              </span>
            )}
          </div>

          {/* O'ngda (tepada) — faqat ko'rish rejimida.
              Qoralama → Tahrirlash; Tasdiqlangan → "Bekor qilish" (tasdiqlashni bekor
              qilib, o'sha oynada tahrirlashga o'tadi). Yopish faqat chapdagi X. */}
          {/* Ko'rish rejimidagi amallar: Tahrirlash / Bekor qilish / O'chirish; savdo va qaytarish qatorida — o'sha hujjatni ochish havolasi.
              Davr yopilgan yoki huquq yo'q bo'lsa tugma ko'rinadi, lekin o'chiq va sababi tooltip'da. */}
          {boshlangich && korishRejimi && (
            <div className="flex flex-wrap items-center justify-end gap-2" data-testid="kassa-amallari">
              {amallar.havola && (
                <button type="button" onClick={manbaniOchish} title={t("amallar.linkHint")} className={`${amalTugmasi} border border-orange-200 bg-white text-[#2563EB] hover:bg-orange-50`}>
                  <ExternalLink size={16} aria-hidden />
                  {t(amallar.havola.tur === "sotuv" ? "amallar.openSale" : "amallar.openReturn")}
                </button>
              )}
              {amallar.tahrir.korinadi && (
                <button type="button" onClick={tahrirniBoshlash} disabled={!amallar.tahrir.mumkin || amalBajarilmoqda} title={amalSababi(amallar.tahrir)} className={`${amalTugmasi} bg-[#2563EB] text-white shadow-lg shadow-orange-100 enabled:hover:bg-[#1D4ED8]`}>
                  <PenLine size={16} aria-hidden />
                  {t("common:actions.edit")}
                </button>
              )}
              {amallar.bekor.korinadi && onBekorQilish && (
                <button type="button" onClick={() => void bekorQilish()} disabled={!amallar.bekor.mumkin || amalBajarilmoqda} title={amalSababi(amallar.bekor)} className={`${amalTugmasi} border border-amber-200 bg-amber-50 text-amber-700 enabled:hover:bg-amber-100`}>
                  <Ban size={16} aria-hidden />
                  {t("amallar.cancel")}
                </button>
              )}
              {amallar.ochirish.korinadi && onOchirish && (
                <button type="button" onClick={() => void ochirish()} disabled={!amallar.ochirish.mumkin || amalBajarilmoqda} title={amalSababi(amallar.ochirish)} className={`${amalTugmasi} border border-red-200 bg-white text-red-600 enabled:hover:bg-red-50`}>
                  <Trash2 size={16} aria-hidden />
                  {t("amallar.delete")}
                </button>
              )}
              {[amallar.tahrir, amallar.bekor, amallar.ochirish].some((holat) => holat.sabab === "davrYopilgan") && (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-500" title={t("amallar.periodClosedHint", { kun: kunMatni(davr?.closedUntil) })}>
                  <Lock size={13} aria-hidden /> {t("amallar.periodClosed")}
                </span>
              )}
            </div>
          )}
        </header>

        <div className="scrollbar-orange min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
          {/* Maydoniga bog'langan xato faqat maydon ostida; bog'lanmagani (yoki yuklash xatosi) shu yerda */}
          {(fx.tepadagi || (fx.bor ? "" : xato)) && (
            <div className="mb-4 flex justify-between gap-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-bold text-red-600">
              <span>{fx.tepadagi || xato}</span>
              <button type="button" onClick={() => { if (fx.tepadagi) fx.ornat({}); else setXato(""); }}>
                {t("common:actions.close")}
              </button>
            </div>
          )}

          {boshlangich && eskiTahrir && onEskiSaqlash ? (
            <KassaEskiTahrir
              amaliyot={boshlangich}
              onSaqlash={(malumot) => onEskiSaqlash(boshlangich, malumot)}
              onBekor={() => { setEskiTahrir(false); setEskiOzgarishBor(false); }}
              onOzgarish={setEskiOzgarishBor}
            />
          ) : boshlangich && korishRejimi ? (
            // Mavjud amaliyotni ko'rish: o'chirilgan forma o'rniga alohida ko'rinish (yaratish/tahrirlash formasi o'zgarmagan).
            <KassaAmaliyotKorinishi amaliyot={boshlangich} onYopish={onYopish} />
          ) : (
          <>
          {almashtirish && boshlangich && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3" data-testid="kassa-almashtirish">
              <p className="flex items-start gap-2 text-sm font-semibold leading-6 text-amber-800">
                <Info size={17} aria-hidden className="mt-0.5 shrink-0 text-amber-600" />
                {t("amallar.replaceNotice", { raqam: boshlangich.hujjatRaqami ?? boshlangich.raqam })}
              </p>
              <label className="mt-3 grid gap-1.5 text-xs font-bold text-amber-800">
                {t("amallar.replaceReasonLabel")}
                <input
                  value={almashtirishSababi}
                  onChange={(event) => setAlmashtirishSababi(event.target.value)}
                  maxLength={500}
                  placeholder={t("amallar.replaceReason")}
                  className={`${maydonKlass} bg-white`}
                />
              </label>
            </div>
          )}
          <fieldset disabled={readonly} className="m-0 grid gap-5 border-0 p-0 xl:grid-cols-2">
            {/* --- Chap: pul tushumi haqida --- */}
            <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
              <SectionTitle
                icon={<PackagePlus size={18} />}
                text={tushum ? t("modal.incomeSectionTitle") : t("modal.expenseSectionTitle")}
              />
              <div className="grid gap-4">
                {/* 1. Nomi */}
                <XatoliMaydon xato={fx.xato("name")}>
                  <Maydon label={tushum ? t("modal.incomeNameLabel") : t("modal.expenseNameLabel")}>
                    <input
                      value={nomi}
                      onChange={(event) => { fx.tozala("name"); setNomi(event.target.value); }}
                      placeholder={t(`types.${turi}`)}
                      className={maydonKlass}
                    />
                  </Maydon>
                </XatoliMaydon>

                {/* 2. Tur */}
                <Maydon label={tushum ? t("modal.incomeTypeLabel") : t("modal.expenseTypeLabel")}>
                  <Tanlov
                    qiymat={turi}
                    onChange={(v) => turniOzgartir(v as KassaAmaliyotTuri)}
                    variantlar={(tushum ? tushumTurlari : chiqimTurlari).map((turKodi) => ({
                      value: turKodi,
                      label: t(`types.${turKodi}`),
                    }))}
                  />
                </Maydon>

                {/* 3. Partiya — turga qarab: mijoz / xodim / yetkazib */}
                {partiya === "xaridor" && (
                  <XatoliMaydon xato={fx.xato("customerId")} className={fx.xato("customerId") ? TANLOV_XATOSI : ""}>
                  <Maydon label={t("modal.customerLabel")}>
                    <div data-maydon-boshqaruvi className="rounded-2xl">
                      <Tanlov
                        qiymat={xaridorId}
                        onChange={(id) => {
                          fx.tozala("customerId", "saleId", "obyektId");
                          setXaridorId(id);
                          setSaleId("");
                          setObyektId("");
                          setOrtiqcha(null);
                          setObyektHolati({ obyektFaol: false, ortiqchaKutilmoqda: false, korishKutilmoqda: false });
                        }}
                        placeholder={t("modal.customerPlaceholder")}
                        qidiruv
                        variantlar={xaridorlar.map((x) => ({
                          value: x.id,
                          label: `${x.nomi}${x.telefon ? ` — ${x.telefon}` : ""}`,
                          outletStatus: x.outletStatus,
                        }))}
                      />
                    </div>
                    {tanlanganXaridor && (
                      <div className="mt-2 flex items-center justify-between rounded-xl bg-orange-50 px-3.5 py-2.5 text-sm">
                        <span className="font-bold text-slate-500">{t("modal.currentDebtLabel")}</span>
                        <span
                          className={`font-black ${
                            tanlanganXaridor.balans < 0 ? "text-red-500" : "text-emerald-600"
                          }`}
                        >
                          {kassaSummasi(tanlanganXaridor.balans, tanlanganXaridor.balansValyutasi)}
                          {yangiBalans !== null && (
                            <span className="ml-2 text-xs text-slate-500">
                              → {kassaSummasi(yangiBalans, tanlanganXaridor.balansValyutasi)}
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </Maydon>
                  </XatoliMaydon>
                )}

                {partiya === "xodim" && (
                  <XatoliMaydon xato={fx.xato("employeeId")} className={fx.xato("employeeId") ? TANLOV_XATOSI : ""}>
                    <Maydon label={t("modal.employeeLabel")}>
                      <div data-maydon-boshqaruvi className="rounded-2xl">
                        <Tanlov
                          qiymat={employeeId}
                          onChange={(id) => { fx.tozala("employeeId"); setEmployeeId(id); }}
                          placeholder={t("modal.employeePlaceholder")}
                          qidiruv
                          variantlar={xodimlar.map((x) => ({
                            value: x.id,
                            label: x.nomi,
                          }))}
                        />
                      </div>
                    </Maydon>
                  </XatoliMaydon>
                )}

                {partiya === "yetkazib" && (
                  <XatoliMaydon xato={fx.xato("supplierId")} className={fx.xato("supplierId") ? TANLOV_XATOSI : ""}>
                    <Maydon label={t("modal.supplierLabel")}>
                      <div data-maydon-boshqaruvi className="rounded-2xl">
                        <Tanlov
                          qiymat={supplierId}
                          onChange={(id) => { fx.tozala("supplierId"); setSupplierId(id); }}
                          placeholder={t("modal.supplierPlaceholder")}
                          qidiruv
                          variantlar={yetkazibBeruvchilar.map((b) => ({
                            value: b.id,
                            label: b.nomi,
                          }))}
                        />
                      </div>
                    </Maydon>
                  </XatoliMaydon>
                )}

                {partiya === null && (
                  <Maydon label={t("modal.counterpartyLabel")}>
                    <input
                      value={kontragent}
                      onChange={(event) => setKontragent(event.target.value)}
                      placeholder={t("modal.counterpartyPlaceholder")}
                      className={maydonKlass}
                    />
                  </Maydon>
                )}

                {/* Valyuta: mijoz hisobi va yetkazib beruvchi to'lovlarida so'm yoki dollar */}
                {valyutaTanlovi && (
                  <div className="space-y-2 text-sm font-bold text-slate-500">
                    <span>{t("modal.currencyLabel")}</span>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1">
                      {(["UZS", "USD"] as const).map((kod) => (
                        <button
                          key={kod}
                          type="button"
                          onClick={() => {
                            if (kod === valyuta) return;
                            fx.tozala("amount", "rate", "obyektId");
                            setValyuta(kod);
                            setSumma("");
                            setKursMatni("");
                            // Ortiqcha pul tanlovi summa/valyutaga bog'liq: valyuta almashsa qayta tanlanadi (obyekt qoladi).
                            setOrtiqcha(null);
                          }}
                          className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                            valyuta === kod ? "bg-white text-[#2563EB] shadow-sm" : "text-slate-500 hover:text-slate-700"
                          }`}
                        >
                          {kod === "USD" ? t("modal.currencyUsd") : t("modal.currencyUzs")}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Yetkazib beruvchi: qaysi valyutadagi qarz yopiladi (masalan, so'mda to'lab dollar qarzni yopish) */}
                {valyutaTanlovi && partiya === "yetkazib" && (
                  <div className="space-y-2 text-sm font-bold text-slate-500">
                    <span>{t("modal.settleLabel")}</span>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="inline-flex rounded-xl bg-slate-100 p-1">
                        {(["UZS", "USD"] as const).map((kod) => (
                          <button
                            key={kod}
                            type="button"
                            onClick={() => setQarzVal(kod)}
                            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                              hisobVal === kod ? "bg-white text-[#2563EB] shadow-sm" : "text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            {kod === "USD" ? t("modal.currencyUsd") : t("modal.currencyUzs")}
                          </button>
                        ))}
                      </div>
                      <span className="text-xs font-semibold text-slate-400">{t("modal.settleHint")}</span>
                    </div>
                  </div>
                )}

                {/* Summa */}
                <XatoliMaydon xato={fx.xato("amount")}>
                  <Maydon label={valyutaTanlovi || yagonaValyuta === "USD" ? t("modal.amountLabelCurrency", { valyuta: tanlanganValyuta === "USD" ? "$" : t("modal.currencyUzs") }) : t("modal.amountLabel")}>
                    <SummaMaydoni
                      kasr={tanlanganValyuta === "USD" ? 2 : 0}
                      value={summa}
                      onChange={(qiymat) => { fx.tozala("amount"); setSumma(qiymat); }}
                      placeholder={tanlanganValyuta === "USD" ? "100" : "450 000"}
                      className={maydonKlass}
                    />
                    {eskiValyuta && (
                      <span className="block text-xs font-semibold text-amber-600">
                        {t("modal.modeCurrencyChanged", {
                          eski: eskiValyuta === "USD" ? "$" : t("modal.currencyUzs"),
                          yangi: tanlanganValyuta === "USD" ? "$" : t("modal.currencyUzs"),
                        })}
                      </span>
                    )}
                  </Maydon>
                </XatoliMaydon>

                {/* Kurs: so'mda berilgan pul dollar hisobiga (yoki aksincha) o'tganda; yozilmasa kunlik kurs */}
                {kursKerak && (
                  <XatoliMaydon xato={fx.xato("rate")}>
                  <Maydon label={t("modal.rateLabel")}>
                    <SummaMaydoni
                      kasr={4}
                      value={kursMatni}
                      onChange={(qiymat) => { fx.tozala("rate"); setKursMatni(qiymat); }}
                      placeholder={kunlikKurs > 0 ? t("modal.ratePlaceholder", { kurs: kunlikKurs.toLocaleString("uz-UZ") }) : ""}
                      className={maydonKlass}
                    />
                    <span className="block text-xs font-semibold text-slate-400">{t("modal.rateHint")}</span>
                    {summaSoni > 0 && hisoblanganSumma !== null && hisobVal && (
                      <span className="block text-xs font-bold text-sky-700">
                        {t("modal.settledPreview", { summa: kassaSummasi(hisoblanganSumma, hisobVal) })}
                      </span>
                    )}
                  </Maydon>
                  </XatoliMaydon>
                )}

                {/* Mijoz hisobini to'ldirish: ochiq qarzlar (eng eskisi birinchi) va kiritilgan summa qaysi qarzlarni yopishi */}
                {turi === "xaridor_tolovi" && tanlanganXaridor && !readonly && (
                  <XatoliMaydon xato={fx.xato("obyektId")} className={fx.xato("obyektId") ? TANLOV_XATOSI : ""}>
                    <QarzTaqsimotiPaneli
                      key={tanlanganXaridor.id}
                      customerId={tanlanganXaridor.id}
                      amount={summaSoni}
                      currency={tanlanganValyuta}
                      rate={kursKerak && kiritilganKurs > 0 && !kursJudaKichik(kiritilganKurs) ? kiritilganKurs : undefined}
                      saleId={saleId}
                      onSaleIdChange={(id) => { fx.tozala("obyektId"); setSaleId(id); }}
                      obyektId={obyektId}
                      onObyektIdChange={(id) => {
                        // Obyekt almashsa ortiqcha pul tanlovi va "Avval shu" savdo tozalanadi (savdo boshqa obyektniki bo'lardi — sale_mismatch).
                        fx.tozala("obyektId", "saleId");
                        setObyektId(id);
                        setOrtiqcha(null);
                        setSaleId("");
                      }}
                      ortiqcha={ortiqcha}
                      onOrtiqchaChange={(zanjir) => { fx.tozala("obyektId"); setOrtiqcha(zanjir); }}
                      onHolat={setObyektHolati}
                      eskiTolovBor={almashtirish}
                    />
                  </XatoliMaydon>
                )}

                {/* To'lov turi / hisob */}
                <Maydon label={t("modal.paymentTypeLabel")}>
                  <div className="grid grid-cols-3 gap-2">
                    {kanallar.map(({ kalit, nom, icon: Ikonka }) => (
                      <button
                        key={kalit}
                        type="button"
                        onClick={() => setKanal(kalit)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-sm font-bold transition ${
                          kanal === kalit
                            ? "bg-orange-500 text-white"
                            : "bg-white text-slate-500 ring-1 ring-slate-200 hover:text-orange-600"
                        }`}
                      >
                        <Ikonka size={15} />
                        {nom}
                      </button>
                    ))}
                  </div>
                </Maydon>

                {/* Mas'ul shaxs */}
                <Maydon label={t("modal.responsibleLabel")}>
                  <div className={`${maydonKlass} flex items-center justify-between !bg-slate-50 text-slate-700`}>
                    <span className="truncate">{masulKorinishi || t("modal.responsiblePlaceholder")}</span>
                    <Lock size={15} className="shrink-0 text-slate-400" />
                  </div>
                </Maydon>

                {/* Sana */}
                <XatoliMaydon xato={fx.xato("date")}>
                  <Maydon label={tushum ? t("modal.incomeDateLabel") : t("modal.expenseDateLabel")}>
                    <HujjatSanasiMaydoni
                      value={sana}
                      onChange={(qiymat) => { fx.tozala("date"); setSana(qiymat); }}
                      aria-label={tushum ? t("modal.incomeDateLabel") : t("modal.expenseDateLabel")}
                      className={maydonKlass}
                    />
                  </Maydon>
                </XatoliMaydon>
              </div>
            </section>

            {/* --- O'ng: kommentariya + tarix --- */}
            <div className="space-y-5">
              <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
                <SectionTitle
                  icon={<MessageSquare size={18} />}
                  text={izohMajburiy(turi) ? t("modal.commentTitleRequired") : t("modal.commentTitle")}
                />
                <XatoliMaydon xato={fx.xato("note")}>
                  <textarea
                    value={izoh}
                    onChange={(event) => { fx.tozala("note"); setIzoh(event.target.value); }}
                    rows={4}
                    placeholder={
                      izohMajburiy(turi) ? t("modal.commentPlaceholderRequired") : t("modal.commentPlaceholder")
                    }
                    className="w-full resize-none rounded-2xl border border-slate-200 p-4 text-sm font-medium outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  />
                </XatoliMaydon>
              </section>
              <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
                <SectionTitle icon={<Clock3 size={18} />} text={t("modal.historyTitle")} />
                <div className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" />
                  <div>
                    <p className="font-bold text-slate-700">{t("modal.historyDraftCreated")}</p>
                    <p className="text-xs font-semibold text-slate-400">{bugungi}</p>
                  </div>
                </div>
              </section>
            </div>
          </fieldset>
          </>
          )}
        </div>

        {tahrirRejim && (
          <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-orange-100 bg-white/75 px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
            {!almashtirish && <button
              type="button"
              onClick={() => void yubor(false)}
              disabled={saqlanmoqda}
              className="h-12 disabled:cursor-not-allowed disabled:opacity-60 rounded-2xl border border-orange-300 bg-white px-7 text-sm font-black text-orange-600 hover:bg-orange-50"
            >
              {t("common:actions.save")}
            </button>}
            <button
              type="button"
              onClick={() => void yubor(true)}
              disabled={saqlanmoqda || (!almashtirish && obyektHolati.korishKutilmoqda)}
              className="h-12 disabled:cursor-not-allowed disabled:opacity-60 rounded-2xl bg-orange-500 px-7 text-sm font-black text-white shadow-lg shadow-orange-100 hover:bg-orange-600"
            >
              {t("modal.saveAndConfirm")}
            </button>
          </footer>
        )}
        </form>
      </div>
    </AppModal>
  );
}

function SectionTitle({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="mb-4 flex items-center gap-2 border-b border-orange-100 pb-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#2563EB]">
        {icon}
      </span>
      <h3 className="text-sm font-black uppercase tracking-wide text-slate-600">{text}</h3>
    </div>
  );
}

function Maydon({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2 text-sm font-bold text-slate-500">
      <span>{label}</span>
      {children}
    </label>
  );
}
