import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Columns3, List, ListTodo, LoaderCircle, Plus, RefreshCw, Search } from "lucide-react";
import AppSelect from "@/Components/ui/AppSelect";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import { vazifalarApi } from "@/api/vazifalarApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useVazifaHisoblagichlari, vazifalarOzgardi } from "@/hooks/useVazifaHisoblagichlari";
import { ogohlantirishXabari } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  filtrgaMos,
  kanbanAmali,
  kanbanUstuni,
  KANBAN_USTUNLARI,
  mahalliyKun,
  muddatKunlari,
  oyKunlari,
  RAHBAR_TABLARI,
  tabgaMos,
  tabSorovi,
  USTUVORLIKLAR,
  VAZIFA_TABLARI,
  type KanbanUstuni,
  type Vazifa,
  type VazifaFiltri,
  type VazifaTabi,
  type VazifaUstuvorligi,
} from "@/lib/vazifalar";
import VazifaPanel from "./VazifaPanel";
import { HolatBelgisi, MuddatMatni, UstuvorlikBelgisi, XodimQatori } from "./VazifaQismlari";
import { useVazifaAmali } from "./useVazifaAmali";
import { useVazifaXodimlari } from "./useVazifaXodimlari";

type Korinish = "royxat" | "kanban" | "kalendar";
const KORINISHLAR: Array<{ kalit: Korinish; icon: typeof List }> = [
  { kalit: "royxat", icon: List },
  { kalit: "kanban", icon: Columns3 },
  { kalit: "kalendar", icon: CalendarDays },
];

