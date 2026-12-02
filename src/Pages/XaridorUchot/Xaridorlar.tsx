import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, FileSpreadsheet, Info, Phone, Plus, RefreshCw, Search, Send, Trash2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useMijozHisoblari } from "@/hooks/useMijozHisoblari";
import { mijozQarzdormi } from "@/lib/mijozHisobQoldigi";
import HisobKitobHujjatlariModal from "../HisobotUchot/HisobKitobHujjatlariModal";
import MijozHisobSummalari from "./MijozHisobSummalari";
import BoshlangichQarzImportModal from "./BoshlangichQarzImportModal";
import ExcelEksportTugmasi from "./ExcelEksportTugmasi";
import { useTranslation } from "react-i18next";
import KengaytiriladiganJadval, { type Ustun } from "../HisobotUchot/KengaytiriladiganJadval";
import { integratsiyalarApi } from "@/api/integrationsApi";
import {
  MIJOZ_TELEGRAM_FILTRLARI,
  botSozlanganmi,
  mijozTelegramFiltridanOtadimi,
  mijozTelegramSonlari,
  telegramUstuniKorinadimi,
  type MijozTelegramFiltri,
  type MijozTelegramHolati,
} from "@/lib/telegramXabarnoma";
import IjtimoiyIkonlar from "./IjtimoiyIkonlar";
import KartaSozlama, { type Maydon } from "./KartaSozlama";
import KorinishTanlov, { type Korinish } from "./KorinishTanlov";
import XaridorModal from "./XaridorModal";
import TelegramHavolaOynasi from "./TelegramHavolaOynasi";
import TelegramHolatBelgisi from "./TelegramHolatBelgisi";
import XaridorTafsilotlariModal from "./XaridorTafsilotlariModal";
import type { Xaridor, XaridorKompaniyasi } from "./types";
import { asosiyTelefon, kompaniyaNomi, sanaFormat, xaridorNomi } from "./yordamchilar";
import OutletPendingBadge from "@/Components/common/OutletPendingBadge";
import { useYagonaValyuta } from "@/lib/valyuta";
import { mijozlarApi } from "@/api/partnersApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { foydalanuvchiAdminmi } from "@/lib/roles";
import { useKopOchirish } from "@/hooks/useKopOchirish";
import { KopTanlovPaneli, TanlashKatagi } from "@/Components/common/KopTanlov";

type Props = {
  xaridorlar: Xaridor[];
  kompaniyalar: XaridorKompaniyasi[];
  savdolar: import("./types").XaridorSavdosi[];
  onSaqlash: (xaridor: Xaridor) => Promise<Xaridor | null>;
  onOchirish: (id: string) => Promise<boolean>;
  /** Ro'yxatni serverdan qayta yuklash (belgilanganlar o'chirilgach). */
  onYangilash?: () => Promise<void>;
};

