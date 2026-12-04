import SmartTable from "@/Components/common/smart-table/SmartTable";
import { bugungiToshkentKuni, toshkentKuni } from "@/lib/hujjatSanasi";
import AppSelect from "@/Components/ui/AppSelect";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useIshlabChiqarishStore } from "@/store/ishlabChiqarishStore";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import type { OmborTuri } from "@/types/ishlabChiqarish";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  Edit3,
  LayoutGrid,
  LoaderCircle,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
  UserRound,
  Warehouse,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import AppModal from "@/Components/common/AppModal";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import ModalYuklanmoqda from "@/Components/common/ModalYuklanmoqda";
import { useModalYuklash } from "@/hooks/useModalYuklash";
import LoadingState from "@/Components/common/LoadingState";
import TablePagination from "@/Components/common/TablePagination";
import { manzilniKoordinatadanAniqlash } from "@/api/omborApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { useOmborStore } from "@/store/omborStore";
import type { Ombor, OmborSaqlashMalumoti } from "@/types/ombor";
import FiliallarBoshqaruvi from "./FiliallarBoshqaruvi";
import Kompaniyalar from "./Kompaniyalar";
import OrganizationTablari, { type OrganizationTab } from "./OrganizationTablari";
import OmborJadval from "./OmborJadval";

type Korinish = "jadval" | "kartochka";

// Ombor oynasida server xatosi qaysi maydonga tegishli (kalit — so'rov tanasidagi backend nomi).
const OMBOR_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  name: { maydonlar: ["name"], kodlar: ["name"], sozlar: ["ombor nomi", "название склада"] },
  latitude: { maydonlar: ["latitude", "longitude"], kodlar: ["latitude", "longitude", "coordinate"], sozlar: ["koordinata", "координат"] },
  address: { maydonlar: ["address"], kodlar: ["address"], sozlar: ["manzil", "адрес"] },
  openingTime: { maydonlar: ["openingTime", "closingTime"], kodlar: ["opening", "closing", "working_hours"], sozlar: ["ish vaqti", "ishlash vaqti", "время работы"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["responsible"], sozlar: ["mas'ul", "ответствен"] },
  kind: { maydonlar: ["kind"], kodlar: ["kind"] },
};

function ismBoshHarflari(nom: string) {
  return nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((qism) => qism[0]?.toUpperCase())
    .join("");
}

