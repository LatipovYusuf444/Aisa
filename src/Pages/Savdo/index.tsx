import { useEffect, useMemo, useRef, useState } from "react";
import { subMonths } from "date-fns";
import {
  CheckCircle2,
  CircleAlert,
  Plus,
  Search,
  ShoppingCart,
  SquareKanban,
  Table2,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useValyutaStore } from "@/lib/valyuta";
import { katalogniOldindanIsitish, sotuvTafsilotiniOlish, sotuvlarSahifasiniOlish, sotuvlarXulosasiniOlish, type SotuvlarXulosasi } from "@/api/savdoApi";
import { useShallow } from "zustand/react/shallow";
import { useSavdoStore } from "@/store/savdoStore";
import type { Sotuv, SotuvHolati, SotuvYaratishMalumoti, TaxtaKartochkasi, TolovQoshishMalumoti, TolovTuri } from "@/types/savdo";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { rolniNormallashtirish } from "@/lib/roles";
import { bekorQilishRuxsatiBormi } from "@/lib/hujjatRuxsati";
import type { TaxtaAmali, TaxtaRuxsatlari } from "@/lib/sotuvTaxtasi";
import SotuvKanban from "./SotuvKanban";
import BekorQilinganlar from "./BekorQilinganlar";
import Buyurtmalar from "./Buyurtmalar";
import MahsulotQaytarishModal from "./MahsulotQaytarishModal";
import Qaytarish from "./Qaytarish";
import Savatcha from "./Savatcha";
import SotuvlarJadvali from "./SotuvlarJadvali";
import SotuvStatistikasi from "./SotuvStatistikasi";
import JadvalYuklanmoqda from "./JadvalYuklanmoqda";
import { bugungiSanaKaliti, mahalliySanaKaliti } from "@/lib/sanaKaliti";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import SotuvTafsilotlariModal from "./SotuvTafsilotlariModal";
import ModalYuklanmoqda from "@/Components/common/ModalYuklanmoqda";
import Tarix from "./Tarix";
import Tolovlar from "./Tolovlar";
import Qarzdorliklar from "../Qarzdorlik";
import YangiSotuvModal from "./YangiSotuvModal";
import { aralashJamiMatni, mijozNomi, sotuvHolati, sotuvQarzdorlikSummasi, sotuvRaqami, sotuvValyutasi } from "./savdoYordamchilari";
import SavdoSelect from "./SavdoSelect";
import DateRangePicker from "@/Components/ui/DateRangePicker";

type SavdoTabi =
  | "barchasi"
  | "savatcha"
  | "tarix"
  | "tolovlar"
  | "qarzdorliklar"
  | "qaytarish"
  | "buyurtmalar"
  | "bekor-qilingan";

const KORINISH_KALITI = "yepost-savdo-korinish";

