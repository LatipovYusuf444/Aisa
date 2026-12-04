import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, LoaderCircle, Plus, Search, X } from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { vazifalarApi } from "@/api/vazifalarApi";
import { mijozlarRoyxati } from "@/api/mijozlarRoyxati";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import { muvaffaqiyatXabari } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  bosForma,
  tahrirTanasi,
  tezMuddat,
  USTUVORLIKLAR,
  vazifadanForma,
  yaratishTanasi,
  type TezMuddat,
  type Vazifa,
  type VazifaFormasi,
} from "@/lib/vazifalar";
import { XodimAvatar } from "./VazifaQismlari";
import type { VazifaXodimi } from "./useVazifaXodimlari";

const XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  title: { maydonlar: ["title"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["task_responsible"] },
  deadlineAt: { maydonlar: ["deadlineAt"] },
  participants: { maydonlar: ["participants"], kodlar: ["task_participant"] },
  requiresAcceptance: { maydonlar: ["requiresAcceptance"], kodlar: ["task_acceptance"] },
  partnerId: { maydonlar: ["partnerId"] },
};

type MijozQatori = { id: string; nom: string; telefon: string };

function mijozNomi(m: { firstName?: string; lastName?: string; name?: string; fullName?: string }) {
  return [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.fullName || m.name || "";
}

/** Sana (faqat kun) ko'rinishi: 07.12.2026 */
function kunMatni(qiymat: string) {
  const [y, m, d] = qiymat.split("-");
  return `${d}.${m}.${y}`;
}

/** Bitta xodim tanlash (qidiruvli). */
type XodimQidiruvi = (q: string) => Promise<VazifaXodimi[]>;

function XodimTanlovi({ qiymat, tanlov, onChange, istisno = [], ochiq = false, placeholder, nomi, qidirish }: { qiymat: string; tanlov: VazifaXodimi[]; onChange: (id: string) => void; istisno?: string[]; ochiq?: boolean; placeholder: string; nomi?: (id: string) => string; qidirish?: XodimQidiruvi }) {
  const { t } = useTranslation("vazifalar");
  const [korinadi, setKorinadi] = useState(ochiq);
  const [qidiruv, setQidiruv] = useState("");
  // 500 dan ko'p xodimli do'kon: yozilgan matn serverda qidiriladi (GET /tasks/assignees?q=, ism yoki login bo'yicha).
  const [server, setServer] = useState<{ q: string; royxat: VazifaXodimi[] } | null>(null);
  const serverQ = qidirish && korinadi ? qidiruv.trim().slice(0, 100) : "";
  useEffect(() => {
    if (!serverQ || !qidirish) return;
    let faol = true;
    const taymer = window.setTimeout(() => {
      void qidirish(serverQ).then((royxat) => { if (faol) setServer({ q: serverQ, royxat }); }).catch(() => { if (faol) setServer({ q: serverQ, royxat: [] }); });
    }, 300);
    return () => { faol = false; window.clearTimeout(taymer); };
  }, [serverQ, qidirish]);
  const serverdan = serverQ ? (server?.q === serverQ ? server.royxat : null) : null;
  // Tanlangan xodim ro'yxatda bo'lmasa (faolsizlantirilgan yoki ro'yxat hali kelmagan) — ismi vazifa javobidan.
  const tanlangan = tanlov.find((x) => x.id === qiymat) ?? (qiymat && nomi ? { id: qiymat, nom: nomi(qiymat) } : undefined);
  const royxat = serverdan
    ? serverdan.filter((x) => !istisno.includes(x.id))
    : tanlov.filter((x) => !istisno.includes(x.id) && x.nom.toLowerCase().includes(qidiruv.trim().toLowerCase()));
  const qidirilmoqda = Boolean(serverQ) && !serverdan;
  return (
    <div className="relative">
      <button type="button" onClick={() => setKorinadi((v) => !v)} aria-expanded={korinadi} className="input flex h-12 w-full items-center gap-2 text-left">
        {tanlangan ? <><XodimAvatar id={tanlangan.id} nom={tanlangan.nom} kichik /><span className="min-w-0 flex-1 truncate font-bold text-slate-800">{tanlangan.nom}</span></> : <span className="flex-1 text-slate-400">{placeholder}</span>}
        <ChevronDown size={16} className="shrink-0 text-slate-400" />
      </button>
      {korinadi && (
        <div className="absolute inset-x-0 top-[calc(100%+4px)] z-30 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          <label className="relative block">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} placeholder={t("forma.masulQidiruv")} className="input h-10 w-full pl-9" />
          </label>
          <div className="mt-1 max-h-56 overflow-y-auto">
            {royxat.map((x) => (
              <button key={x.id} type="button" onClick={() => { onChange(x.id); setKorinadi(false); setQidiruv(""); }} className={cn("flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-sm font-bold hover:bg-orange-50", x.id === qiymat && "bg-orange-50 text-orange-700")}>
                <XodimAvatar id={x.id} nom={x.nom} kichik /><span className="truncate">{x.nom}</span>
              </button>
            ))}
            {qidirilmoqda && <p className="flex items-center gap-2 px-2 py-3 text-sm text-slate-400"><LoaderCircle size={14} className="animate-spin" aria-hidden />…</p>}
            {!qidirilmoqda && royxat.length === 0 && <p className="px-2 py-3 text-sm text-slate-400">—</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Ko'p xodim tanlash (hamkorlar, kuzatuvchilar): chiplar + qo'shish. */
function XodimlarTanlovi({ qiymat, tanlov, onChange, istisno, nomi, toliq = false, qidirish }: { qiymat: string[]; tanlov: VazifaXodimi[]; onChange: (ids: string[]) => void; istisno: string[]; nomi: (id: string) => string; toliq?: boolean; qidirish?: XodimQidiruvi }) {
  const { t } = useTranslation("vazifalar");
  const [qoshish, setQoshish] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {qiymat.map((id) => (
          <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-1 pr-2 text-sm font-bold text-slate-700">
            <XodimAvatar id={id} nom={nomi(id)} kichik />{nomi(id)}
            <button type="button" onClick={() => onChange(qiymat.filter((x) => x !== id))} aria-label={`${nomi(id)} ×`} className="text-slate-400 hover:text-rose-600"><X size={14} /></button>
          </span>
        ))}
        {!qoshish && !toliq && <button type="button" onClick={() => setQoshish(true)} className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-orange-300 px-3 text-sm font-bold text-orange-600 hover:bg-orange-50"><Plus size={14} />{t("forma.ishtirokchiQosh")}</button>}
      </div>
      {qoshish && <XodimTanlovi qiymat="" ochiq tanlov={tanlov} istisno={[...istisno, ...qiymat]} placeholder={t("forma.masulTanlang")} qidirish={qidirish} onChange={(id) => { onChange([...qiymat, id]); setQoshish(false); }} />}
    </div>
  );
}

type Props = {
  /** Tahrirlash uchun vazifa; berilmasa — yangi vazifa. */
  vazifa?: Vazifa | null;
  /** Yangi vazifa uchun oldindan to'ldirish (masalan AI maslahatidan). */
  boshlangich?: Partial<VazifaFormasi>;
  xodimlar: { men: { id: string; rahbar: boolean }; tanlov: VazifaXodimi[]; nomi: (id: string | null | undefined) => string | null; qidirish?: XodimQidiruvi };
  onYopish: () => void;
  onSaqlandi: (vazifa: Vazifa) => void;
};

// TZ 1.2: o'ng tomondan chiquvchi panel. Majburiy faqat nomi va mas'ul; qolgani "Yana" ostida.
export default function VazifaPanel({ vazifa, boshlangich, xodimlar, onYopish, onSaqlandi }: Props) {
  const { t } = useTranslation("vazifalar");
  const tahrir = Boolean(vazifa);
  const asl = useMemo(() => (vazifa ? vazifadanForma(vazifa) : { ...bosForma(xodimlar.men.id), ...boshlangich }), [vazifa, boshlangich, xodimlar.men.id]);
  const [forma, setForma] = useState<VazifaFormasi>(asl);
  const fx = useMaydonXatolari(XATO_QOIDALARI);
  const [tepaXato, setTepaXato] = useState("");
  const [band, setBand] = useState(false);
  const ochiqYana = Boolean(asl.hamkorlar.length || asl.kuzatuvchilar.length || asl.partnerId || asl.requiresAcceptance);
  const [yana, setYana] = useState(ochiqYana);
  const [mijozlar, setMijozlar] = useState<MijozQatori[] | null>(null);
  const [mijozQidiruv, setMijozQidiruv] = useState("");
  const ozgarishBor = JSON.stringify(forma) !== JSON.stringify(asl);
  // Hamkor/kuzatuvchi bo'limi: tanlashga boshqa xodim bo'lsa yoki vazifada allaqachon ishtirokchi bo'lsa.
  const boshqaXodimBor = xodimlar.tanlov.length > 1 || forma.hamkorlar.length + forma.kuzatuvchilar.length > 0;
  const nomi = (id: string) => xodimlar.nomi(id) ?? t("xodim");

  // Mijozlar ro'yxati "Yana" ochilganda (yoki tahrirdagi bog'langan mijoz nomi uchun) bir marta yuklanadi.
  useEffect(() => {
    if ((!yana && !forma.partnerId) || mijozlar) return;
    let faol = true;
    void mijozlarRoyxati<{ id: string; firstName?: string; lastName?: string; name?: string; fullName?: string; phone?: string }>()
      .then((royxat) => { if (faol) setMijozlar(royxat.map((m) => ({ id: m.id, nom: mijozNomi(m) || m.phone || m.id, telefon: m.phone ?? "" }))); })
      .catch(() => { if (faol) setMijozlar([]); });
    return () => { faol = false; };
  }, [yana, forma.partnerId, mijozlar]);

  function ozgartir(qism: Partial<VazifaFormasi>) {
    setForma((joriy) => ({ ...joriy, ...qism }));
    setTepaXato("");
    fx.tozala(...Object.keys(qism).map((k) => (k === "deadline" ? "deadlineAt" : k === "hamkorlar" || k === "kuzatuvchilar" ? "participants" : k)));
  }

  async function saqlash(event: FormEvent) {
    event.preventDefault();
    const xatolar: Record<string, string> = {};
    if (!forma.title.trim()) xatolar.title = t("forma.nomiKerak");
    if (!forma.responsibleId) xatolar.responsibleId = t("forma.masulKerak");
    if (Object.keys(xatolar).length) { fx.ornat(xatolar); return; }
    setBand(true);
    try {
      let natija: Vazifa;
      if (vazifa) {
        const tana = tahrirTanasi(vazifa, forma);
        if (!Object.keys(tana).length) { muvaffaqiyatXabari(t("forma.ozgarishYoq")); onYopish(); return; }
        natija = await vazifalarApi.yangilash(vazifa.id, tana);
        muvaffaqiyatXabari(t("forma.saqlandi"));
      } else {
        natija = await vazifalarApi.yaratish(yaratishTanasi(forma));
        muvaffaqiyatXabari(t("forma.yaratildi"));
      }
      onSaqlandi(natija);
    } catch (error) {
      const tana = (error as { response?: { data?: unknown } })?.response?.data;
      if (!fx.serverdan(tana)) setTepaXato(getApiErrorMessage(error));
    } finally {
      setBand(false);
    }
  }

  // Backend: yaratuvchi va mas'ul bir kishi bo'lsa qabul talab qilinmaydi (yaratuvchi — vazifaniki, yangi vazifada men).
  const yaratuvchi = vazifa?.creatorId ?? xodimlar.men.id;
  const ozigaBerilgan = forma.responsibleId === yaratuvchi;
  // "Qabul qilaman" belgisini backend faqat Yangi/Bajarilmoqda holatida o'zgartirishga ruxsat beradi (task_acceptance_locked).
  const qabulQulflangan = Boolean(vazifa && vazifa.status !== "NEW" && vazifa.status !== "IN_PROGRESS");
  // Backend: ishtirokchilar eng ko'pi 20 ta (MAX_TASK_PARTICIPANTS).
  const ishtirokchiToliq = forma.hamkorlar.length + forma.kuzatuvchilar.length >= 20;
  const sanaFaqat = /^\d{4}-\d{2}-\d{2}$/.test(forma.deadline);
  const tezlar: TezMuddat[] = ["bugun", "ertaga", "haftaOxiri"];
  const topilganMijozlar = (mijozlar ?? []).filter((m) => {
    const q = mijozQidiruv.trim().toLowerCase();
    return q && (m.nom.toLowerCase().includes(q) || m.telefon.replace(/\D/g, "").includes(q.replace(/\D/g, "") || "\u0000"));
  }).slice(0, 8);
  const bogMijoz = mijozlar?.find((m) => m.id === forma.partnerId);

  return (
    <AppModal onClose={onYopish} actionRail={false} ozgarishBor={ozgarishBor} className="!justify-end !p-0">
      <form onSubmit={saqlash} data-vazifa-panel className="flex h-full w-full max-w-[560px] flex-col bg-white shadow-2xl sm:rounded-l-[28px]">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-xl font-black text-slate-900">{tahrir ? t("forma.tahrirSarlavha") : t("forma.yaratishSarlavha")}</h2>
          <button type="button" data-modal-yopish onClick={onYopish} aria-label={t("forma.yopish")} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200"><X size={18} /></button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {tepaXato && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{tepaXato}</p>}

          <XatoliMaydon xato={fx.xato("title")}>
            <label className="grid gap-1.5">
              <span className="text-sm font-black text-slate-700">{t("forma.nomi")} <span className="text-rose-500">*</span></span>
              <input autoFocus value={forma.title} maxLength={300} onChange={(e) => ozgartir({ title: e.target.value })} placeholder={t("forma.nomiPlaceholder")} className="input h-12" />
            </label>
          </XatoliMaydon>

          <XatoliMaydon xato={fx.xato("responsibleId")}>
            <div className="grid gap-1.5">
              <span className="text-sm font-black text-slate-700">{t("forma.masul")} <span className="text-rose-500">*</span></span>
              <XodimTanlovi qiymat={forma.responsibleId} tanlov={xodimlar.tanlov} placeholder={t("forma.masulTanlang")} nomi={nomi} qidirish={xodimlar.qidirish} onChange={(id) => ozgartir({ responsibleId: id, hamkorlar: forma.hamkorlar.filter((x) => x !== id), kuzatuvchilar: forma.kuzatuvchilar.filter((x) => x !== id), ...(id === yaratuvchi && !qabulQulflangan ? { requiresAcceptance: false } : {}) })} />
            </div>
          </XatoliMaydon>

          <XatoliMaydon xato={fx.xato("deadlineAt")}>
            <div className="grid gap-2">
              <span className="text-sm font-black text-slate-700">{t("forma.muddat")}</span>
              <div className="flex flex-wrap gap-2">
                {tezlar.map((tur) => {
                  const qiymat = muddatQiymati(tezMuddat(tur));
                  const faol = forma.deadline === qiymat;
                  return <button key={tur} type="button" data-tez-muddat={tur} onClick={() => ozgartir({ deadline: qiymat })} className={cn("h-9 rounded-xl px-3 text-sm font-bold", faol ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-700 hover:bg-orange-50")}>{t(`forma.tez.${tur}`)}</button>;
                })}
                {forma.deadline && <button type="button" onClick={() => ozgartir({ deadline: "" })} className="h-9 rounded-xl px-3 text-sm font-bold text-slate-500 hover:bg-slate-100">{t("forma.tez.tozalash")}</button>}
              </div>
              <label className="grid gap-1">
                <span className="sr-only">{t("forma.tez.sana")}</span>
                <input type="datetime-local" value={sanaFaqat ? `${forma.deadline}T23:59` : forma.deadline} onChange={(e) => ozgartir({ deadline: e.target.value })} className="input h-11" />
              </label>
              {sanaFaqat && <span className="text-xs font-semibold text-slate-500">{t("forma.kunOxiri", { sana: kunMatni(forma.deadline) })}</span>}
            </div>
          </XatoliMaydon>

          <label className="grid gap-1.5">
            <span className="text-sm font-black text-slate-700">{t("forma.tavsif")}</span>
            <textarea value={forma.description} rows={4} maxLength={10000} onChange={(e) => ozgartir({ description: e.target.value })} placeholder={t("forma.tavsifPlaceholder")} className="input min-h-24 resize-y py-3" />
          </label>

          <div className="grid gap-2">
            <span className="text-sm font-black text-slate-700">{t("forma.ustuvorlik")}</span>
            <div className="inline-flex w-fit rounded-2xl bg-slate-100 p-1" role="radiogroup" aria-label={t("forma.ustuvorlik")}>
              {USTUVORLIKLAR.map((u) => (
                <button key={u} type="button" role="radio" aria-checked={forma.priority === u} onClick={() => ozgartir({ priority: u })} className={cn("h-9 rounded-xl px-4 text-sm font-bold", forma.priority === u ? (u === "HIGH" ? "bg-rose-600 text-white" : "bg-white text-slate-900 shadow-sm") : "text-slate-500")}>{t(`ustuvorlik.${u}`)}</button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200">
            <button type="button" onClick={() => setYana((v) => !v)} aria-expanded={yana} className="flex w-full items-center justify-between px-4 py-3 text-sm font-black text-slate-700">
              {t("forma.yana")}<ChevronDown size={16} className={cn("text-slate-400 transition", yana && "rotate-180")} />
            </button>
            {yana && (
              <div className="space-y-5 border-t border-slate-100 px-4 py-4">
                {boshqaXodimBor && (
                  <XatoliMaydon xato={fx.xato("participants")}>
                    <div className="space-y-4">
                      <div className="grid gap-2"><span className="text-sm font-bold text-slate-600">{t("forma.hamkorlar")}</span>
                        <XodimlarTanlovi qiymat={forma.hamkorlar} tanlov={xodimlar.tanlov} istisno={[forma.responsibleId, ...forma.kuzatuvchilar]} nomi={nomi} toliq={ishtirokchiToliq} qidirish={xodimlar.qidirish} onChange={(ids) => ozgartir({ hamkorlar: ids })} />
                      </div>
                      <div className="grid gap-2"><span className="text-sm font-bold text-slate-600">{t("forma.kuzatuvchilar")}</span>
                        <XodimlarTanlovi qiymat={forma.kuzatuvchilar} tanlov={xodimlar.tanlov} istisno={[forma.responsibleId, ...forma.hamkorlar]} nomi={nomi} toliq={ishtirokchiToliq} qidirish={xodimlar.qidirish} onChange={(ids) => ozgartir({ kuzatuvchilar: ids })} />
                      </div>
                    </div>
                  </XatoliMaydon>
                )}

                <XatoliMaydon xato={fx.xato("partnerId")}>
                  <div className="grid gap-2">
                    <span className="text-sm font-bold text-slate-600">{t("forma.mijoz")}</span>
                    {forma.partnerId ? (
                      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-sky-50 px-3 py-1.5 text-sm font-bold text-sky-800">
                        {bogMijoz?.nom ?? (mijozlar ? t("xodim") : <LoaderCircle size={14} className="animate-spin" />)}
                        <button type="button" onClick={() => ozgartir({ partnerId: "" })} aria-label="×" className="text-sky-500 hover:text-rose-600"><X size={14} /></button>
                      </span>
                    ) : (
                      <div className="relative">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input value={mijozQidiruv} onChange={(e) => setMijozQidiruv(e.target.value)} placeholder={t("forma.mijozQidiruv")} className="input h-11 w-full pl-9" />
                        {mijozQidiruv.trim() && (
                          <div className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-xl">
                            {mijozlar === null && <p className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400"><LoaderCircle size={14} className="animate-spin" />{t("yuklanmoqda")}</p>}
                            {topilganMijozlar.map((m) => (
                              <button key={m.id} type="button" onClick={() => { ozgartir({ partnerId: m.id }); setMijozQidiruv(""); }} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-orange-50">
                                <span className="truncate font-bold text-slate-800">{m.nom}</span><span className="shrink-0 text-xs text-slate-400">{m.telefon}</span>
                              </button>
                            ))}
                            {mijozlar !== null && topilganMijozlar.length === 0 && <p className="px-3 py-2 text-sm text-slate-400">{t("forma.mijozYoq")}</p>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </XatoliMaydon>

                <XatoliMaydon xato={fx.xato("requiresAcceptance")}>
                  <label className={cn("flex items-start gap-3", (ozigaBerilgan || qabulQulflangan) && "opacity-60")}>
                    <input type="checkbox" className="mt-1 h-4 w-4" disabled={ozigaBerilgan || qabulQulflangan} checked={forma.requiresAcceptance && !ozigaBerilgan} onChange={(e) => ozgartir({ requiresAcceptance: e.target.checked })} />
                    <span><span className="block text-sm font-bold text-slate-700">{t("forma.qabulQilaman")}</span><span className="block text-xs text-slate-500">{ozigaBerilgan ? t("forma.qabulOzi") : qabulQulflangan ? t("forma.qabulQulf") : t("forma.qabulIzoh")}</span></span>
                  </label>
                </XatoliMaydon>

                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">{t("forma.tezOrada")}</p>
              </div>
            )}
          </div>
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onYopish} className="h-12 rounded-2xl bg-slate-100 px-5 font-bold text-slate-700">{t("forma.yopish")}</button>
          <button type="submit" disabled={band} data-vazifa-saqlash className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-6 font-black text-white hover:bg-orange-600 disabled:opacity-50">
            {band && <LoaderCircle size={16} className="animate-spin" />}{tahrir ? t("forma.saqlash") : t("forma.berish")}
          </button>
        </footer>
      </form>
    </AppModal>
  );
}

/** "Bugun 18:00" ISO → datetime-local qiymati (forma maydonida ko'rinishi uchun); kun oxiri bo'lsa o'zgarmaydi. */
function muddatQiymati(qiymat: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(qiymat)) return qiymat;
  const sana = new Date(qiymat);
  const d = (n: number) => String(n).padStart(2, "0");
  return `${sana.getFullYear()}-${d(sana.getMonth() + 1)}-${d(sana.getDate())}T${d(sana.getHours())}:${d(sana.getMinutes())}`;
}