export default function Ombor() {
  const { t } = useTranslation("ombor_bosh");
  const {
    omborlar,
    filiallar,
    xodimlar,
    omborMasullari,
    yuklanmoqda,
    amalBajarilmoqda,
    xatolik,
    malumotlarniYuklashAgarKerak,
    omborMalumotlariniYuklash,
    omborYaratish,
    omborOlish,
    omborYangilash,
    omborOchirish,
    xatolikniTozalash,
  } = useOmborStore();
  const [organizationTab, setOrganizationTab] = useState<OrganizationTab>("omborlar");
  const [korinish, setKorinish] = useState<Korinish>("jadval");
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(10);
  const [korinishMenuOchiq, setKorinishMenuOchiq] = useState(false);
  const [modalOchiq, setModalOchiq] = useState(false);
  const omborTafsiloti = useModalYuklash<Ombor>();
  const [tahrirOmbor, setTahrirOmbor] = useState<Ombor | null>(null);
  const [name, setName] = useState("");
  const [branchId, setBranchId] = useState("");
  const [gps, setGps] = useState("");
  const [address, setAddress] = useState("");
  const [openingTime, setOpeningTime] = useState("09:00");
  const [closingTime, setClosingTime] = useState("18:00");
  const [responsibleId, setResponsibleId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [omborTuri, setOmborTuri] = useState<OmborTuri>("STORE");
  const { t: tIc } = useTranslation("ishlab_chiqarish");
  const ishlabChiqarish = useIshlabChiqarishStore((holat) => holat.enabled);
  const [gpsYuklanmoqda, setGpsYuklanmoqda] = useState(false);
  const [formaXatosi, setFormaXatosi] = useState<string | null>(null);
  const fx = useMaydonXatolari(OMBOR_XATO_QOIDALARI);
  const [gpsXatoTafsiloti, setGpsXatoTafsiloti] = useState("");
  const sahifadagiOmborlar = useMemo(() => omborlar.slice((tablePage - 1) * tablePageSize, tablePage * tablePageSize), [omborlar, tablePage, tablePageSize]);
  useEffect(() => setTablePage(1), [omborlar, tablePageSize]);
  const korinishMenuRef = useRef<HTMLDivElement | null>(null);
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);

  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  const masulTanlovlari = useMemo(() => {
    const tanlovlar = [...omborMasullari];
    const joriyMasul = tahrirOmbor?.responsible;
    if (joriyMasul && !tanlovlar.some((xodim) => xodim.id === joriyMasul.id)) {
      tanlovlar.push(joriyMasul);
    }
    return tanlovlar;
  }, [omborMasullari, tahrirOmbor?.responsible]);
  const xodimMap = useMemo(
    () =>
      new Map(
        [...xodimlar, ...omborMasullari].map((xodim) => [String(xodim.id), xodim])
      ),
    [omborMasullari, xodimlar]
  );
  const tanlanganMasul = masulTanlovlari.find((xodim) => xodim.id === responsibleId);
  function omborYaratuvchisi(ombor: Ombor) {
    return ombor.createdBy ??
      (ombor.createdById ? xodimMap.get(String(ombor.createdById)) : undefined) ??
      null;
  }
  const yaratilganSana =
    toshkentKuni(tahrirOmbor?.createdAt) || bugungiToshkentKuni();

  useEffect(() => {
    if (organizationTab === "omborlar") {
      void omborMalumotlariniYuklash();
      return;
    }
    void malumotlarniYuklashAgarKerak();
  }, [malumotlarniYuklashAgarKerak, omborMalumotlariniYuklash, organizationTab]);

  useEffect(() => {
    if (!korinishMenuOchiq) return;

    function tashqarigaBosish(event: MouseEvent) {
      if (!korinishMenuRef.current?.contains(event.target as Node)) {
        setKorinishMenuOchiq(false);
      }
    }

    document.addEventListener("pointerdown", tashqarigaBosish);
    return () => document.removeEventListener("pointerdown", tashqarigaBosish);
  }, [korinishMenuOchiq]);

  function sananiFormatlash(sana?: string) {
    if (!sana) return "—";
    const qiymat = new Date(sana);
    if (Number.isNaN(qiymat.getTime())) return "—";
    return new Intl.DateTimeFormat("uz-UZ", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(qiymat);
  }

  async function modalniOchish(ombor?: Ombor) {
    xatolikniTozalash();
    if (!ombor) omborTafsiloti.yopish();
    const toliqOmbor = ombor ? await omborTafsiloti.ochish(() => omborOlish(ombor.id)) : null;
    if (ombor && !toliqOmbor) return;
    setTahrirOmbor(toliqOmbor);
    setName(toliqOmbor?.name ?? "");
    setBranchId(toliqOmbor?.branchId ?? "");
    setOmborTuri(toliqOmbor?.kind ?? "STORE");
    setGps(
      toliqOmbor?.latitude != null && toliqOmbor?.longitude != null
        ? `${toliqOmbor.latitude}, ${toliqOmbor.longitude}`
        : ""
    );
    setAddress(toliqOmbor?.address ?? "");
    setOpeningTime(toliqOmbor?.openingTime ?? "09:00");
    setClosingTime(toliqOmbor?.closingTime ?? "18:00");
    // Yangi ombor yaratilayotganda (tahrirlash emas) mas'ul shaxs har doim
    // tizimga real kirgan foydalanuvchi bo'lishi kerak — agar u omborga
    // mas'ul bo'la oladigan xodimlar ro'yxatida mavjud bo'lsa.
    const joriyFoydalanuvchiMasulBolaOladimi =
      !ombor && joriyProfil?.id && omborMasullari.some((xodim) => xodim.id === joriyProfil.id);
    setResponsibleId(
      toliqOmbor?.responsibleId ??
        toliqOmbor?.responsible?.id ??
        (joriyFoydalanuvchiMasulBolaOladimi ? joriyProfil!.id : "")
    );
    setIsActive(toliqOmbor?.isActive ?? true);
    setGpsYuklanmoqda(false);
    setFormaXatosi(null);
    fx.ornat({});
    setGpsXatoTafsiloti("");
    setModalOchiq(true);
  }

  async function saqlash(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      fx.ornat({ name: t("omborModali.errors.nameRequired") });
      return;
    }

    const koordinatalar = gps
      .split(",")
      .map((qiymat) => Number(qiymat.trim()));
    if (
      gps.trim() &&
      (koordinatalar.length !== 2 ||
        koordinatalar.some((qiymat) => !Number.isFinite(qiymat)) ||
        koordinatalar[0] < -90 ||
        koordinatalar[0] > 90 ||
        koordinatalar[1] < -180 ||
        koordinatalar[1] > 180)
    ) {
      // GPS formati xatosi GPS maydonining o'zida ko'rsatiladi.
      setFormaXatosi(null);
      fx.ornat({ latitude: t("omborModali.errors.gpsFormat") });
      return;
    }

    setFormaXatosi(null);
    fx.ornat({});
    const data: OmborSaqlashMalumoti = {
      name: name.trim(),
      ...(branchId ? { branchId } : {}),
      address: address.trim() || null,
      latitude: gps.trim() ? koordinatalar[0] : null,
      longitude: gps.trim() ? koordinatalar[1] : null,
      openingTime: openingTime || null,
      closingTime: closingTime || null,
      responsibleId: responsibleId || null,
      isActive,
      ...(ishlabChiqarish ? { kind: omborTuri } : {}),
    };
    const muvaffaqiyatli = await fx.kuzat(() => (tahrirOmbor
      ? omborYangilash(tahrirOmbor.id, data)
      : omborYaratish(data)));

    if (muvaffaqiyatli) setModalOchiq(false);
  }

  function gpsniAniqlash() {
    setFormaXatosi(null);
    if (!navigator.geolocation) {
      setFormaXatosi("omborModali.errors.geoUnsupported");
      return;
    }

    setGpsYuklanmoqda(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const latitude = Number(coords.latitude.toFixed(6));
        const longitude = Number(coords.longitude.toFixed(6));
        fx.tozala("latitude", "longitude");
        setGps(`${latitude}, ${longitude}`);

        try {
          const natija = await manzilniKoordinatadanAniqlash(latitude, longitude);
          if (natija.address?.trim()) setAddress(natija.address.trim());
        } catch (error) {
          setGpsXatoTafsiloti(getApiErrorMessage(error));
          setFormaXatosi("omborModali.errors.gpsAddressFailed");
        } finally {
          setGpsYuklanmoqda(false);
        }
      },
      () => {
        setFormaXatosi("omborModali.errors.geoFailed");
        setGpsYuklanmoqda(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    );
  }

  async function ochirish(id: string) {
    if (!(await tasdiqSorash(t("omborlarSahifasi.confirmDelete"), { ochirish: true })).rozi) return;
    await omborOchirish(id);
  }

  if (organizationTab === "kompaniyalar") {
    return (
      <div className="space-y-5">
        <OrganizationTablari faolTab={organizationTab} onTab={setOrganizationTab} />
        {xatolik && (
          <div className="flex justify-between rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
            <span>{xatolik}</span>
            <button onClick={xatolikniTozalash}>{t("omborlarSahifasi.close")}</button>
          </div>
        )}
        <Kompaniyalar />
      </div>
    );
  }

  if (organizationTab === "filiallar") {
    return (
      <div className="space-y-5">
        <OrganizationTablari faolTab={organizationTab} onTab={setOrganizationTab} />
        {xatolik && (
          <div className="flex justify-between rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
            <span>{xatolik}</span>
            <button onClick={xatolikniTozalash}>{t("omborlarSahifasi.close")}</button>
          </div>
        )}
        <FiliallarBoshqaruvi />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <OrganizationTablari faolTab={organizationTab} onTab={setOrganizationTab} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-500">
            {t("omborlarSahifasi.eyebrow")}
          </p>
          <h1 className="mt-1 text-3xl font-black text-gray-950">{t("omborlarSahifasi.title")}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {t("omborlarSahifasi.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div ref={korinishMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setKorinishMenuOchiq((ochiq) => !ochiq)}
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-gray-600 shadow-sm ring-1 ring-orange-100 transition hover:text-orange-600"
              aria-expanded={korinishMenuOchiq}
              aria-haspopup="menu"
            >
              {korinish === "jadval" ? (
                <Table2 size={17} className="text-orange-500" />
              ) : (
                <LayoutGrid size={17} className="text-orange-500" />
              )}
              {t("omborlarSahifasi.viewToggle")}
              {korinishMenuOchiq ? (
                <ChevronUp size={16} className="text-orange-500" />
              ) : (
                <ChevronDown size={16} className="text-orange-500" />
              )}
            </button>

            {korinishMenuOchiq && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-3 w-64 rounded-[22px] border border-orange-100 bg-white p-2.5 shadow-[0_18px_45px_rgba(15,23,42,.18)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setKorinish("jadval");
                    setKorinishMenuOchiq(false);
                  }}
                  className={`flex h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm font-black transition ${
                    korinish === "jadval"
                      ? "bg-orange-500 text-white"
                      : "text-slate-600 hover:bg-orange-50 hover:text-orange-600"
                  }`}
                >
                  <Table2 size={18} />
                  {t("omborlarSahifasi.viewTable")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setKorinish("kartochka");
                    setKorinishMenuOchiq(false);
                  }}
                  className={`mt-1 flex h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm font-black transition ${
                    korinish === "kartochka"
                      ? "bg-orange-500 text-white"
                      : "text-slate-600 hover:bg-orange-50 hover:text-orange-600"
                  }`}
                >
                  <LayoutGrid size={18} />
                  {t("omborlarSahifasi.viewCards")}
                </button>
              </div>
            )}
          </div>
          <button
            onClick={() => void omborMalumotlariniYuklash()}
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-gray-600 ring-1 ring-orange-100"
          >
            <RefreshCw size={16} className={yuklanmoqda ? "animate-spin" : ""} />
            {t("omborlarSahifasi.refresh")}
          </button>
          <button
            onClick={() => void modalniOchish()}
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-black text-white"
          >
            <Plus size={17} />
            {t("omborlarSahifasi.addWarehouse")}
          </button>
        </div>
      </header>

      {xatolik && (
        <div className="flex justify-between rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
          <span>{xatolik}</span>
          <button onClick={xatolikniTozalash}>{t("omborlarSahifasi.close")}</button>
        </div>
      )}

      {yuklanmoqda ? (
        <LoadingState matn={t("omborlarSahifasi.loading")} ikonka={<Warehouse size={24} />} />
      ) : korinish === "jadval" ? (
        <>
        <OmborJadval>
            <SmartTable tableId="Ombor/index/table-1" replaceColumnControls><table className="w-full text-left">
              <thead className="bg-slate-50 text-xs font-black uppercase text-slate-500">
                <tr>
                  <th data-column-id="h1" className="px-4! py-4">{t("omborlarSahifasi.table.headers.name")}</th>
                  <th data-column-id="h2" className="px-4! py-4">{t("omborlarSahifasi.table.headers.location")}</th>
                  <th data-column-id="h3" className="px-4! py-4">{t("omborlarSahifasi.table.headers.workingHours")}</th>
                  <th data-column-id="h4" className="px-4! py-4">{t("omborlarSahifasi.table.headers.createdBy")}</th>
                  <th data-column-id="h5" className="px-4! py-4">{t("omborlarSahifasi.table.headers.createdAt")}</th>
                  <th data-column-id="h6" className="px-4! py-4">{t("omborlarSahifasi.table.headers.responsible")}</th>
                  <th data-column-id="h7" className="px-4! py-4">{t("omborlarSahifasi.table.headers.responsiblePhone")}</th>
                  <th data-column-id="h8" className="px-4! py-4">{t("omborlarSahifasi.table.headers.status")}</th>
                  <th data-column-id="h9" className="w-16 px-4! py-4 text-right">
                    <span className="sr-only">{t("omborlarSahifasi.table.headers.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
          {sahifadagiOmborlar.map((ombor) => {
            const yaratuvchi = omborYaratuvchisi(ombor);
            const yaratuvchiNomi = yaratuvchi
              ? yaratuvchi.fullName || yaratuvchi.name || yaratuvchi.username || t("omborlarSahifasi.table.defaultUserName")
              : "";
            const masulNomi =
              ombor.responsible?.fullName ??
              ombor.responsible?.username ??
              ombor.responsible?.name ??
              (ombor.responsibleId ? xodimMap.get(ombor.responsibleId)?.fullName : undefined) ??
              (ombor.responsibleId ? xodimMap.get(ombor.responsibleId)?.username : undefined);
            const masulTelefoni =
              ombor.responsible?.phone ?? (ombor.responsibleId ? xodimMap.get(ombor.responsibleId)?.phone : undefined);
            const faol = ombor.isActive !== false;

            return (
              <tr
                key={ombor.id}
                onClick={() => void modalniOchish(ombor)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    void modalniOchish(ombor);
                  }
                }}
                tabIndex={0}
                className="cursor-pointer transition hover:bg-orange-50/50 focus:bg-orange-50/50 focus:outline-none"
                aria-label={t("omborlarSahifasi.table.openAria", { name: ombor.name })}
              >
                <td className="px-4! py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-500 ring-1 ring-orange-100">
                      <Warehouse size={19} />
                    </span>
                    <span className="whitespace-nowrap font-black text-gray-950">{ombor.name}</span>
                  </div>
                </td>
                <td className="px-4! py-4 text-sm font-semibold">
                  <p
                    title={ombor.address || undefined}
                    className={`line-clamp-2 min-w-52 max-w-72 leading-5 ${ombor.address ? "text-gray-600" : "text-slate-400"}`}
                  >
                    {ombor.address || t("omborlarSahifasi.table.noAddress")}
                  </p>
                  {ombor.latitude != null && ombor.longitude != null && (
                    <span className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-400 ring-1 ring-slate-100">
                      <MapPin size={12} className="shrink-0" />
                      {ombor.latitude}, {ombor.longitude}
                    </span>
                  )}
                </td>
                <td className="px-4! py-4">
                  {ombor.openingTime && ombor.closingTime ? (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm font-bold text-slate-700 ring-1 ring-slate-100">
                      <Clock3 size={14} className="shrink-0 text-slate-400" />
                      {ombor.openingTime} – {ombor.closingTime}
                    </span>
                  ) : (
                    <span className="whitespace-nowrap text-sm font-semibold text-slate-400">{t("omborlarSahifasi.table.noWorkingHours")}</span>
                  )}
                </td>
                <td className="px-4! py-4 text-sm text-gray-600">
                  {yaratuvchi ? (
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[11px] font-black text-orange-500 ring-1 ring-orange-100">
                        {ismBoshHarflari(yaratuvchiNomi) || <UserRound size={16} />}
                      </span>
                      <div className="min-w-0">
                        <p className="whitespace-nowrap font-black text-slate-800">{yaratuvchiNomi}</p>
                        {yaratuvchi.username && yaratuvchi.username !== yaratuvchiNomi && (
                          <p className="mt-0.5 whitespace-nowrap text-xs font-semibold text-slate-400">@{yaratuvchi.username}</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <span className="whitespace-nowrap font-semibold text-slate-400">{t("omborlarSahifasi.table.noCreator")}</span>
                  )}
                </td>
                <td className="px-4! py-4 text-sm font-semibold text-gray-500">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <CalendarDays size={14} className="shrink-0 text-slate-300" />
                    {sananiFormatlash(ombor.createdAt)}
                  </span>
                </td>
                <td className="px-4! py-4 text-sm font-semibold text-gray-600">
                  {masulNomi ? (
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-50 text-[11px] font-black text-sky-600 ring-1 ring-sky-100">
                        {ismBoshHarflari(masulNomi) || <UserRound size={16} />}
                      </span>
                      <span className="whitespace-nowrap font-bold text-slate-800">{masulNomi}</span>
                    </div>
                  ) : (
                    <span className="whitespace-nowrap text-slate-400">{t("omborlarSahifasi.table.noResponsible")}</span>
                  )}
                </td>
                <td className="px-4! py-4 text-sm font-bold">
                  {masulTelefoni ? (
                    <a
                      href={`tel:${masulTelefoni.replace(/[^\d+]/g, "")}`}
                      onClick={(event) => event.stopPropagation()}
                      onKeyDown={(event) => event.stopPropagation()}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums text-slate-700 transition hover:text-[#2563EB]"
                    >
                      <Phone size={14} className="shrink-0 text-slate-300" />
                      {masulTelefoni}
                    </a>
                  ) : (
                    <span className="whitespace-nowrap font-semibold text-slate-400">{t("omborlarSahifasi.table.noPhone")}</span>
                  )}
                </td>
                <td className="px-4! py-4">
                  <span
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-black ring-1 ${
                      faol ? "bg-emerald-50 text-emerald-600 ring-emerald-100" : "bg-gray-100 text-gray-500 ring-gray-200"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${faol ? "bg-emerald-500" : "bg-gray-400"}`} />
                    {faol ? t("omborlarSahifasi.table.statusActive") : t("omborlarSahifasi.table.statusInactive")}
                  </span>
                </td>
                <td className="px-4! py-4">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void ochirish(ombor.id);
                      }}
                      onKeyDown={(event) => event.stopPropagation()}
                      disabled={amalBajarilmoqda}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500 transition hover:bg-red-100 disabled:opacity-50"
                      aria-label={t("omborlarSahifasi.table.deleteAria", { name: ombor.name })}
                      title={t("omborlarSahifasi.table.deleteTitle")}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
          {omborlar.length === 0 && (
            <tr>
              <td colSpan={9} className="px-6 py-14 text-center">
                <Warehouse className="mx-auto text-orange-200" size={42} />
                <p className="mt-3 font-bold text-gray-500">{t("omborlarSahifasi.emptyState.title")}</p>
                <p className="mt-1 text-sm text-gray-400">
                  {t("omborlarSahifasi.emptyState.hint")}
                </p>
              </td>
            </tr>
          )}
              </tbody>
            </table></SmartTable>
        </OmborJadval>
        <TablePagination page={tablePage} pageSize={tablePageSize} totalItems={omborlar.length} onPageChange={setTablePage} onPageSizeChange={setTablePageSize} />
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {omborlar.map((ombor) => {
            const masul =
              ombor.responsible ?? xodimlar.find((xodim) => xodim.id === ombor.responsibleId);
            const masulNomi = masul?.fullName ?? masul?.username ?? masul?.name;
            const filialNomi =
              ombor.branch?.name ??
              filiallar.find((filial) => filial.id === ombor.branchId)?.name;
            const faol = ombor.isActive !== false;

            return (
              <article
                key={ombor.id}
                className="group flex flex-col overflow-hidden rounded-[24px] border border-orange-100 bg-white shadow-[0_10px_30px_rgba(37,99,235,.06)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(37,99,235,.12)]"
              >
                <div className="flex-1 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-50 to-white text-orange-500 ring-1 ring-orange-100 transition duration-300 group-hover:-rotate-6 group-hover:scale-105">
                      <Warehouse size={22} />
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black ring-1 ${
                        faol ? "bg-emerald-50 text-emerald-600 ring-emerald-100" : "bg-gray-100 text-gray-500 ring-gray-200"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${faol ? "bg-emerald-500" : "bg-gray-400"}`} />
                      {faol ? t("omborlarSahifasi.table.statusActive") : t("omborlarSahifasi.table.statusInactive")}
                    </span>
                  </div>

                  <h2 className="mt-4 truncate text-xl font-black text-slate-950">{ombor.name}</h2>
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-slate-500" title={ombor.address || undefined}>
                    <MapPin size={15} className="mt-0.5 shrink-0 text-slate-300" />
                    <span className={`line-clamp-2 ${ombor.address ? "" : "text-slate-400"}`}>
                      {ombor.address || t("omborlarSahifasi.table.noAddress")}
                    </span>
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-100">
                      <Clock3 size={13} className="shrink-0 text-slate-400" />
                      {ombor.openingTime || "—"} — {ombor.closingTime || "—"}
                    </span>
                    {(ombor.latitude != null || ombor.longitude != null) && (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-500 ring-1 ring-slate-100">
                        <MapPin size={13} className="shrink-0 text-slate-400" />
                        {ombor.latitude ?? "—"}, {ombor.longitude ?? "—"}
                      </span>
                    )}
                    {filialNomi && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-600 ring-1 ring-orange-100">
                        {t("omborlarSahifasi.cards.branchLabel", { name: filialNomi })}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/60">
                    <div className="flex items-center gap-2.5 px-3.5 py-3">
                      {masulNomi ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-[11px] font-black text-sky-600 ring-1 ring-sky-100">
                          {ismBoshHarflari(masulNomi) || <UserRound size={15} />}
                        </span>
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-slate-300 ring-1 ring-slate-100">
                          <UserRound size={15} />
                        </span>
                      )}
                      <span className={`truncate text-sm ${masulNomi ? "font-bold text-slate-800" : "font-semibold text-slate-400"}`}>
                        {masulNomi ?? t("omborlarSahifasi.cards.noResponsible")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 px-3.5 py-3 text-sm font-semibold text-slate-500">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-slate-300 ring-1 ring-slate-100">
                        <CalendarDays size={15} />
                      </span>
                      {sananiFormatlash(ombor.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 border-t border-orange-100 bg-orange-50/40 p-4">
                  <button
                    type="button"
                    onClick={() => void modalniOchish(ombor)}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-sm font-black text-orange-600 ring-1 ring-orange-100 transition hover:bg-orange-100"
                  >
                    <Edit3 size={16} />
                    {t("omborlarSahifasi.cards.edit")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void ochirish(ombor.id)}
                    disabled={amalBajarilmoqda}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500 transition hover:bg-red-100 disabled:opacity-50"
                    aria-label={t("omborlarSahifasi.cards.deleteAria", { name: ombor.name })}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            );
          })}

          {omborlar.length === 0 && (
            <div className="col-span-full rounded-[24px] border border-dashed border-orange-200 bg-white px-6 py-14 text-center">
              <Warehouse className="mx-auto text-orange-200" size={42} />
              <p className="mt-3 font-bold text-gray-500">{t("omborlarSahifasi.emptyState.title")}</p>
              <p className="mt-1 text-sm text-gray-400">
                {t("omborlarSahifasi.emptyState.hint")}
              </p>
            </div>
          )}
        </div>
      )}

      {omborTafsiloti.yuklanmoqda && <ModalYuklanmoqda onClose={omborTafsiloti.yopish} />}
      {modalOchiq && (
        <AppModal>
          <form
            onSubmit={saqlash}
            className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[34px] border border-orange-100 bg-[#F8FAFC] shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-orange-100 px-7 py-6 sm:px-9">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-500">
                  <Warehouse size={25} />
                </span>
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-gray-950">
                    {tahrirOmbor ? t("omborModali.editTitle") : t("omborModali.createTitle")}
                  </h2>
                  <p className="mt-1 text-xs font-black uppercase tracking-[0.14em] text-orange-500">
                    {tahrirOmbor ? t("omborModali.editBadge") : t("omborModali.createBadge")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOchiq(false)}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-orange-200 hover:text-orange-600"
                aria-label={t("omborModali.closeAria")}
              >
                <X size={22} />
              </button>
            </header>

            <div className="scrollbar-hidden flex-1 overflow-y-auto px-6 py-6 sm:px-9">
              {(fx.tepadagi || (!fx.bor && xatolik)) && (
                <div className="mb-4 flex items-center justify-between rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
                  <span>{fx.tepadagi || xatolik}</span>
                  <button type="button" onClick={() => { fx.ornat({}); xatolikniTozalash(); }} className="text-xs uppercase">
                    {t("omborModali.close")}
                  </button>
                </div>
              )}
              {formaXatosi && (
                <div className="mb-4 flex items-center justify-between rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
                  <span>{t(formaXatosi, { error: gpsXatoTafsiloti })}</span>
                  <button type="button" onClick={() => setFormaXatosi(null)} className="text-xs uppercase">
                    {t("omborModali.close")}
                  </button>
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                <section className="rounded-[26px] border border-orange-100 bg-white p-5 sm:p-6">
                  <h3 className="border-b border-orange-100 pb-4 text-sm font-black uppercase tracking-wide text-slate-600">
                    {t("omborModali.sectionAbout")}
                  </h3>

                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <XatoliMaydon xato={fx.xato("name")} className="sm:col-span-2">
                    <label className="grid gap-2 sm:col-span-2">
                      <span className="text-sm font-bold text-slate-500">{t("omborModali.nameLabel")}</span>
                      <input
                        value={name}
                        onChange={(event) => {
                          fx.tozala("name");
                          setName(event.target.value);
                        }}
                        required
                        autoFocus
                        className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        placeholder={t("omborModali.namePlaceholder")}
                      />
                    </label>
                    </XatoliMaydon>

                    <XatoliMaydon xato={fx.xato("latitude") ?? fx.xato("longitude")} className="sm:col-span-2">
                    <div className="grid gap-2 sm:col-span-2">
                      <span className="flex items-center gap-2 text-sm font-bold text-slate-500">
                        <MapPin size={16} className="text-orange-500" />
                        {t("omborModali.gpsLabel")}
                      </span>
                      <div className="flex gap-2">
                        <input
                          value={gps}
                          onChange={(event) => {
                            fx.tozala("latitude", "longitude");
                            setGps(event.target.value);
                          }}
                          className="h-14 min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                          placeholder={t("omborModali.gpsPlaceholder")}
                        />
                        <button
                          type="button"
                          onClick={gpsniAniqlash}
                          disabled={gpsYuklanmoqda}
                          className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 text-sm font-black uppercase text-orange-600 transition hover:bg-orange-100 disabled:opacity-50"
                        >
                          {gpsYuklanmoqda ? (
                            <LoaderCircle size={17} className="animate-spin" />
                          ) : (
                            <MapPin size={17} />
                          )}
                          {t("omborModali.detect")}
                        </button>
                      </div>
                    </div>
                    </XatoliMaydon>

                    <XatoliMaydon xato={fx.xato("address")} className="sm:col-span-2">
                    <label className="grid gap-2 sm:col-span-2">
                      <span className="text-sm font-bold text-slate-500">{t("omborModali.addressLabel")}</span>
                      <input
                        value={address}
                        onChange={(event) => {
                          fx.tozala("address");
                          setAddress(event.target.value);
                        }}
                        className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        placeholder={t("omborModali.addressPlaceholder")}
                      />
                    </label>
                    </XatoliMaydon>

                    <XatoliMaydon xato={fx.xato("openingTime") ?? fx.xato("closingTime")}>
                    <div className="grid gap-2">
                      <span className="flex items-center gap-2 text-sm font-bold text-slate-500">
                        <Clock3 size={16} className="text-orange-500" />
                        {t("omborModali.workingHoursLabel")}
                      </span>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <input
                          type="time"
                          value={openingTime}
                          onChange={(event) => {
                            fx.tozala("openingTime", "closingTime");
                            setOpeningTime(event.target.value);
                          }}
                          className="h-14 min-w-0 rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-800 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        />
                        <span className="text-slate-400">—</span>
                        <input
                          type="time"
                          value={closingTime}
                          onChange={(event) => {
                            fx.tozala("openingTime", "closingTime");
                            setClosingTime(event.target.value);
                          }}
                          className="h-14 min-w-0 rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-800 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        />
                      </div>
                    </div>
                    </XatoliMaydon>

                    <label className="grid gap-2">
                      <span className="flex items-center gap-2 text-sm font-bold text-slate-500">
                        <CalendarDays size={16} className="text-orange-500" />
                        {t("omborModali.createdAtLabel")}
                      </span>
                      <input
                        type="date"
                        value={yaratilganSana}
                        readOnly
                        className="h-14 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base font-semibold text-slate-700 outline-none"
                      />
                    </label>
                  </div>
                </section>

                <div className="space-y-6">
                  <section className="rounded-[26px] border border-orange-100 bg-orange-50/40 p-5 sm:p-6">
                    <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-600">
                      <UserRound size={17} className="text-orange-500" />
                      {t("omborModali.sectionResponsible")}
                    </div>
                    <div className="mt-4 space-y-4">
                      {ishlabChiqarish && (
                        <XatoliMaydon xato={fx.xato("kind")}>
                        <label className="grid gap-2">
                          <span className="text-sm font-bold text-slate-500">{tIc("warehouse.kind")}</span>
                          <AppSelect value={omborTuri} onChange={(event) => { fx.tozala("kind"); setOmborTuri(event.target.value as OmborTuri); }} className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700 outline-none">
                            <option value="STORE">{tIc("warehouse.kinds.STORE")}</option>
                            <option value="WIP">{tIc("warehouse.kinds.WIP")}</option>
                          </AppSelect>
                        </label>
                        </XatoliMaydon>
                      )}
                      <XatoliMaydon xato={fx.xato("responsibleId")}>
                      <label className="grid gap-2">
                        <span className="text-sm font-bold text-slate-500">{t("omborModali.responsibleNameLabel")}</span>
                        <AppSelect
                          value={responsibleId}
                          onChange={(event) => {
                            fx.tozala("responsibleId");
                            setResponsibleId(event.target.value);
                          }}
                          className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        >
                          <option value="">{t("omborModali.responsiblePlaceholder")}</option>
                          {masulTanlovlari.map((xodim) => (
                            <option key={xodim.id} value={xodim.id}>
                              {xodim.fullName ?? xodim.username ?? xodim.name ?? xodim.id}
                            </option>
                          ))}
                        </AppSelect>
                      </label>
                      </XatoliMaydon>
                      <label className="grid gap-2">
                        <span className="flex items-center gap-2 text-sm font-bold text-slate-500">
                          <Phone size={16} className="text-orange-500" />
                          {t("omborModali.phoneLabel")}
                        </span>
                        <input
                          value={tanlanganMasul?.phone ?? ""}
                          readOnly
                          className="h-14 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base font-semibold text-slate-700 outline-none placeholder:text-slate-400"
                          placeholder={t("omborModali.phonePlaceholder")}
                        />
                      </label>
                    </div>
                  </section>

                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-orange-100 bg-white px-4 py-4 text-sm font-bold text-slate-700 shadow-sm">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(event) => setIsActive(event.target.checked)}
                      className="h-5 w-5 accent-orange-500"
                    />
                    {t("omborModali.activeLabel")}
                  </label>
                </div>
              </div>
            </div>

            <footer className="flex shrink-0 justify-end gap-3 border-t border-orange-100 bg-[#F8FAFC]/95 px-7 py-5 relative isolate shisha-xira sm:px-9">
              <button
                type="button"
                onClick={() => setModalOchiq(false)}
                className="h-12 rounded-2xl bg-slate-100 px-6 text-sm font-black text-slate-600 transition hover:bg-slate-200"
              >
                {t("omborModali.cancel")}
              </button>
              <button
                disabled={amalBajarilmoqda || !name.trim()}
                className="inline-flex h-12 min-w-32 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-7 text-sm font-black text-white shadow-[0_12px_28px_rgba(37,99,235,.24)] transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {amalBajarilmoqda && <LoaderCircle size={16} className="animate-spin" />}
                {t("omborModali.save")}
              </button>
            </footer>
          </form>
        </AppModal>
      )}
    </div>
  );
}