// TZ 1.1: /vazifalar — tablar (hisoblagichlar bilan), Ro'yxat | Kanban | Kalendar, qidiruv va filtrlar.
// Backend 1-qismda ro'yxat sahifali (≤100); bu yerda 500 tagacha olinadi, ko'pi bo'lsa "Ko'rsatilgani: n / jami".
export default function Vazifalar() {
  const { t } = useTranslation("vazifalar");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const xodimlar = useVazifaXodimlari();
  const { men } = xodimlar;
  const tablar = men.rahbar ? RAHBAR_TABLARI : VAZIFA_TABLARI;
  const tab = (tablar as string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as VazifaTabi) : "menga";
  const korinish = (["royxat", "kanban", "kalendar"] as string[]).includes(params.get("korinish") ?? "") ? (params.get("korinish") as Korinish) : "royxat";
  // Mas'ul filtri faqat mas'ul "men" bo'lmagan tablarda ma'noli (Menga berilgan / Kechikkan / Bugun — mas'ul doim men).
  const masulFiltriKorinadi = men.rahbar && !["menga", "kechikkan", "bugun"].includes(tab);
  const masulFiltri = masulFiltriKorinadi ? params.get("masul") ?? "" : "";
  const [qidiruv, setQidiruv] = useState(params.get("q") ?? "");
  const [sorov, setSorov] = useState(qidiruv);
  const [filtr, setFiltr] = useState<VazifaFiltri>({ ustuvorlik: "", dan: "", gacha: "" });
  const [vazifalar, setVazifalar] = useState<Vazifa[]>([]);
  const [jami, setJami] = useState(0);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState("");
  const [panel, setPanel] = useState(false);
  const { hisob, yangilash: hisobniYangilash } = useVazifaHisoblagichlari(Boolean(men.id));

  function parametr(kalit: string, qiymat: string) {
    setParams((joriy) => {
      const yangi = new URLSearchParams(joriy);
      if (qiymat) yangi.set(kalit, qiymat);
      else yangi.delete(kalit);
      return yangi;
    }, { replace: true });
  }

  // Qidiruv yozilganda har harfda so'rov ketmasin.
  useEffect(() => {
    const taymer = window.setTimeout(() => { setSorov(qidiruv.trim()); parametr("q", qidiruv.trim()); }, 350);
    return () => window.clearTimeout(taymer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qidiruv]);

  // Ketma-ket qayta yuklashlar (holat o'zgargach): faqat eng oxirgi so'rov javobi qo'llanadi, eskisi yangisini bosib ketmaydi.
  const sorovRaqami = useRef(0);
  const yuklash = useCallback(async () => {
    if (!men.id) return;
    const raqam = ++sorovRaqami.current;
    setYuklanmoqda(true);
    setXato("");
    try {
      const backendSorovi = { ...tabSorovi(tab, men.id), ...(tab === "hammasi" && masulFiltri ? { responsibleId: masulFiltri } : {}), ...(sorov ? { q: sorov } : {}) };
      const javob = await vazifalarApi.hammasi(backendSorovi);
      if (raqam !== sorovRaqami.current) return;
      setVazifalar(javob.items);
      setJami(javob.total);
    } catch (error) {
      if (raqam === sorovRaqami.current) setXato(getApiErrorMessage(error));
    } finally {
      if (raqam === sorovRaqami.current) setYuklanmoqda(false);
    }
  }, [men.id, tab, masulFiltri, sorov]);

  useEffect(() => { void yuklash(); }, [yuklash]);

  const korinadigan = useMemo(() => {
    const hozir = new Date();
    return vazifalar.filter((v) => tabgaMos(v, tab, men.id, hozir) && filtrgaMos(v, filtr) && (tab === "hammasi" || !masulFiltri || v.responsibleId === masulFiltri));
  }, [vazifalar, tab, men.id, filtr, masulFiltri]);

  function ozgardi(yangi: Vazifa) {
    setVazifalar((joriy) => joriy.map((v) => (v.id === yangi.id ? { ...v, ...yangi, participants: yangi.participants.length ? yangi.participants : v.participants } : v)));
    vazifalarOzgardi();
    void hisobniYangilash();
    // Holati o'zgargan vazifa joriy tabdan chiqib ketishi mumkin (masalan, "Qabul qilishim kerak" dan qabul qilingach): ro'yxat qayta olinadi.
    void yuklash();
  }
  const amal = useVazifaAmali(ozgardi, () => { void yuklash(); void hisobniYangilash(); });

  const tabSoni: Partial<Record<VazifaTabi, number>> = { kechikkan: hisob.overdue, bugun: hisob.today, qabul: hisob.waitingAcceptance };
  const filtrBor = Boolean(filtr.ustuvorlik || filtr.dan || filtr.gacha || masulFiltri || sorov);
  const nomi = (id: string) => (id === men.id ? xodimlar.menNomi || t("siz") : xodimlar.nomi(id) ?? t("xodim"));
  // Mas'ul filtri: tanlash mumkin bo'lganlar (/tasks/assignees — faqat faollar) + yuklangan vazifalardagi mas'ullar (faolsizlantirilgan
  // xodimning vazifalari ham filtrlansin; ismi vazifa javobidan) + URL'dagi tanlangan qiymat (tanlovda doim mos qator bo'lsin).
  const masulTanlovi = new Map(xodimlar.tanlov.map((x) => [x.id, x.nom] as const));
  for (const v of vazifalar) if (v.responsibleId && !masulTanlovi.has(v.responsibleId)) masulTanlovi.set(v.responsibleId, nomi(v.responsibleId));
  if (masulFiltri && !masulTanlovi.has(masulFiltri)) masulTanlovi.set(masulFiltri, nomi(masulFiltri));

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-4 pb-6" data-testid="vazifalar">
      <header className="flex flex-col gap-4 rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-md shadow-orange-200"><ListTodo size={24} aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="text-xl font-black leading-7 text-slate-900">{t("sarlavha")}</h1>
            <p className="text-sm font-semibold text-slate-500">{t("tavsif")}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl bg-slate-100 p-1" role="tablist" aria-label={t("korinish.royxat")}>
            {KORINISHLAR.map(({ kalit, icon: Icon }) => (
              <button key={kalit} type="button" role="tab" aria-selected={korinish === kalit} onClick={() => parametr("korinish", kalit === "royxat" ? "" : kalit)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-bold", korinish === kalit ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}>
                <Icon size={15} aria-hidden /><span className="hidden sm:inline">{t(`korinish.${kalit}`)}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setPanel(true)} data-vazifa-berish className="inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-5 font-black text-white shadow-sm hover:bg-orange-600"><Plus size={18} />{t("yangi")}</button>
        </div>
      </header>

      {/* Tablar: telefonda gorizontal aylanadi */}
      <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label={t("sarlavha")}>
        {tablar.map((kalit) => {
          const soni = tabSoni[kalit] ?? 0;
          const faol = tab === kalit;
          return (
            <button key={kalit} type="button" data-vazifa-tabi={kalit} aria-pressed={faol} onClick={() => parametr("tab", kalit === "menga" ? "" : kalit)} className={cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl border px-4 text-sm font-bold transition", faol ? "border-orange-500 bg-orange-500 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-orange-200")}>
              {kalit === "kechikkan" && <span aria-hidden className={cn("h-2 w-2 rounded-full", faol ? "bg-white" : "bg-rose-500")} />}
              {t(`tablar.${kalit}`)}
              {soni > 0 && <span className={cn("rounded-full px-1.5 text-xs font-black", faol ? "bg-white/25" : kalit === "kechikkan" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600")}>{soni}</span>}
            </button>
          );
        })}
      </nav>

      {/* Qidiruv va filtrlar */}
      <div className="flex flex-col gap-2 rounded-[22px] border border-slate-200 bg-white p-3 lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
          <input value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} placeholder={t("qidiruv")} aria-label={t("qidiruv")} className="input h-10 w-full pl-9" />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {masulFiltriKorinadi && (masulTanlovi.size > 1 || Boolean(masulFiltri)) && (
            <AppSelect value={masulFiltri} onChange={(e) => parametr("masul", e.target.value)} aria-label={t("filtr.masul")} className="h-10 min-w-0 rounded-xl sm:min-w-[170px]">
              <option value="">{t("filtr.masul")}: {t("filtr.hammasi")}</option>
              {[...masulTanlovi].map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
            </AppSelect>
          )}
          <AppSelect value={filtr.ustuvorlik ?? ""} onChange={(e) => setFiltr((f) => ({ ...f, ustuvorlik: e.target.value as VazifaUstuvorligi | "" }))} aria-label={t("filtr.ustuvorlik")} className="h-10 min-w-0 rounded-xl sm:min-w-[150px]">
            <option value="">{t("filtr.ustuvorlik")}: {t("filtr.hammasi")}</option>
            {USTUVORLIKLAR.map((u) => <option key={u} value={u}>{t(`ustuvorlik.${u}`)}</option>)}
          </AppSelect>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">{t("filtr.dan")}<input type="date" value={filtr.dan} onChange={(e) => setFiltr((f) => ({ ...f, dan: e.target.value }))} className="input h-10 min-w-0 flex-1 px-2" /></label>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">{t("filtr.gacha")}<input type="date" value={filtr.gacha} onChange={(e) => setFiltr((f) => ({ ...f, gacha: e.target.value }))} className="input h-10 min-w-0 flex-1 px-2" /></label>
          {filtrBor && <button type="button" onClick={() => { setFiltr({ ustuvorlik: "", dan: "", gacha: "" }); setQidiruv(""); parametr("masul", ""); }} className="h-10 rounded-xl px-3 text-sm font-bold text-slate-500 hover:bg-slate-100">{t("filtr.tozalash")}</button>}
        </div>
      </div>

      {xato ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-[22px] border border-rose-100 bg-rose-50 p-8 text-center">
          <p className="font-bold text-rose-700">{xato}</p>
          <button type="button" onClick={() => void yuklash()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 font-bold text-rose-700 ring-1 ring-rose-200"><RefreshCw size={15} />{t("qaytaUrinish")}</button>
        </div>
      ) : yuklanmoqda && vazifalar.length === 0 ? (
        <div className="flex h-48 items-center justify-center gap-2 text-slate-500"><LoaderCircle className="animate-spin text-orange-500" />{t("yuklanmoqda")}</div>
      ) : korinadigan.length === 0 && korinish !== "kalendar" ? (
        <div className="flex flex-col items-center gap-3 rounded-[26px] border border-dashed border-slate-200 bg-white px-6 py-12 text-center" data-vazifa-bosh>
          <ClipboardList size={40} className="text-slate-300" aria-hidden />
          <h2 className="text-lg font-black text-slate-800">{filtrBor ? t("bosh.filtr") : t("bosh.sarlavha")}</h2>
          {!filtrBor && <p className="max-w-md text-sm text-slate-500">{t("bosh.tavsif")}</p>}
          {!filtrBor && <button type="button" onClick={() => setPanel(true)} className="mt-1 inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-5 font-black text-white hover:bg-orange-600"><Plus size={18} />{t("bosh.tugma")}</button>}
        </div>
      ) : korinish === "kanban" ? (
        <KanbanKorinishi vazifalar={korinadigan} men={men} nomi={nomi} ochish={(id) => navigate(`/vazifalar/${id}`)} onAmal={amal.bajarish} band={amal.band} />
      ) : korinish === "kalendar" ? (
        <KalendarKorinishi vazifalar={korinadigan} ochish={(id) => navigate(`/vazifalar/${id}`)} />
      ) : (
        <RoyxatKorinishi vazifalar={korinadigan} nomi={nomi} ochish={(id) => navigate(`/vazifalar/${id}`)} />
      )}

      {jami > vazifalar.length && <p className="text-center text-xs font-semibold text-slate-400">{t("kopRoyxat", { son: vazifalar.length, jami })}</p>}

      {amal.oyna}
      {panel && (
        <VazifaPanel
          xodimlar={xodimlar}
          onYopish={() => setPanel(false)}
          onSaqlandi={(yangi) => {
            setPanel(false);
            vazifalarOzgardi();
            void hisobniYangilash();
            void yuklash();
            navigate(`/vazifalar/${yangi.id}`);
          }}
        />
      )}
    </div>
  );
}

function RoyxatKorinishi({ vazifalar, nomi, ochish }: { vazifalar: Vazifa[]; nomi: (id: string) => string; ochish: (id: string) => void }) {
  const { t } = useTranslation("vazifalar");
  return (
    <div className="overflow-hidden rounded-[22px] border border-slate-200 bg-white">
      {/* Kompyuter: jadval (ustunlarni yashirish/tartiblash — SmartTable) */}
      <div className="hidden md:block">
      <SmartTable tableId="Vazifalar/index/table-1" replaceColumnControls>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-[11px] font-black uppercase tracking-wide text-slate-500">
          <tr><th data-column-id="nomi" className="px-4 py-3">{t("jadval.nomi")}</th><th data-column-id="masul" className="px-4 py-3">{t("jadval.masul")}</th><th data-column-id="muddat" className="px-4 py-3">{t("jadval.muddat")}</th><th data-column-id="holat" className="px-4 py-3">{t("jadval.holat")}</th><th data-column-id="ustuvorlik" className="px-4 py-3">{t("jadval.ustuvorlik")}</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {vazifalar.map((v) => (
            <tr key={v.id} data-vazifa-qatori={v.id} tabIndex={0} onClick={() => ochish(v.id)} onKeyDown={(e) => { if (e.key === "Enter") ochish(v.id); }} className="cursor-pointer hover:bg-orange-50/40 focus:bg-orange-50/60 focus:outline-none">
              <td className="max-w-[420px] px-4 py-3"><span className="line-clamp-2 font-black text-slate-800">{v.title}</span></td>
              <td className="px-4 py-3"><XodimQatori id={v.responsibleId} nom={nomi(v.responsibleId)} kichik /></td>
              <td className="px-4 py-3"><MuddatMatni vazifa={v} /></td>
              <td className="px-4 py-3"><HolatBelgisi holat={v.status} /></td>
              <td className="px-4 py-3"><UstuvorlikBelgisi ustuvorlik={v.priority} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      </SmartTable>
      </div>
      {/* Telefon: kartochkalar */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {vazifalar.map((v) => (
          <li key={v.id}>
            <button type="button" onClick={() => ochish(v.id)} className="flex w-full flex-col gap-2 px-4 py-3 text-left active:bg-orange-50">
              <span className="flex items-start justify-between gap-2"><span className="line-clamp-2 font-black text-slate-800">{v.title}</span><HolatBelgisi holat={v.status} className="shrink-0" /></span>
              <span className="flex flex-wrap items-center justify-between gap-2"><XodimQatori id={v.responsibleId} nom={nomi(v.responsibleId)} kichik /><MuddatMatni vazifa={v} /></span>
              <UstuvorlikBelgisi ustuvorlik={v.priority} qisqa />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function KanbanKorinishi({ vazifalar, men, nomi, ochish, onAmal, band }: {
  vazifalar: Vazifa[];
  men: { id: string; rahbar: boolean };
  nomi: (id: string) => string;
  ochish: (id: string) => void;
  onAmal: (vazifa: Vazifa, amal: NonNullable<ReturnType<typeof kanbanAmali>>) => void;
  band: string | null;
}) {
  const { t } = useTranslation("vazifalar");
  const [ustida, setUstida] = useState<KanbanUstuni | null>(null);
  const ustunlar = useMemo(() => {
    const guruh = new Map<KanbanUstuni, Vazifa[]>(KANBAN_USTUNLARI.map((u) => [u, []]));
    for (const v of vazifalar) {
      const ustun = kanbanUstuni(v.status);
      if (ustun) guruh.get(ustun)!.push(v);
    }
    return guruh;
  }, [vazifalar]);

  function tashlash(event: DragEvent, ustun: KanbanUstuni) {
    event.preventDefault();
    setUstida(null);
    const vazifa = vazifalar.find((v) => v.id === event.dataTransfer.getData("text/vazifa"));
    if (!vazifa || kanbanUstuni(vazifa.status) === ustun) return;
    const amal = kanbanAmali(vazifa, ustun, men);
    if (!amal) { ogohlantirishXabari(t("kanban.notogri")); return; }
    onAmal(vazifa, amal);
  }

  return (
    <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
      {KANBAN_USTUNLARI.map((ustun) => {
        const royxat = ustunlar.get(ustun) ?? [];
        return (
          <section
            key={ustun}
            data-kanban-ustuni={ustun}
            onDragOver={(e) => { e.preventDefault(); setUstida(ustun); }}
            onDragLeave={() => setUstida((u) => (u === ustun ? null : u))}
            onDrop={(e) => tashlash(e, ustun)}
            className={cn("flex w-[82vw] max-w-[340px] shrink-0 snap-start flex-col rounded-[22px] border bg-slate-50/70 p-3 transition lg:w-auto lg:max-w-none", ustida === ustun ? "border-orange-300 bg-orange-50/60" : "border-slate-200")}
          >
            <h2 className="mb-3 flex items-center justify-between px-1"><HolatBelgisi holat={ustun} /><span className="text-xs font-black text-slate-400">{royxat.length}</span></h2>
            <div className="flex min-h-24 flex-1 flex-col gap-2">
              {royxat.map((v) => (
                <article
                  key={v.id}
                  data-kanban-karta={v.id}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.setData("text/vazifa", v.id); e.dataTransfer.effectAllowed = "move"; }}
                  onClick={() => ochish(v.id)}
                  className={cn("cursor-pointer rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-orange-200 hover:shadow-md", band === v.id && "opacity-60")}
                >
                  <div className="flex items-start justify-between gap-2"><p className="line-clamp-3 text-sm font-black text-slate-800">{v.title}</p><UstuvorlikBelgisi ustuvorlik={v.priority} qisqa /></div>
                  {v.status === "DEFERRED" && <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">{t("kanban.kechiktirilgan")}</span>}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><XodimQatori id={v.responsibleId} nom={nomi(v.responsibleId)} kichik /><MuddatMatni vazifa={v} /></div>
                </article>
              ))}
              {royxat.length === 0 && <p className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 py-6 text-xs font-bold text-slate-400">{t("kanban.bosh")}</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function KalendarKorinishi({ vazifalar, ochish }: { vazifalar: Vazifa[]; ochish: (id: string) => void }) {
  const { t } = useTranslation("vazifalar");
  const bugun = new Date();
  const [oy, setOy] = useState({ yil: bugun.getFullYear(), oy: bugun.getMonth() });
  const kunlar = useMemo(() => oyKunlari(oy.yil, oy.oy), [oy]);
  const guruh = useMemo(() => muddatKunlari(vazifalar), [vazifalar]);
  const bugunKun = mahalliyKun(bugun);
  const muddatsiz = vazifalar.filter((v) => !v.deadlineAt).length;
  const hafta = t("kalendar.kunlar", { returnObjects: true }) as string[];
  const oyNomi = `${(t("kalendar.oylar", { returnObjects: true }) as string[])[oy.oy] ?? ""} ${oy.yil}`;
  const surish = (qadam: number) => setOy(({ yil, oy: o }) => ({ yil: new Date(yil, o + qadam, 1).getFullYear(), oy: new Date(yil, o + qadam, 1).getMonth() }));

  return (
    <div className="rounded-[22px] border border-slate-200 bg-white p-3 sm:p-4" data-vazifa-kalendar>
      <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => surish(-1)} aria-label={t("kalendar.oldingi")} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200"><ChevronLeft size={18} /></button>
        <div className="flex items-center gap-2"><h2 className="text-base font-black capitalize text-slate-800">{oyNomi}</h2>
          <button type="button" onClick={() => setOy({ yil: bugun.getFullYear(), oy: bugun.getMonth() })} className="h-8 rounded-lg px-2 text-xs font-bold text-orange-600 hover:bg-orange-50">{t("kalendar.bugun")}</button>
        </div>
        <button type="button" onClick={() => surish(1)} aria-label={t("kalendar.keyingi")} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200"><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-black uppercase text-slate-400">{hafta.map((k) => <div key={k} className="py-1">{k}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {kunlar.map(({ sana, joriyOy }) => {
          const bu = guruh.get(sana) ?? [];
          return (
            <div key={sana} data-kalendar-kuni={sana} className={cn("min-h-16 rounded-xl border p-1 sm:min-h-24 sm:p-1.5", joriyOy ? "border-slate-100 bg-white" : "border-transparent bg-slate-50/60", sana === bugunKun && "border-orange-300 ring-1 ring-orange-200")}>
              <div className={cn("text-right text-xs font-bold", joriyOy ? "text-slate-600" : "text-slate-300", sana === bugunKun && "text-orange-600")}>{Number(sana.slice(8))}</div>
              {/* Telefon: faqat nuqtalar soni; kattaroq ekranda nomlar */}
              {bu.length > 0 && <span className="mt-1 flex justify-center sm:hidden"><span className="rounded-full bg-orange-500 px-1.5 text-[10px] font-black text-white">{bu.length}</span></span>}
              <div className="mt-1 hidden flex-col gap-1 sm:flex">
                {bu.slice(0, 3).map((v) => (
                  <button key={v.id} type="button" onClick={() => ochish(v.id)} title={v.title} className={cn("truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-bold", v.status === "DONE" ? "bg-emerald-50 text-emerald-700 line-through" : v.status === "CANCELLED" ? "bg-slate-100 text-slate-400 line-through" : "bg-orange-50 text-orange-800 hover:bg-orange-100")}>{v.title}</button>
                ))}
                {bu.length > 3 && <span className="px-1 text-[10px] font-bold text-slate-400">{t("kalendar.yana", { son: bu.length - 3 })}</span>}
              </div>
            </div>
          );
        })}
      </div>
      {/* Telefonda tanlangan oy vazifalari ro'yxati (kunlar katagi kichik) */}
      <ul className="mt-3 space-y-1 sm:hidden">
        {kunlar.filter((k) => k.joriyOy).flatMap((k) => (guruh.get(k.sana) ?? []).map((v) => (
          <li key={v.id}><button type="button" onClick={() => ochish(v.id)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-left text-sm"><span className="truncate font-bold text-slate-800">{v.title}</span><span className="shrink-0 text-xs font-semibold text-slate-500">{k.sana.slice(8)}.{k.sana.slice(5, 7)}</span></button></li>
        )))}
      </ul>
      {muddatsiz > 0 && <p className="mt-3 text-xs font-semibold text-slate-400">{t("kalendar.muddatsizlar", { son: muddatsiz })}</p>}
    </div>
  );
}