export default function Savdo() {
  const { t } = useTranslation("savdo_bosh");
  const {
    sotuvlar,
    sotuvlarToliq,
    qaytarishlar,
    omborlar,
    mijozlar,
    mijozKompaniyalari,
    xodimlar,
    qoldiqlar,
    tanlanganSotuv,
    tafsilotYuklanmoqda,
    qoldiqYuklanmoqda,
    yuklanmoqda,
    amalBajarilmoqda,
    xatolik,
    boshlangichMalumotlarniYuklash,
    qoldiqlarniYuklash,
    sotuvTafsilotiniYuklash,
    yangiSotuvYaratish,
    sotuvniYangilash,
    sotuvniTasdiqlash,
    sotuvgaTolovQoshish,
    sotuvniBekorQilish,
    sotuvniOchirish,
    sotuvniTiklash,
    yangiQaytarishYaratish,
    qaytarishniTasdiqlash,
    qaytarishniBekorQilish,
    qaytarishniOchirish,
    qaytarishniTiklash,
    tanlanganSotuvniTozalash,
    xatolikniTozalash,
    sotuvlarniBoyitish,
    mijozlarniOldindanYuklash,
    mijozlarniTuldirish,
    qaytarishlarniYuklash,
  } = useSavdoStore(useShallow((holat) => ({
    sotuvlar: holat.sotuvlar,
    sotuvlarToliq: holat.sotuvlarToliq,
    qaytarishlar: holat.qaytarishlar,
    omborlar: holat.omborlar,
    mijozlar: holat.mijozlar,
    mijozKompaniyalari: holat.mijozKompaniyalari,
    xodimlar: holat.xodimlar,
    qoldiqlar: holat.qoldiqlar,
    tanlanganSotuv: holat.tanlanganSotuv,
    tafsilotYuklanmoqda: holat.tafsilotYuklanmoqda,
    qoldiqYuklanmoqda: holat.qoldiqYuklanmoqda,
    yuklanmoqda: holat.yuklanmoqda,
    amalBajarilmoqda: holat.amalBajarilmoqda,
    xatolik: holat.xatolik,
    boshlangichMalumotlarniYuklash: holat.boshlangichMalumotlarniYuklash,
    qoldiqlarniYuklash: holat.qoldiqlarniYuklash,
    sotuvTafsilotiniYuklash: holat.sotuvTafsilotiniYuklash,
    yangiSotuvYaratish: holat.yangiSotuvYaratish,
    sotuvniYangilash: holat.sotuvniYangilash,
    sotuvniTasdiqlash: holat.sotuvniTasdiqlash,
    sotuvgaTolovQoshish: holat.sotuvgaTolovQoshish,
    sotuvniBekorQilish: holat.sotuvniBekorQilish,
    sotuvniOchirish: holat.sotuvniOchirish,
    sotuvniTiklash: holat.sotuvniTiklash,
    yangiQaytarishYaratish: holat.yangiQaytarishYaratish,
    qaytarishniTasdiqlash: holat.qaytarishniTasdiqlash,
    qaytarishniBekorQilish: holat.qaytarishniBekorQilish,
    qaytarishniOchirish: holat.qaytarishniOchirish,
    qaytarishniTiklash: holat.qaytarishniTiklash,
    tanlanganSotuvniTozalash: holat.tanlanganSotuvniTozalash,
    xatolikniTozalash: holat.xatolikniTozalash,
    sotuvlarniBoyitish: holat.sotuvlarniBoyitish,
    mijozlarniOldindanYuklash: holat.mijozlarniOldindanYuklash,
    mijozlarniTuldirish: holat.mijozlarniTuldirish,
    qaytarishlarniYuklash: holat.qaytarishlarniYuklash,
  })));
  const [searchParams, setSearchParams] = useSearchParams();
  const [qidiruv, setQidiruv] = useState("");
  const [sanaDan, setSanaDan] = useState(() => mahalliySanaKaliti(subMonths(new Date(), 1)));
  const [sanaGacha, setSanaGacha] = useState(bugungiSanaKaliti);
  const [statusFilteri, setStatusFilteri] = useState<SotuvHolati | "barchasi">("barchasi");
  const [tolovFilteri, setTolovFilteri] = useState<TolovTuri | "barchasi">("barchasi");
  // Valyuta filtri (04.12, GET /sales?currency=UZS|USD): faqat ikki valyutali rejimda ko'rinadi va ishlaydi.
  const [valyutaFilteriTanlovi, setValyutaFilteri] = useState<"barchasi" | "UZS" | "USD">("barchasi");
  const valyutaFiltriKorinsin = useValyutaStore((holat) => holat.rejimYoniq);
  const valyutaFilteri = valyutaFiltriKorinsin ? valyutaFilteriTanlovi : "barchasi";
  const [yangiSotuvOchiq, setYangiSotuvOchiq] = useState(false);
  const [yangiSotuvVarianti, setYangiSotuvVarianti] = useState<"sale" | "draft">("sale");
  const [qaytarishModalSotuv, setQaytarishModalSotuv] = useState<Sotuv | null>(null);
  // Qoralamalar ro'yxatidagi "Tahrirlash" tafsilot oynasini "Tovarlar" bo'limida ochadi; boshqa joydan ochilganda odatdagidek.
  const [tahrirRejimi, setTahrirRejimi] = useState(false);
  const [xabar, setXabar] = useState("");
  // "Barcha sotuvlar" ko'rinishi: Jadval yoki Kanban (tanlov brauzerda eslab qolinadi).
  const [korinish, setKorinish] = useState<"jadval" | "kanban">(() => {
    try {
      return window.localStorage.getItem(KORINISH_KALITI) === "kanban" ? "kanban" : "jadval";
    } catch {
      return "jadval";
    }
  });
  // Kanban sudrashidan ochilgan sotuv oynasi: ombordan chiqarish yoki to'lov oynasi darrov ochiladi.
  const [boshlangichAmal, setBoshlangichAmal] = useState<"ombordanChiqarish" | "tolov" | undefined>(undefined);
  const [kanbanYangilanish, setKanbanYangilanish] = useState(0);
  // Kanban amali oyna yopilganda yakunlanadi: natija (true — tasdiqlandi yoki to'lov qo'shildi) shu yerda kutiladi.
  const kanbanAmalYakuni = useRef<((natija: boolean) => void) | null>(null);
  const kanbanAmalBajarildi = useRef(false);
  const profil = useAuthProfileStore((holat) => holat.profil);
  const kanbanRuxsati = useMemo<TaxtaRuxsatlari>(() => {
    const rol = rolniNormallashtirish(profil?.role);
    return {
      amal: rol === "KASSIR" || rol === "OMBORCHI" || rol === "ADMIN" || rol === "DIREKTOR",
      bekor: bekorQilishRuxsatiBormi(profil, "savdo"),
    };
  }, [profil]);

  const tablar = useMemo<Array<{ id: SavdoTabi; nomi: string }>>(
    () => [
      { id: "barchasi", nomi: t("savdoSahifasi.tabs.barchasi") },
      { id: "savatcha", nomi: t("savdoSahifasi.tabs.savatcha") },
      { id: "tarix", nomi: t("savdoSahifasi.tabs.tarix") },
      { id: "tolovlar", nomi: t("savdoSahifasi.tabs.tolovlar") },
      { id: "qarzdorliklar", nomi: t("savdoSahifasi.tabs.qarzdorliklar") },
      { id: "qaytarish", nomi: t("savdoSahifasi.tabs.qaytarish") },
      { id: "buyurtmalar", nomi: t("savdoSahifasi.tabs.buyurtmalar") },
      { id: "bekor-qilingan", nomi: t("savdoSahifasi.tabs.bekorQilingan") },
    ],
    [t]
  );

  const statusFilterlari = useMemo<Array<{ value: SotuvHolati | "barchasi"; label: string }>>(
    () => [
      { value: "barchasi", label: t("savdoSahifasi.statusFilter.barchasi") },
      { value: "DRAFT", label: t("savdoSahifasi.statusFilter.draft") },
      { value: "CONFIRMED", label: t("savdoSahifasi.statusFilter.confirmed") },
      { value: "CANCELLED", label: t("savdoSahifasi.statusFilter.cancelled") },
    ],
    [t]
  );

  const valyutaFilterlari = useMemo<Array<{ value: "barchasi" | "UZS" | "USD"; label: string }>>(
    () => [
      { value: "barchasi", label: t("savdoSahifasi.currencyFilter.barchasi") },
      { value: "UZS", label: t("savdoSahifasi.currencyFilter.uzs") },
      { value: "USD", label: t("savdoSahifasi.currencyFilter.usd") },
    ],
    [t]
  );

  const tolovFilterlari = useMemo<Array<{ value: TolovTuri | "barchasi"; label: string }>>(
    () => [
      { value: "barchasi", label: t("savdoSahifasi.paymentFilter.barchasi") },
      { value: "CASH", label: t("savdoSahifasi.paymentFilter.cash") },
      { value: "CARD", label: t("savdoSahifasi.paymentFilter.card") },
      { value: "BANK", label: t("savdoSahifasi.paymentFilter.bank") },
      { value: "DEBT", label: t("savdoSahifasi.paymentFilter.debt") },
      { value: "BALANCE", label: t("savdoSahifasi.paymentFilter.balance") },
    ],
    [t]
  );

  const urlTab = searchParams.get("tab") as SavdoTabi | null;
  const faolTab: SavdoTabi = tablar.some((tab) => tab.id === urlTab)
    ? (urlTab as SavdoTabi)
    : "barchasi";
  const sahifaSarlavhasi =
    faolTab === "tarix"
      ? t("savdoSahifasi.titles.tarix")
      : faolTab === "bekor-qilingan"
        ? t("savdoSahifasi.titles.bekorQilingan")
        : t("savdoSahifasi.titles.barchasi");
  const statusFilterKorinsin = faolTab !== "tarix" && faolTab !== "bekor-qilingan";
  const yangiSotuvKorinsin = faolTab === "barchasi";
  const kanbanRejimi = faolTab === "barchasi" && korinish === "kanban";

  function korinishniTanlash(yangi: "jadval" | "kanban") {
    setKorinish(yangi);
    try {
      window.localStorage.setItem(KORINISH_KALITI, yangi);
    } catch {
      // Saqlab bo'lmasa ham tanlov shu sessiyada ishlaydi.
    }
  }

  useEffect(() => {
    void boshlangichMalumotlarniYuklash();
  }, [boshlangichMalumotlarniYuklash]);
  useEffect(() => () => tanlanganSotuvniTozalash(), [tanlanganSotuvniTozalash]);
  // Katalog fonda oldindan isitiladi — sahifaning o'z so'rovlari ketgandan keyin; "Yangi sotuv" bosilguncha odatda tayyor bo'ladi.
  useEffect(() => {
    const taymer = window.setTimeout(katalogniOldindanIsitish, 1500);
    return () => window.clearTimeout(taymer);
  }, []);

  // Qaytarishlar va ombor qoldig'i ochilishda olinmaydi: faqat ularni ishlatadigan bo'lim yoki oyna ochilganda (qoldiq 30 s keshlanadi).
  const qaytarishKerak = faolTab === "tarix" || faolTab === "tolovlar" || faolTab === "qaytarish";
  useEffect(() => {
    if (qaytarishKerak) void qaytarishlarniYuklash();
  }, [qaytarishKerak, qaytarishlarniYuklash]);
  const qoldiqKerak = faolTab === "savatcha" || yangiSotuvOchiq;
  useEffect(() => {
    if (qoldiqKerak) void qoldiqlarniYuklash(undefined, { kesh: true });
  }, [qoldiqKerak, qoldiqlarniYuklash]);

  // Mijozlar ro'yxati og'ir boshlang'ich yuklash (ombor qoldig'i, katalog) tugashini kutmaydi: sotuvlar ro'yxatida nomlar darrov chiqadi.
  const [mijozlarTayyor, setMijozlarTayyor] = useState(false);
  useEffect(() => {
    void mijozlarniOldindanYuklash().finally(() => setMijozlarTayyor(true));
  }, [mijozlarniOldindanYuklash]);

  // Bildirishnomadan (mijoz nakladnoyga javob bergan) /savdo?sotuv=<id> havolasi: sotuv kartasi ochiladi, havola tozalanadi.
  const havolaSotuvi = searchParams.get("sotuv");
  useEffect(() => {
    if (!havolaSotuvi) return;
    setTahrirRejimi(false);
    setBoshlangichAmal(undefined);
    setSearchParams(
      (joriy) => {
        const yangi = new URLSearchParams(joriy);
        yangi.delete("sotuv");
        return yangi;
      },
      { replace: true }
    );
    void (async () => {
      const sotuv = await sotuvTafsilotiniYuklash(havolaSotuvi);
      if (sotuv) await qoldiqlarniYuklash(sotuv.warehouseId, { kesh: true });
    })();
  }, [havolaSotuvi, setSearchParams, sotuvTafsilotiniYuklash, qoldiqlarniYuklash]);

  useEffect(() => {
    const yangiSotuvniOchish = () => {
      setYangiSotuvVarianti("sale");
      setYangiSotuvOchiq(true);
    };
    window.addEventListener("savdo:yangi-sotuv", yangiSotuvniOchish);
    return () => window.removeEventListener("savdo:yangi-sotuv", yangiSotuvniOchish);
  }, []);

  useEffect(() => {
    if (!xabar) return;
    const timer = window.setTimeout(() => setXabar(""), 2500);
    return () => window.clearTimeout(timer);
  }, [xabar]);
  // ---- Server tomonidan filtr/sahifalash (GET /sales) va kartalar xulosasi (GET /sales/summary) ----
  // Server rejimi faqat "Barcha sotuvlar" tabida va to'lov turi filtri yo'q bo'lganda ishlaydi (server to'lov turi bo'yicha filtrlamaydi).
  // So'rov muvaffaqiyatsiz bo'lsa, avvalgidek yuklangan ro'yxatdan brauzerda filtrlanadi.
  const [serverSahifaTanlovi, setServerSahifaTanlovi] = useState({ kalit: "", page: 1 });
  const [serverHajm, setServerHajm] = useState(20);
  const [qidiruvKechiktirilgan, setQidiruvKechiktirilgan] = useState("");
  // Server qatorlari xom saqlanadi, mijoz/xodim/ombor nomlari do'kondagi ro'yxatlar o'zgarganda qayta boyitiladi
  // (ro'yxatlar sotuvlardan keyin kelsa ham "Donalik mijoz" bo'lib qolmasligi uchun).
  const [serverXom, setServerXom] = useState<Sotuv[]>([]);
  const [serverJami, setServerJami] = useState(0);
  const [serverYuklanmoqda, setServerYuklanmoqda] = useState(false);
  const [serverYuklanganKalit, setServerYuklanganKalit] = useState("");
  const [serverXatoKaliti, setServerXatoKaliti] = useState("");
  const [serverYangilanish, setServerYangilanish] = useState(0);
  const [xulosa, setXulosa] = useState<SotuvlarXulosasi | null>(null);
  // sotuvlarniBoyitish do'kon holatini o'qiydi: ro'yxatlar (mijoz, xodim, ombor) o'zgarganda server qatorlari qayta boyitiladi.
  const serverQatorlar = useMemo(
    () => sotuvlarniBoyitish(serverXom),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [serverXom, mijozlar, mijozKompaniyalari, xodimlar, omborlar, qoldiqlar]
  );

  // Sotuvga biriktirilgan, lekin mijozlar ro'yxatida topilmagan mijozlar (ro'yxat to'liq emas yoki mijoz keyin qo'shilgan) id bo'yicha olinadi.
  useEffect(() => {
    if (!mijozlarTayyor) return;
    const idlar = [...sotuvlar, ...serverQatorlar].flatMap((sotuv) => (sotuv.customerId && !sotuv.customer ? [sotuv.customerId] : []));
    if (idlar.length > 0) void mijozlarniTuldirish(idlar);
  }, [mijozlarTayyor, sotuvlar, serverQatorlar, mijozlarniTuldirish]);

  useEffect(() => {
    const kechiktirish = window.setTimeout(() => setQidiruvKechiktirilgan(qidiruv.trim()), 350);
    return () => window.clearTimeout(kechiktirish);
  }, [qidiruv]);

  // Sotuv o'zgarganda (tasdiqlash, bekor qilish, to'lov, o'chirish) server ro'yxati va xulosa qayta olinadi.
  useEffect(() => {
    const yangilash = () => setServerYangilanish((joriy) => joriy + 1);
    window.addEventListener("savdo:yangilandi", yangilash);
    return () => window.removeEventListener("savdo:yangilandi", yangilash);
  }, []);

  const serverFiltrKaliti = [sanaDan, sanaGacha, statusFilteri, valyutaFilteri, qidiruvKechiktirilgan, serverHajm].join("|");
  const serverRejimi = faolTab === "barchasi" && tolovFilteri === "barchasi" && serverXatoKaliti !== serverFiltrKaliti;
  // Filtr o'zgarsa sahifa avtomatik 1 ga qaytadi (alohida qo'shimcha so'rovsiz).
  const serverSahifa = serverSahifaTanlovi.kalit === serverFiltrKaliti ? serverSahifaTanlovi.page : 1;

  useEffect(() => {
    // Kanban ko'rinishida jadval so'rovi yuborilmaydi (taxta o'z ma'lumotini oladi).
    if (!serverRejimi || kanbanRejimi) return;
    let faol = true;
    setServerYuklanmoqda(true);
    void sotuvlarSahifasiniOlish({
      dateFrom: sanaDan || undefined,
      dateTo: sanaGacha || undefined,
      status: statusFilteri === "barchasi" ? undefined : statusFilteri,
      currency: valyutaFilteri === "barchasi" ? undefined : valyutaFilteri,
      search: qidiruvKechiktirilgan || undefined,
      page: serverSahifa,
      pageSize: serverHajm,
    })
      .then((javob) => {
        if (!faol) return;
        setServerXom(javob.items);
        setServerJami(javob.total);
        setServerYuklanganKalit(serverFiltrKaliti);
      })
      .catch(() => {
        if (faol) setServerXatoKaliti(serverFiltrKaliti);
      })
      .finally(() => {
        if (faol) setServerYuklanmoqda(false);
      });
    return () => {
      faol = false;
    };
    // sotuvlarniBoyitish store'da barqaror funksiya.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverRejimi, kanbanRejimi, sanaDan, sanaGacha, statusFilteri, valyutaFilteri, qidiruvKechiktirilgan, serverSahifa, serverHajm, serverYangilanish]);

  useEffect(() => {
    if (faolTab !== "barchasi") return;
    let faol = true;
    void sotuvlarXulosasiniOlish({ dateFrom: sanaDan || undefined, dateTo: sanaGacha || undefined })
      .then((javob) => {
        if (faol) setXulosa(javob);
      })
      .catch(() => {
        if (faol) setXulosa(null);
      });
    return () => {
      faol = false;
    };
  }, [faolTab, sanaDan, sanaGacha, serverYangilanish]);

  const qidirilganSotuvlar = useMemo(() => {
    const qiymat = qidiruv.trim().toLowerCase();
    const sanaBoyicha = sotuvlar.filter((sotuv) => {
      if (!sanaDan && !sanaGacha) return true;
      // Hujjat sanasi (`date`); eski yozuvlarda — yaratilgan vaqt.
      const hujjatVaqti = sotuv.date ?? sotuv.createdAt;
      if (!hujjatVaqti) return false;
      const sana = new Date(hujjatVaqti);
      if (Number.isNaN(sana.getTime())) return false;
      const kalit = `${sana.getFullYear()}-${String(sana.getMonth() + 1).padStart(2, "0")}-${String(sana.getDate()).padStart(2, "0")}`;
      return (!sanaDan || kalit >= sanaDan) && (!sanaGacha || kalit <= sanaGacha);
    });

    const filterlangan = sanaBoyicha.filter((sotuv) => {
      const statusMos =
        !statusFilterKorinsin ||
        statusFilteri === "barchasi" ||
        sotuvHolati(sotuv) === statusFilteri;
      const tolovMos =
        tolovFilteri === "barchasi" ||
        (tolovFilteri === "DEBT"
          ? sotuvHolati(sotuv) === "CONFIRMED" && sotuvQarzdorlikSummasi(sotuv) > 0
          : sotuv.payments?.some((tolov) => String(tolov.paymentType).toUpperCase() === tolovFilteri));

      // Server rejimi ishlamasa (boshqa tab, to'lov turi filtri) valyuta brauzerda filtrlanadi — serverdagi qoida bilan bir xil (Sale.currency).
      const valyutaMos = valyutaFilteri === "barchasi" || sotuvValyutasi(sotuv) === valyutaFilteri;

      return statusMos && tolovMos && valyutaMos;
    });

    const tartiblangan =
      tolovFilteri === "DEBT"
        ? [...filterlangan].sort((a, b) => sotuvQarzdorlikSummasi(b) - sotuvQarzdorlikSummasi(a))
        : filterlangan;

    if (!qiymat) return tartiblangan;

    return tartiblangan.filter((sotuv) =>
      [
        sotuvRaqami(sotuv),
        mijozNomi(sotuv),
        sotuv.customer?.phone,
        sotuv.clientCompany?.phone,
        sotuv.walkInCustomerPhone,
        sotuv.status,
        sotuv.note,
        ...(sotuv.payments?.map((tolov) => tolov.paymentType) ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(qiymat)
    );
  }, [qidiruv, sanaDan, sanaGacha, sotuvlar, statusFilterKorinsin, statusFilteri, tolovFilteri, valyutaFilteri]);

  const qarzXulosasi = useMemo(() => {
    if (tolovFilteri !== "DEBT") return null;
    const qarzdorlar = new Set(qidirilganSotuvlar.map((sotuv) => sotuv.customerId ?? sotuv.clientCompanyId ?? sotuv.id));
    return {
      sotuvlar: qidirilganSotuvlar.length,
      qarzdorlar: qarzdorlar.size,
      jami: aralashJamiMatni(qidirilganSotuvlar.map((sotuv) => ({ summa: sotuvQarzdorlikSummasi(sotuv), valyuta: sotuvValyutasi(sotuv) }))),
    };
  }, [qidirilganSotuvlar, tolovFilteri]);

  async function sotuvniYuklabOchish(sotuv: Sotuv, tahrirlash: boolean) {
    setTahrirRejimi(tahrirlash);
    setBoshlangichAmal(undefined);
    await Promise.all([
      sotuvTafsilotiniYuklash(sotuv.id),
      qoldiqlarniYuklash(sotuv.warehouseId, { kesh: true }),
    ]);
  }

  async function sotuvniOchish(sotuv: Sotuv) {
    await sotuvniYuklabOchish(sotuv, false);
  }

  async function sotuvniTahrirlashgaOchish(sotuv: Sotuv) {
    await sotuvniYuklabOchish(sotuv, true);
  }

  async function mahsulotQaytarishniOchish(sotuv: Sotuv) {
    try {
      const [toliqSotuv] = await Promise.all([sotuvTafsilotiniOlish(sotuv.id), qaytarishlarniYuklash()]);
      setQaytarishModalSotuv(toliqSotuv);
    } catch {
      await qaytarishlarniYuklash();
      setQaytarishModalSotuv(sotuv);
    }
  }

  async function yangiSotuvniSaqlash(malumot: SotuvYaratishMalumoti) {
    const sotuv = await yangiSotuvYaratish(malumot);

    if (!sotuv) return false;
    setXabar(
      yangiSotuvVarianti === "draft"
        ? "savdoSahifasi.messages.draftSaved"
        : "savdoSahifasi.messages.draftCreated"
    );
    return true;
  }

  async function tasdiqlash(sotuvId: string) {
    const muvaffaqiyatli = await sotuvniTasdiqlash(sotuvId);
    if (muvaffaqiyatli) kanbanAmalBajarildi.current = true;
    if (muvaffaqiyatli) setXabar("savdoSahifasi.messages.paymentConfirmed");
    return muvaffaqiyatli;
  }

  async function bekorQilish(sotuvId: string) {
    // Tasdiqlash oynasida ixtiyoriy sabab ham so'raladi (backend `cancelReason` sifatida saqlaydi); bo'sh qoldirilsa sababsiz bekor qilinadi.
    const { rozi, sabab } = await tasdiqSorash(t("savdoSahifasi.confirmCancel"), { ohang: "qizil", sabab: true });
    if (!rozi) return false;

    const muvaffaqiyatli = await sotuvniBekorQilish(sotuvId, sabab);
    if (muvaffaqiyatli) setXabar("savdoSahifasi.messages.saleCancelled");
    return muvaffaqiyatli;
  }

  function kanbanniYangilash() {
    if (kanbanRejimi) setKanbanYangilanish((joriy) => joriy + 1);
  }

  // Kutilayotgan Kanban amalini yakunlaydi (bir marta).
  function kanbanAmaliniYakunlash(natija: boolean) {
    const yakun = kanbanAmalYakuni.current;
    kanbanAmalYakuni.current = null;
    if (!yakun) return;
    setBoshlangichAmal(undefined);
    yakun(natija);
  }

  // Sotuv oynasi (yoki uning yuklanishi) yopilganda: Kanban amali yakunlanadi va taxta qayta olinadi.
  function sotuvOynasiniYopish() {
    const amalKutilmoqda = kanbanAmalYakuni.current !== null;
    // Ombordan chiqarish oynasi do'kon orqali tasdiqlaydi: natija sotuv holatidan olinadi.
    if (amalKutilmoqda && boshlangichAmal === "ombordanChiqarish" && tanlanganSotuv && sotuvHolati(tanlanganSotuv) !== "DRAFT") kanbanAmalBajarildi.current = true;
    tanlanganSotuvniTozalash();
    // Amal kutilayotgan bo'lsa taxtani kanbanAmali o'zi yangilaydi.
    if (amalKutilmoqda) kanbanAmaliniYakunlash(kanbanAmalBajarildi.current);
    else kanbanniYangilash();
  }

  async function tolovQoshish(sotuvId: string, tolov: TolovQoshishMalumoti) {
    const natija = await sotuvgaTolovQoshish(sotuvId, tolov);
    if (natija) kanbanAmalBajarildi.current = true;
    return natija;
  }

  function kanbanKartochkasiniOchish(sotuvId: string) {
    setTahrirRejimi(false);
    setBoshlangichAmal(undefined);
    void (async () => {
      const sotuv = await sotuvTafsilotiniYuklash(sotuvId);
      if (sotuv) await qoldiqlarniYuklash(sotuv.warehouseId, { kesh: true });
    })();
  }

  // Kanban sudrash amali: tasdiqlash/to'lov — sotuv oynasi kerakli bo'lim bilan ochiladi va u yopilganda yakunlanadi;
  // bekor qilish — mavjud sabab so'rovi orqali.
  async function kanbanAmali(amal: TaxtaAmali, kartochka: TaxtaKartochkasi): Promise<boolean> {
    if (amal === "bekor") {
      const natija = await bekorQilish(kartochka.id);
      setKanbanYangilanish((joriy) => joriy + 1);
      return natija;
    }
    kanbanAmaliniYakunlash(false);
    const natija = await new Promise<boolean>((resolve) => {
      kanbanAmalYakuni.current = resolve;
      kanbanAmalBajarildi.current = false;
      setTahrirRejimi(false);
      setBoshlangichAmal(amal === "tasdiqlash" ? "ombordanChiqarish" : "tolov");
      void (async () => {
        const sotuv = await sotuvTafsilotiniYuklash(kartochka.id);
        // Yuklab bo'lmadi yoki yuklash bekor qilindi — kartochka joyiga qaytadi.
        if (!sotuv) {
          kanbanAmaliniYakunlash(false);
          return;
        }
        await qoldiqlarniYuklash(sotuv.warehouseId, { kesh: true });
      })();
    });
    setKanbanYangilanish((joriy) => joriy + 1);
    return natija;
  }

  return (
    <div className="savdo-table-typography space-y-5">
      {xatolik && (
        <div
          className="flex items-start justify-between gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-semibold text-red-600"
        >
          <div className="flex items-start gap-2">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <span>{xatolik}</span>
          </div>
          <button onClick={xatolikniTozalash} className="font-black">
            {t("savdoSahifasi.closeError")}
          </button>
        </div>
      )}

      {xabar && (
        <div className="fixed right-6 top-6 z-[100060] flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-100 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-[0_18px_50px_rgba(15,23,42,.16)] ring-1 ring-white/80">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p className="font-black text-emerald-700">{t("savdoSahifasi.successTitle")}</p>
            <p className="mt-0.5 leading-5 text-slate-500">{t(xabar)}</p>
          </div>
        </div>
      )}

      {(
        <>
          {faolTab === "savatcha" && (
            <Savatcha
              sotuvlar={sotuvlar}
              xodimlar={xodimlar}
              mijozlar={mijozlar}
              qoldiqlar={qoldiqlar}
              amalBajarilmoqda={amalBajarilmoqda}
              yuklanmoqda={yuklanmoqda}
              onQoshish={() => {
                setYangiSotuvVarianti("draft");
                setYangiSotuvOchiq(true);
              }}
              onSotuvniOchish={sotuvniOchish}
              onTahrirlash={sotuvniTahrirlashgaOchish}
              onDavomEttirish={async (sotuv) => {
                await sotuvniOchish(sotuv);
              }}
              onRefresh={() => Promise.all([boshlangichMalumotlarniYuklash(), qoldiqlarniYuklash()]).then(() => undefined)}
              onXabar={setXabar}
            />
          )}

          {faolTab === "barchasi" && (
            <SotuvStatistikasi
              sotuvlar={sotuvlar}
              yuklanmoqda={yuklanmoqda}
              sanaDan={sanaDan}
              sanaGacha={sanaGacha}
              xulosa={xulosa}
              malumotToliq={sotuvlarToliq}
              onSanaTanlash={(dan, gacha) => {
                setSanaDan(dan);
                setSanaGacha(gacha);
              }}
              onQarzniKorsatish={() => {
                setStatusFilteri("barchasi");
                setTolovFilteri("DEBT");
                // Qarz filtri jadvalda ko'rinadi.
                if (kanbanRejimi) korinishniTanlash("jadval");
              }}
            />
          )}

          {!["tolovlar", "qarzdorliklar", "qaytarish", "savatcha", "bekor-qilingan", "buyurtmalar"].includes(faolTab) && (
            <section className="overflow-hidden rounded-[30px] border border-gray-100 bg-white shadow-[0_18px_60px_rgba(15,23,42,0.06)]">
              <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-6 sm:px-10 sm:py-7">
                <h1 className="savdo-section-title">{sahifaSarlavhasi}</h1>
                {!kanbanRejimi && (
                  <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-orange-50 px-2.5 text-xs font-black tabular-nums text-[#2563EB] ring-1 ring-orange-100">
                    {serverRejimi && serverYuklanganKalit === serverFiltrKaliti ? serverJami : qidirilganSotuvlar.length}
                  </span>
                )}
                {faolTab === "barchasi" && (
                  <div role="group" aria-label={t("korinish.label")} className="ml-auto inline-flex shrink-0 rounded-xl bg-gray-100 p-1">
                    {([
                      { id: "jadval", Belgi: Table2 },
                      { id: "kanban", Belgi: SquareKanban },
                    ] as const).map(({ id, Belgi }) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={korinish === id}
                        onClick={() => korinishniTanlash(id)}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition ${
                          korinish === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        <Belgi size={16} />
                        {t(`korinish.${id}`)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Tor ekranda (yon panel ochiq) filtrlar keyingi qatorga o'tadi va qidiruv torayadi — sana filtri kesilib qolmaydi. */}
              <div className="flex flex-col gap-4 px-5 py-5 sm:px-10 sm:py-6 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-1">
                  {yangiSotuvKorinsin && (
                    <button
                      onClick={() => {
                        setYangiSotuvVarianti("sale");
                        setYangiSotuvOchiq(true);
                      }}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-orange-600 hover:shadow-lg hover:shadow-orange-500/20"
                    >
                      <Plus size={16} />
                      {t("savdoSahifasi.add")}
                    </button>
                  )}

                  <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-gray-200 bg-[#FAFAFA] px-3 transition focus-within:border-orange-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-orange-100 sm:w-[390px] lg:w-auto lg:min-w-[220px] lg:max-w-[390px] lg:flex-1">
                    <input
                      value={qidiruv}
                      onChange={(event) => setQidiruv(event.target.value)}
                      placeholder={faolTab === "tarix" ? t("savdoSahifasi.searchPlaceholderHistory") : t("savdoSahifasi.searchPlaceholder")}
                      className="min-w-0 flex-1 bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
                    />
                    <Search size={18} className="shrink-0 text-gray-300" />
                  </label>
                </div>

                {/* Kanban o'z filtrlariga ega: holat, to'lov turi va sana filtrlari faqat jadvalda. */}
                {!kanbanRejimi && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:ml-auto lg:shrink-0">
                  {statusFilterKorinsin && (
                    <div className="w-full sm:w-[160px]">
                      <SavdoSelect
                        value={statusFilteri}
                        onChange={(value) => setStatusFilteri(value as SotuvHolati | "barchasi")}
                        options={statusFilterlari}
                        portal
                        buttonClassName="h-10 rounded-xl border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
                      />
                    </div>
                  )}

                  {valyutaFiltriKorinsin && (
                    <div className="w-full sm:w-[150px]" data-valyuta-filtri>
                      <SavdoSelect
                        value={valyutaFilteri}
                        onChange={(value) => setValyutaFilteri(value as "barchasi" | "UZS" | "USD")}
                        options={valyutaFilterlari}
                        portal
                        buttonClassName="h-10 rounded-xl border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
                      />
                    </div>
                  )}

                  <div className="w-full sm:w-[170px]">
                    <SavdoSelect
                      value={tolovFilteri}
                      onChange={(value) => setTolovFilteri(value as TolovTuri | "barchasi")}
                      options={tolovFilterlari}
                      portal
                      buttonClassName="h-10 rounded-xl border-gray-200 bg-white px-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
                    />
                  </div>

                  <div className="w-full sm:w-[230px]">
                    <DateRangePicker
                      from={sanaDan}
                      to={sanaGacha}
                      onChange={(from, to) => { setSanaDan(from); setSanaGacha(to); }}
                      compact
                    />
                  </div>
                </div>
                )}
              </div>

              {!kanbanRejimi && qarzXulosasi && (
                <div className="mx-5 mb-2 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-rose-50 px-5 py-3.5 ring-1 ring-rose-100 sm:mx-10">
                  <CircleAlert size={18} className="shrink-0 text-rose-500" />
                  <span className="text-sm font-bold text-rose-700">
                    {t("savdoSahifasi.qarzXulosasi.qarzdorlar", { count: qarzXulosasi.qarzdorlar })}
                  </span>
                  <span className="text-sm text-rose-600">
                    {t("savdoSahifasi.qarzXulosasi.sotuvlar", { count: qarzXulosasi.sotuvlar })}
                  </span>
                  <span className="text-sm text-rose-600">
                    {t("savdoSahifasi.qarzXulosasi.jami")} <b className="font-black text-rose-700">{qarzXulosasi.jami}</b>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTolovFilteri("barchasi")}
                    className="ml-auto text-xs font-bold text-rose-500 transition hover:text-rose-700"
                  >
                    {t("savdoSahifasi.qarzXulosasi.tozalash")}
                  </button>
                </div>
              )}

              {kanbanRejimi && (
                <SotuvKanban
                  qidiruv={qidiruv}
                  omborlar={omborlar}
                  xodimlar={xodimlar}
                  yangilanish={kanbanYangilanish + serverYangilanish}
                  toxtatilgan={Boolean(tanlanganSotuv) || tafsilotYuklanmoqda || yangiSotuvOchiq || Boolean(qaytarishModalSotuv)}
                  ruxsat={kanbanRuxsati}
                  onKartochkaOchish={kanbanKartochkasiniOchish}
                  onAmal={kanbanAmali}
                />
              )}
              {!kanbanRejimi && (((yuklanmoqda && sotuvlar.length === 0) || (faolTab === "barchasi" && serverRejimi && serverYuklanganKalit === "")) && <JadvalYuklanmoqda />)}
              {!kanbanRejimi && !(yuklanmoqda && sotuvlar.length === 0) && !(faolTab === "barchasi" && serverRejimi && serverYuklanganKalit === "") && faolTab === "barchasi" && (
                <SotuvlarJadvali tableId="Savdo/index/sotuvlarjadvali-1"
                  sotuvlar={serverRejimi ? serverQatorlar : qidirilganSotuvlar}
                  serverSahifalash={
                    serverRejimi
                      ? {
                          page: serverSahifa,
                          pageSize: serverHajm,
                          total: serverJami,
                          yuklanmoqda: serverYuklanmoqda,
                          onPageChange: (page) => setServerSahifaTanlovi({ kalit: serverFiltrKaliti, page }),
                          onPageSizeChange: (hajm) => setServerHajm(Math.min(hajm, 100)),
                        }
                      : undefined
                  }
                  onSotuvniOchish={sotuvniOchish}
                  onOchirish={sotuvniOchirish}
                  onTiklash={sotuvniTiklash}
                />
              )}
              {!(yuklanmoqda && sotuvlar.length === 0) && faolTab === "tarix" && (
                <Tarix
                  sotuvlar={qidirilganSotuvlar}
                  qaytarishlar={qaytarishlar}
                  onSotuvniOchish={sotuvniOchish}
                  onQaytarish={(sotuv) => void mahsulotQaytarishniOchish(sotuv)}
                />
              )}
            </section>
          )}

          {faolTab === "buyurtmalar" && (
            <Buyurtmalar
              onSotuvniOchish={sotuvniOchish}
              onOchirish={sotuvniOchirish}
              onTiklash={sotuvniTiklash}
            />
          )}

          {faolTab === "bekor-qilingan" && (
            <BekorQilinganlar
              sotuvlar={sotuvlar}
              yuklanmoqda={yuklanmoqda}
              onSotuvniOchish={sotuvniOchish}
              onYangilash={boshlangichMalumotlarniYuklash}
              onOchirish={sotuvniOchirish}
              onTiklash={sotuvniTiklash}
            />
          )}

          {faolTab === "tolovlar" && (
            <Tolovlar
              sotuvlar={sotuvlar}
              qaytarishlar={qaytarishlar}
              onSotuvniOchish={sotuvniOchish}
            />
          )}
          {faolTab === "qarzdorliklar" && (
            <Qarzdorliklar
              sotuvlar={sotuvlar}
              yuklanmoqda={yuklanmoqda}
              onSotuvniOchish={sotuvniOchish}
              onYangilash={boshlangichMalumotlarniYuklash}
            />
          )}
          {faolTab === "qaytarish" && (
            <Qaytarish
              sotuvlar={sotuvlar}
              yuklanmoqda={yuklanmoqda}
              qaytarishlar={qaytarishlar}
              amalBajarilmoqda={amalBajarilmoqda}
              onSotuvTafsilotiniOlish={sotuvTafsilotiniYuklash}
              onYaratish={yangiQaytarishYaratish}
              onTasdiqlash={qaytarishniTasdiqlash}
              onBekorQilish={qaytarishniBekorQilish}
              onOchirish={qaytarishniOchirish}
              onTiklash={qaytarishniTiklash}
            />
          )}
        </>
      )}

      {!yuklanmoqda && sotuvlar.length === 0 && omborlar.length === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <ShoppingCart size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-black">{t("savdoSahifasi.emptyState.title")}</p>
            <p className="mt-1">
              {t("savdoSahifasi.emptyState.description")}
            </p>
          </div>
        </div>
      )}

      {yangiSotuvOchiq && (
        <YangiSotuvModal
          variant={yangiSotuvVarianti}
          omborlar={omborlar}
          mijozlar={mijozlar}
          mijozKompaniyalari={mijozKompaniyalari}
          xodimlar={xodimlar}
          qoldiqlar={qoldiqlar}
          amalBajarilmoqda={amalBajarilmoqda}
          onOmborTanlash={(omborId) => void qoldiqlarniYuklash(omborId, { kesh: true })}
          onSaqlash={yangiSotuvniSaqlash}
          onYopish={() => {
            setYangiSotuvOchiq(false);
            kanbanniYangilash();
          }}
        />
      )}

      {tafsilotYuklanmoqda && <ModalYuklanmoqda onClose={sotuvOynasiniYopish} />}
      {tanlanganSotuv && !tafsilotYuklanmoqda && (
        <SotuvTafsilotlariModal
          key={tanlanganSotuv.id}
          sotuv={tanlanganSotuv}
          qoldiqlar={qoldiqlar}
          xodimlar={xodimlar}
          amalBajarilmoqda={amalBajarilmoqda || qoldiqYuklanmoqda}
          qoldiqYuklanmoqda={qoldiqYuklanmoqda}
          onYopish={sotuvOynasiniYopish}
          onYangilash={sotuvniYangilash}
          onTolovQoshish={tolovQoshish}
          onTasdiqlash={async (sotuvId) => {
            const muvaffaqiyatli = await tasdiqlash(sotuvId);
            if (muvaffaqiyatli) sotuvOynasiniYopish();
          }}
          onBekorQilish={(sotuvId) => void bekorQilish(sotuvId)}
          boshlangichTab={tahrirRejimi ? "Tovarlar" : undefined}
          boshlangichAmal={boshlangichAmal}
        />
      )}

      {qaytarishModalSotuv && (
        <MahsulotQaytarishModal
          sotuv={qaytarishModalSotuv}
          qaytarishlar={qaytarishlar}
          amalBajarilmoqda={amalBajarilmoqda}
          onYopish={() => setQaytarishModalSotuv(null)}
          onYaratish={yangiQaytarishYaratish}
          onTasdiqlash={qaytarishniTasdiqlash}
          onMuvaffaqiyat={() => setXabar("savdoSahifasi.messages.returnConfirmed")}
        />
      )}
    </div>
  );
}