export default function Xaridorlar({ xaridorlar, kompaniyalar, savdolar, onSaqlash, onOchirish, onYangilash }: Props) {
  const { t } = useTranslation("xaridor_uchot");
  const { t: tc } = useTranslation("common");
  // Belgilanganlarni birdaniga o'chirish faqat ADMIN va DIREKTOR uchun (backend boshqalarga 403).
  const kopOchirishMumkin = foydalanuvchiAdminmi(useAuthProfileStore((holat) => holat.profil));
  // Bir valyutali rejimda qarz bo'yicha saralashda faqat asosiy valyuta varianti.
  const yagonaValyuta = useYagonaValyuta();
  const [qidiruv, setQidiruv] = useState("");
  const { hisoblar, holat: hisobHolati, yangilash: hisobniYangilash } = useMijozHisoblari();
  const [faqatQarzdorlar, setFaqatQarzdorlar] = useState(false);
  const [qarzTartibi, setQarzTartibi] = useState<"NONE" | "UZS" | "USD">("NONE");
  const [hisobXaridor, setHisobXaridor] = useState<{ xaridor: Xaridor; currency: "UZS" | "USD" } | null>(null);
  const [korinish, setKorinish] = useState<Korinish>("karta");
  const [modalOchiq, setModalOchiq] = useState(false);
  const xaridorSaqlanmoqda = useRef(false);
  const [importOchiq, setImportOchiq] = useState(false);
  const [tahrirXaridor, setTahrirXaridor] = useState<Xaridor | null>(null);
  const [tafsilotXaridor, setTafsilotXaridor] = useState<Xaridor | null>(null);
  const [yashirinMaydon, setYashirinMaydon] = useState<Set<string>>(() => new Set());
  const [telegramFiltri, setTelegramFiltri] = useState<MijozTelegramFiltri>("hammasi");
  // Mijoz kartasida botga ulanganda yoki uzilganda ro'yxatdagi holat darhol yangilanadi (ro'yxat qayta yuklanmaguncha eskirib qolmasligi uchun).
  const [telegramHolatlari, setTelegramHolatlari] = useState<Record<string, MijozTelegramHolati>>({});
  useEffect(() => {
    const tinglovchi = (voqea: Event) => {
      const tafsilot = (voqea as CustomEvent<{ id?: string; holat?: MijozTelegramHolati }>).detail;
      if (!tafsilot?.id || !tafsilot.holat) return;
      const { id, holat } = tafsilot;
      setTelegramHolatlari((joriy) => ({ ...joriy, [id]: holat }));
    };
    window.addEventListener("mijoz:telegram", tinglovchi);
    return () => window.removeEventListener("mijoz:telegram", tinglovchi);
  }, []);
  const telegramHolati = useCallback((xaridor: Xaridor) => telegramHolatlari[xaridor.id] ?? xaridor.telegramBot, [telegramHolatlari]);
  // "Telegram" ustuni faqat bot sozlangan do'konda ko'rsatiladi (Sozlamalar → Integratsiyalar). Sozlamani o'qib bo'lmasa (masalan, rolga ruxsat yo'q) —
  // ro'yxatda botga ulangan mijoz bo'lsagina. undefined — hali o'qilmoqda (ustun ko'rinmaydi).
  const [botSozlangan, setBotSozlangan] = useState<boolean | null | undefined>(undefined);
  useEffect(() => {
    let faol = true;
    integratsiyalarApi
      .telegramOlish(true)
      .then((sozlama) => {
        if (faol) setBotSozlangan(botSozlanganmi(sozlama));
      })
      .catch(() => {
        if (faol) setBotSozlangan(null);
      });
    return () => {
      faol = false;
    };
  }, []);
  const telegramKorinadi = botSozlangan !== undefined && telegramUstuniKorinadimi(botSozlangan, xaridorlar.some((xaridor) => telegramHolati(xaridor)?.ulangan === true));
  // Ustun yashirin bo'lsa filtr ham ishlamaydi (yashirin filtr ro'yxatni bo'shatib qo'ymasin).
  const faolFiltr: MijozTelegramFiltri = telegramKorinadi ? telegramFiltri : "hammasi";
  // "Havola" tugmasi: mijoz kartasini ochmasdan botga ulash havolasi.
  const [havolaXaridor, setHavolaXaridor] = useState<Xaridor | null>(null);

  const kartaMaydonlari: Maydon[] = [
    { id: "ism", nom: t("xaridorlar.cardFields.ismFamiliya") },
    { id: "tel", nom: t("xaridorlar.cardFields.tel") },
    { id: "ijtimoiy", nom: t("xaridorlar.cardFields.ijtimoiy") },
    ...(telegramKorinadi ? [{ id: "telegram", nom: t("xaridorlar.cardFields.telegram") }] : []),
    { id: "kompaniya", nom: t("xaridorlar.cardFields.kompaniya") },
    { id: "yaratilgan", nom: t("xaridorlar.cardFields.yaratilgan") },
    { id: "yaratgan", nom: t("xaridorlar.cardFields.yaratgan") },
  ];

  function maydonToggle(id: string) {
    setYashirinMaydon((oldingi) => {
      const yangi = new Set(oldingi);
      if (yangi.has(id)) yangi.delete(id);
      else yangi.add(id);
      return yangi;
    });
  }

  const korinadi = (id: string) => !yashirinMaydon.has(id);
  const hisobniOchish = (xaridor: Xaridor, currency: "UZS" | "USD") => setHisobXaridor({ xaridor, currency });
  const asosiyHisobniOchish = (xaridor: Xaridor) => hisobniOchish(xaridor, hisoblar[xaridor.id]?.USD && !hisoblar[xaridor.id]?.UZS ? "USD" : "UZS");

  const ustunlar: Ustun<Xaridor>[] = [
    { id: "ism", nom: t("xaridorlar.columns.ismi"), kenglik: 130, katak: (x) => <span className="inline-flex flex-wrap items-center gap-1 font-black text-slate-900">{x.ism}{x.outletStatus === "PENDING" && <OutletPendingBadge status={x.outletStatus} />}</span> },
    { id: "familiya", nom: t("xaridorlar.columns.familiya"), kenglik: 140, katak: (x) => <span className="text-slate-600">{x.familiya}</span> },
    { id: "tel", nom: t("xaridorlar.columns.tel"), kenglik: 160, katak: (x) => <span className="text-slate-500">{asosiyTelefon(x) || "—"}</span> },
    { id: "hisob", nom: t("hisob.title"), kenglik: 240, katak: (x) => <MijozHisobSummalari hisob={hisoblar[x.id]} holat={hisobHolati} onValyuta={(currency) => hisobniOchish(x, currency)} /> },
    { id: "lavozim", nom: t("xaridorlar.columns.lavozim"), kenglik: 150, katak: (x) => <span className="text-slate-500">{x.lavozim || "—"}</span> },
    { id: "ijtimoiy", nom: t("xaridorlar.columns.ijtimoiy"), kenglik: 130, katak: (x) => <IjtimoiyIkonlar ijtimoiy={x.ijtimoiy} /> },
    ...(telegramKorinadi
      ? [
          {
            id: "telegram",
            nom: t("xaridorlar.columns.telegram"),
            kenglik: 190,
            katak: (x: Xaridor) => <TelegramHolatBelgisi holat={telegramHolati(x)} onHavola={() => setHavolaXaridor(x)} />,
          },
        ]
      : []),
    {
      id: "yaratgan",
      nom: t("xaridorlar.columns.yaratgan"),
      kenglik: 170,
      katak: (x) => <span className="text-slate-500">{x.yaratganMasul}</span>,
    },
    { id: "yaratilgan", nom: t("xaridorlar.columns.yaratilgan"), kenglik: 140, katak: (x) => <span className="text-slate-500">{sanaFormat(x.yaratilganSana)}</span> },
    { id: "ozgartirilgan", nom: t("xaridorlar.columns.ozgartirilgan"), kenglik: 150, katak: (x) => <span className="text-slate-500">{sanaFormat(x.ozgartirilganSana)}</span> },
    { id: "kompaniya", nom: t("xaridorlar.columns.kompaniya"), kenglik: 180, katak: (x) => <span className="text-slate-500">{kompaniyaNomi(kompaniyalar, x.kompaniyaId) || "—"}</span> },
  ];

  const telegramSonlari = useMemo(() => mijozTelegramSonlari(xaridorlar.map(telegramHolati)), [telegramHolati, xaridorlar]);

  const royxat = useMemo(() => {
    const soz = qidiruv.trim().toLowerCase();
    const natija = xaridorlar.filter(
      (xaridor) =>
        (hisobHolati !== "tayyor" || !faqatQarzdorlar || mijozQarzdormi(hisoblar[xaridor.id])) &&
        mijozTelegramFiltridanOtadimi(telegramHolati(xaridor), faolFiltr) &&
        (!soz ||
          [
            xaridorNomi(xaridor),
            xaridor.telefonlar.join(" "),
            xaridor.manzil,
            xaridor.lavozim,
            xaridor.ijtimoiy.telegram,
            xaridor.ijtimoiy.whatsapp,
            xaridor.ijtimoiy.instagram,
            kompaniyaNomi(kompaniyalar, xaridor.kompaniyaId),
          ]
            .join(" ")
            .toLowerCase()
            .includes(soz))
    );
    if (hisobHolati === "tayyor" && qarzTartibi !== "NONE") {
      natija.sort((a, b) => Math.max(hisoblar[b.id]?.[qarzTartibi] ?? 0, 0) - Math.max(hisoblar[a.id]?.[qarzTartibi] ?? 0, 0));
    }
    return natija;
  }, [faolFiltr, kompaniyalar, qidiruv, telegramHolati, xaridorlar, hisobHolati, hisoblar, faqatQarzdorlar, qarzTartibi]);

  const royxatIds = useMemo(() => royxat.map((xaridor) => xaridor.id), [royxat]);
  const kop = useKopOchirish({
    mavjudIds: royxatIds,
    api: mijozlarApi.kopOchirish,
    yangilash: () => onYangilash?.(),
    tasdiqMatni: (soni) => t("bulkDelete.confirm", { count: soni }),
  });

  function modalniOchish(xaridor?: Xaridor) {
    setTahrirXaridor(xaridor ?? null);
    setModalOchiq(true);
  }

  async function ochirish(xaridor: Xaridor) {
    if (!(await tasdiqSorash(t("xaridorlar.deleteConfirm", { name: xaridorNomi(xaridor) }), { ochirish: true })).rozi) return;
    return onOchirish(xaridor.id);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-500">
            {t("shared.eyebrow")}
          </p>
          <h1 className="mt-1 text-3xl font-black text-gray-950">{t("xaridorlar.title")}</h1>
          <p className="mt-1 text-sm text-gray-500">{t("xaridorlar.subtitle")}</p>
        </div>
      </header>

      {/* Chapda: qidiruv + yonida Ko'rinish. O'ngda: qo'shish tugmasi. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex h-11 w-full max-w-xl items-center gap-2 rounded-2xl border border-orange-100 bg-white px-4 shadow-sm">
            <Search size={17} className="text-gray-400" />
            <input
              value={qidiruv}
              onChange={(event) => setQidiruv(event.target.value)}
              className="min-w-0 flex-1 text-sm font-semibold outline-none"
              placeholder={t("xaridorlar.searchPlaceholder")}
            />
          </label>
          <KorinishTanlov qiymat={korinish} onChange={setKorinish} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
        {/* Excel: fayl ekrandagi ro'yxat bilan bir xil — qidiruv, "Faqat qarzdorlar" (ekranda qo'llangan bo'lsa) va Telegram filtri
            serverga ham beriladi; qarz filtri yoki qarz bo'yicha saralash yoqilgan bo'lsa — qarz ustunlari bilan. */}
        <ExcelEksportTugmasi
          faylPrefiksi="mijozlar"
          qidiruvMaslahati
          yuklash={() => mijozlarApi.eksport({
            qidiruv,
            faqatQarzdorlar: faqatQarzdorlar && hisobHolati === "tayyor",
            telegram: faolFiltr,
            qarzUstunlari: faqatQarzdorlar || qarzTartibi !== "NONE",
          })}
        />
        <button type="button" onClick={() => setImportOchiq(true)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-700 hover:bg-blue-50"><FileSpreadsheet size={17} aria-hidden />{t("openingDebt.import.button")}</button>
        <button
          onClick={() => modalniOchish()}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-black text-white"
        >
          <Plus size={17} />
          {t("xaridorlar.addButton")}
        </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={faqatQarzdorlar} disabled={hisobHolati !== "tayyor"} onChange={(event) => setFaqatQarzdorlar(event.target.checked)} />{t("hisob.faqatQarzdorlar")}</label>
        <select aria-label={t("hisob.sortLabel")} value={qarzTartibi} disabled={hisobHolati !== "tayyor"} onChange={(event) => setQarzTartibi(event.target.value as typeof qarzTartibi)} className="h-10 rounded-xl border border-orange-100 bg-white px-3 text-sm font-semibold text-slate-600 disabled:opacity-50"><option value="NONE">{t("hisob.sortDefault")}</option>{yagonaValyuta !== "USD" && <option value="UZS">{t("hisob.sortUzs")}</option>}{yagonaValyuta !== "UZS" && <option value="USD">{t("hisob.sortUsd")}</option>}</select>
        {hisobHolati === "yuklanmoqda" && <span role="status" className="text-sm text-slate-400">{t("hisob.yuklanmoqda")}</span>}
        {hisobHolati === "xato" && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-600"><span>{t("hisob.xato")}</span><button type="button" onClick={hisobniYangilash} className="inline-flex items-center gap-1 font-bold"><RefreshCw size={14} />{t("root.retry")}</button></div>}
      </div>

      {/* Telegram holati bo'yicha filtr: qaysi mijozlar botga ulanmagan yoki xabar olmayotgani ko'rinadi (faqat bot sozlangan do'konda). */}
      {telegramKorinadi && (
      <div role="group" aria-label={t("xaridorlar.telegramFilter.nomi")} className="flex flex-wrap items-center gap-2" data-testid="telegram-filtr">
        <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-gray-400">
          <Send size={13} aria-hidden />
          {t("xaridorlar.telegramFilter.nomi")}
        </span>
        {MIJOZ_TELEGRAM_FILTRLARI.map((filtr) => {
          const faol = faolFiltr === filtr;
          return (
            <button
              key={filtr}
              type="button"
              aria-pressed={faol}
              data-testid={`telegram-filtr-${filtr}`}
              onClick={() => setTelegramFiltri(filtr)}
              className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-bold ring-1 transition ${
                faol ? "bg-orange-500 text-white ring-orange-500" : "bg-white text-gray-600 ring-orange-100 hover:bg-orange-50"
              }`}
            >
              {filtr === "hammasi" ? t("xaridorlar.telegramFilter.hammasi") : t(`telegramBot.kolonka.${filtr}`)}
              <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-black ${faol ? "bg-white/25 text-white" : "bg-orange-50 text-orange-600"}`}>{telegramSonlari[filtr]}</span>
            </button>
          );
        })}
      </div>
      )}

      {kopOchirishMumkin && (
        <KopTanlovPaneli
          soni={kop.tanlangan.size}
          hammasi={korinish === "karta" ? { holat: kop.holat(royxatIds), korinadiganSoni: royxatIds.length, onChange: (belgilansin) => kop.ozgartirish(royxatIds, belgilansin) } : undefined}
          onTozalash={kop.tozalash}
          onOchirish={() => void kop.ochirish()}
          ochirilmoqda={kop.band}
          chegaraXabari={kop.kesildi}
        />
      )}

      {korinish === "jadval" && (
        <KengaytiriladiganJadval tableId="XaridorUchot/Xaridorlar/kengaytiriladiganjadval-1"
          ustunlar={ustunlar}
          qatorlar={royxat}
          kengaytir
          sozlamaBor
          onQatorBosildi={setTafsilotXaridor}
          onQatorOchirish={ochirish}
          tanlash={kopOchirishMumkin ? {
            holat: kop.holat,
            tanlangan: kop.tanlangan,
            onChange: kop.ozgartirish,
            hammasiAria: tc("bulkDelete.selectAllPageAria"),
            qatorAria: (xaridor) => tc("bulkDelete.rowAria", { name: xaridorNomi(xaridor) }),
            disabled: kop.band,
          } : undefined}
        />
      )}

      {korinish === "karta" && (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {royxat.map((xaridor) => (
          <article
            key={xaridor.id}
            onClick={() => asosiyHisobniOchish(xaridor)}
            data-tanlangan={kop.tanlangan.has(xaridor.id) || undefined}
            className={`cursor-pointer rounded-[24px] border bg-white p-5 shadow-sm transition hover:shadow-md ${kop.tanlangan.has(xaridor.id) ? "border-red-200 ring-2 ring-red-100" : "border-orange-100 hover:border-orange-200"}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {kopOchirishMumkin && (
                  <TanlashKatagi
                    holat={kop.tanlangan.has(xaridor.id)}
                    onChange={(belgilansin) => kop.ozgartirish([xaridor.id], belgilansin)}
                    ariaLabel={tc("bulkDelete.rowAria", { name: xaridorNomi(xaridor) })}
                    disabled={kop.band}
                  />
                )}
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-500">
                  <UserRound size={22} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" aria-label={t("hisob.details")} title={t("hisob.details")} onClick={(event) => { event.stopPropagation(); setTafsilotXaridor(xaridor); }} className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100"><Info size={16} /></button>
                <KartaSozlama
                  maydonlar={kartaMaydonlari}
                  yashirin={yashirinMaydon}
                  onToggle={maydonToggle}
                />
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    void ochirish(xaridor);
                  }}
                  title={t("shared.deleteAria")}
                  aria-label={t("shared.deleteAria")}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-500 transition hover:bg-red-100"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {/* 1 Ism Familiya */}
            {korinadi("ism") && (
              <h2 className="mt-5 flex flex-wrap items-center gap-2 text-xl font-black text-gray-950">
                <button type="button" onClick={(event) => { event.stopPropagation(); asosiyHisobniOchish(xaridor); }} className="text-left hover:text-orange-600">{xaridorNomi(xaridor)}</button>
                {xaridor.outletStatus === "PENDING" && <OutletPendingBadge status={xaridor.outletStatus} />}
              </h2>
            )}

            <div className="mt-4"><MijozHisobSummalari hisob={hisoblar[xaridor.id]} holat={hisobHolati} onValyuta={(currency) => hisobniOchish(xaridor, currency)} /></div>
            <Link to={`/kassa?customerId=${encodeURIComponent(xaridor.id)}`} onClick={(event) => event.stopPropagation()} className="mt-3 inline-flex rounded-xl bg-orange-50 px-3 py-2 text-sm font-bold text-orange-600 hover:bg-orange-100">{t("hisob.acceptPayment")}</Link>

            {/* 2 Tel nomer */}
            {korinadi("tel") && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-gray-500">
                <Phone size={14} className="text-orange-400" />
                {asosiyTelefon(xaridor) || "—"}
                {xaridor.telefonlar.length > 1 && (
                  <span className="rounded-lg bg-orange-50 px-1.5 py-0.5 text-xs font-black text-orange-500">
                    +{xaridor.telefonlar.length - 1}
                  </span>
                )}
              </p>
            )}

            {/* 3 Ijtimoiy tarmoq */}
            {korinadi("ijtimoiy") && (
              <div className="mt-3">
                <IjtimoiyIkonlar ijtimoiy={xaridor.ijtimoiy} />
              </div>
            )}

            {/* Telegram bot holati */}
            {telegramKorinadi && korinadi("telegram") && (
              <div className="mt-3">
                <TelegramHolatBelgisi holat={telegramHolati(xaridor)} onHavola={() => setHavolaXaridor(xaridor)} />
              </div>
            )}

            {/* 4 Kompaniya aloqasi (bo'lsa) */}
            {korinadi("kompaniya") && kompaniyaNomi(kompaniyalar, xaridor.kompaniyaId) && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-gray-500">
                <Building2 size={14} className="text-orange-400" />
                {kompaniyaNomi(kompaniyalar, xaridor.kompaniyaId)}
              </p>
            )}

            {/* 5 Yaratilgan sana · 6 Yaratgan mas'ul shaxs */}
            {(korinadi("yaratilgan") || korinadi("yaratgan")) && (
            <div className="mt-5 space-y-1 border-t border-gray-100 pt-4 text-sm">
              {korinadi("yaratilgan") && (
              <p className="flex items-center justify-between gap-2">
                <span className="text-gray-400">{t("shared.createdLabel")}</span>
                <span className="font-semibold text-gray-600">
                  {sanaFormat(xaridor.yaratilganSana)}
                </span>
              </p>
              )}
              {korinadi("yaratgan") && (
              <p className="flex items-center justify-between gap-2">
                <span className="text-gray-400">{t("shared.createdByLabel")}</span>
                <span className="truncate font-semibold text-gray-600">
                  {xaridor.yaratganMasul}
                </span>
              </p>
              )}
            </div>
            )}
          </article>
        ))}

        {royxat.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-orange-200 bg-white p-14 text-center">
            <UserRound className="mx-auto text-orange-200" size={42} />
            <p className="mt-3 font-bold text-gray-500">{t("xaridorlar.empty")}</p>
          </div>
        )}
      </div>
      )}

      {tafsilotXaridor && (
        <XaridorTafsilotlariModal
          xaridor={tafsilotXaridor}
          kompaniyalar={kompaniyalar}
          savdolar={savdolar}
          hisob={hisoblar[tafsilotXaridor.id]}
          hisobHolati={hisobHolati}
          onTahrirlash={() => modalniOchish(tafsilotXaridor)}
          onOchirish={async () => {
            if (await ochirish(tafsilotXaridor)) setTafsilotXaridor(null);
          }}
          onYopish={() => setTafsilotXaridor(null)}
        />
      )}

      {hisobXaridor && <HisobKitobHujjatlariModal counterpartyId={hisobXaridor.xaridor.id} counterpartyType="CUSTOMER" nomi={xaridorNomi(hisobXaridor.xaridor)} currency={hisobXaridor.currency} onClose={() => setHisobXaridor(null)} />}

      {importOchiq && <BoshlangichQarzImportModal onClose={() => setImportOchiq(false)} />}

      {havolaXaridor && <TelegramHavolaOynasi xaridor={havolaXaridor} onYopish={() => setHavolaXaridor(null)} />}

      {modalOchiq && (
        <XaridorModal
          boshlangich={tahrirXaridor}
          masulTanlash
          kompaniyalar={kompaniyalar}
          savdolar={savdolar}
          tolovlar={[]}
          tarix={[]}
          onYopish={() => {
            if (xaridorSaqlanmoqda.current) return;
            setModalOchiq(false);
          }}
          onSaqlash={async (xaridor) => {
            if (xaridorSaqlanmoqda.current) return;
            xaridorSaqlanmoqda.current = true;
            try {
              const saqlangan = await onSaqlash(xaridor);
              if (!saqlangan) return;
              setTafsilotXaridor((joriy) => (joriy?.id === saqlangan.id ? saqlangan : joriy));
              setModalOchiq(false);
            } finally {
              xaridorSaqlanmoqda.current = false;
            }
          }}
        />
      )}

    </div>
  );
}
