import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckSquare, ReceiptText, History, LoaderCircle, MessageSquare, Paperclip, Pencil, RefreshCw, Square, Trash2, UserRound } from "lucide-react";
import { vazifalarApi } from "@/api/vazifalarApi";
import { mijozlarRoyxati } from "@/api/mijozlarRoyxati";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { vazifalarOzgardi } from "@/hooks/useVazifaHisoblagichlari";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import { muvaffaqiyatXabari, xatolikXabari } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  checklistHolati,
  ochirishMumkin,
  ruxsatEtilganAmallar,
  sanaVaqtMatni,
  tahrirlashMumkin,
  tarixHolatlari,
  tarixMaydoni,
  type Vazifa,
  type VazifaAmali,
} from "@/lib/vazifalar";
import VazifaPanel from "./VazifaPanel";
import { AmalTugmasi, HolatBelgisi, MuddatMatni, UstuvorlikBelgisi, XodimQatori } from "./VazifaQismlari";
import { useVazifaAmali } from "./useVazifaAmali";
import { useVazifaXodimlari } from "./useVazifaXodimlari";

// Asosiy (katta) tugma — holatga qarab birinchi ijobiy amal; qolganlari yonida kichik.
const ASOSIY: VazifaAmali[] = ["start", "finish", "accept", "resume"];

// TZ 1.3: /vazifalar/:id — sarlavha, holat, katta harakat tugmasi; chapda tavsif/checklist/fayllar; o'ngda odamlar va muddat;
// pastda izohlar va tarix. Backend GET /tasks/:id checklist, izohlar va tarixni bitta javobda beradi.
export default function VazifaKartasi() {
  const { id = "" } = useParams();
  const { t } = useTranslation("vazifalar");
  const navigate = useNavigate();
  const xodimlar = useVazifaXodimlari();
  const { men } = xodimlar;
  const [vazifa, setVazifa] = useState<Vazifa | null>(null);
  const [xato, setXato] = useState("");
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [tahrir, setTahrir] = useState(false);
  const [pastTab, setPastTab] = useState<"izohlar" | "tarix">("izohlar");
  const [ochirilmoqda, setOchirilmoqda] = useState(false);

  const yuklash = useCallback(async () => {
    setYuklanmoqda(true);
    setXato("");
    try { setVazifa(await vazifalarApi.olish(id)); }
    catch (error) { setXato(getApiErrorMessage(error)); }
    finally { setYuklanmoqda(false); }
  }, [id]);
  useEffect(() => { void yuklash(); }, [yuklash]);

  // Bog'langan mijoz nomi (vazifa javobida faqat partnerId bor).
  const [mijozNomi, setMijozNomi] = useState<string | null>(null);
  const partnerId = vazifa?.partnerId ?? "";
  useEffect(() => {
    if (!partnerId) return;
    let faol = true;
    void mijozlarRoyxati<{ id: string; firstName?: string; lastName?: string; name?: string; phone?: string }>()
      .then((royxat) => {
        const m = royxat.find((x) => x.id === partnerId);
        if (faol) setMijozNomi(m ? [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.name || m.phone || "—" : "—");
      })
      .catch(() => { if (faol) setMijozNomi("—"); });
    return () => { faol = false; };
  }, [partnerId]);

  // Holat o'zgargach to'liq karta qayta olinadi (tarix va izoh qatorlari ham yangilansin).
  const amal = useVazifaAmali(() => { vazifalarOzgardi(); void yuklash(); }, () => { void yuklash(); });
  const nomi = (userId: string | null | undefined) => (!userId ? t("xodim") : userId === men.id ? xodimlar.menNomi || t("siz") : xodimlar.nomi(userId) ?? t("xodim"));

  async function ochirish() {
    if (!vazifa) return;
    if (!(await tasdiqSorash(t("karta.ochirishSorov"), { ochirish: true })).rozi) return;
    setOchirilmoqda(true);
    try {
      await vazifalarApi.ochirish(vazifa.id);
      muvaffaqiyatXabari(t("karta.ochirildi"));
      vazifalarOzgardi();
      navigate("/vazifalar");
    } catch (error) {
      xatolikXabari(getApiErrorMessage(error));
    } finally {
      setOchirilmoqda(false);
    }
  }

  if (yuklanmoqda && !vazifa) return <div className="flex h-64 items-center justify-center gap-2 text-slate-500"><LoaderCircle className="animate-spin text-orange-500" />{t("yuklanmoqda")}</div>;
  if (!vazifa) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-[26px] border border-slate-200 bg-white p-8 text-center">
        <p className="font-bold text-slate-700">{xato || t("karta.topilmadi")}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => void yuklash()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-100 px-4 font-bold text-slate-700"><RefreshCw size={15} />{t("qaytaUrinish")}</button>
          <Link to="/vazifalar" className="inline-flex h-10 items-center rounded-xl bg-orange-500 px-4 font-bold text-white">{t("karta.orqaga")}</Link>
        </div>
      </div>
    );
  }

  const amallar = ruxsatEtilganAmallar(vazifa, men);
  const asosiy = amallar.find((a) => ASOSIY.includes(a));
  const qolgan = amallar.filter((a) => a !== asosiy);
  const { bajarilgan, jami } = checklistHolati(vazifa);
  const hamkorlar = vazifa.participants.filter((p) => p.role === "CO_EXECUTOR");
  const kuzatuvchilar = vazifa.participants.filter((p) => p.role === "OBSERVER");
  const izohlar = vazifa.comments ?? [];
  const tarix = [...(vazifa.history ?? [])].reverse();
  const band = amal.band === vazifa.id;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 pb-6" data-vazifa-kartasi={vazifa.id}>
      <Link to="/vazifalar" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-orange-600"><ArrowLeft size={16} />{t("karta.orqaga")}</Link>

      <header className="rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2"><HolatBelgisi holat={vazifa.status} /><UstuvorlikBelgisi ustuvorlik={vazifa.priority} qisqa /></div>
            <h1 className="break-words text-2xl font-black text-slate-900">{vazifa.title}</h1>
            <MuddatMatni vazifa={vazifa} className="text-sm" />
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2">
              {asosiy && <AmalTugmasi amal={asosiy} katta band={band} onClick={() => amal.bajarish(vazifa, asosiy)} />}
              {qolgan.map((a) => <AmalTugmasi key={a} amal={a} band={band} onClick={() => amal.bajarish(vazifa, a)} />)}
            </div>
            {!amallar.length && <p className="text-xs font-semibold text-slate-400">{t("karta.amalYoq")}</p>}
            <div className="flex gap-2">
              {tahrirlashMumkin(vazifa, men) && <button type="button" onClick={() => setTahrir(true)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-sm font-bold text-slate-700 hover:bg-slate-200"><Pencil size={14} />{t("karta.tahrirlash")}</button>}
              {ochirishMumkin(vazifa, men) && <button type="button" disabled={ochirilmoqda} onClick={() => void ochirish()} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-50 px-3 text-sm font-bold text-rose-600 hover:bg-rose-100 disabled:opacity-50"><Trash2 size={14} />{t("karta.ochirish")}</button>}
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Bolim sarlavha={t("karta.tavsif")}>
            {vazifa.description?.trim() ? <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{vazifa.description}</p> : <p className="text-sm text-slate-400">{t("karta.tavsifYoq")}</p>}
          </Bolim>
          <Bolim sarlavha={t("karta.checklist")} qoshimcha={jami > 0 ? `${bajarilgan}/${jami}` : undefined}>
            {jami > 0 ? (
              <>
                <div className="mb-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={jami} aria-valuenow={bajarilgan}><div className="h-full rounded-full bg-emerald-500" style={{ width: `${(bajarilgan / jami) * 100}%` }} /></div>
                <ul className="space-y-1.5">
                  {(vazifa.checklist ?? []).map((b) => (
                    <li key={b.id} className="flex items-start gap-2 text-sm">{b.isDone ? <CheckSquare size={17} className="mt-0.5 shrink-0 text-emerald-600" /> : <Square size={17} className="mt-0.5 shrink-0 text-slate-400" />}<span className={cn(b.isDone && "text-slate-400 line-through")}>{b.text}</span></li>
                  ))}
                </ul>
              </>
            ) : <p className="text-sm text-slate-400">{t("karta.checklistYoq")}</p>}
          </Bolim>
          <Bolim sarlavha={t("karta.fayllar")}>
            <p className="flex items-center gap-2 text-sm text-slate-400"><Paperclip size={15} />{t("karta.fayllarTezOrada")}</p>
          </Bolim>
        </div>

        {/* Telefonda odamlar va muddat tavsifdan oldin (asosiy ma'lumot birinchi ko'rinsin). */}
        <aside className="order-first space-y-4 lg:order-none">
          <Bolim>
            <dl className="space-y-3 text-sm">
              <Malumot nomi={t("karta.masul")}><XodimQatori id={vazifa.responsibleId} nom={nomi(vazifa.responsibleId)} /></Malumot>
              <Malumot nomi={t("karta.beruvchi")}><XodimQatori id={vazifa.creatorId} nom={nomi(vazifa.creatorId)} /></Malumot>
              <Malumot nomi={t("karta.muddat")}><MuddatMatni vazifa={vazifa} className="text-sm" /></Malumot>
              <Malumot nomi={t("karta.ustuvorlik")}><UstuvorlikBelgisi ustuvorlik={vazifa.priority} /></Malumot>
              {hamkorlar.length > 0 && <Malumot nomi={t("karta.hamkorlar")}><div className="flex flex-col gap-1.5">{hamkorlar.map((p) => <XodimQatori key={p.userId} id={p.userId} nom={nomi(p.userId)} kichik />)}</div></Malumot>}
              {kuzatuvchilar.length > 0 && <Malumot nomi={t("karta.kuzatuvchilar")}><div className="flex flex-col gap-1.5">{kuzatuvchilar.map((p) => <XodimQatori key={p.userId} id={p.userId} nom={nomi(p.userId)} kichik />)}</div></Malumot>}
              {vazifa.requiresAcceptance && <Malumot nomi={t("karta.qabul")}><span className="text-sm font-semibold text-violet-700">{t("karta.qabulKerak")}</span></Malumot>}
              {vazifa.partnerId && <Malumot nomi={t("karta.mijoz")}><span className="inline-flex items-center gap-1.5 font-bold text-sky-700"><UserRound size={15} />{mijozNomi ?? <LoaderCircle size={14} className="animate-spin" />}</span></Malumot>}
              {vazifa.saleId && <Malumot nomi={t("karta.savdo")}><Link to={`/savdo?sotuv=${encodeURIComponent(vazifa.saleId)}`} data-vazifa-savdosi className="inline-flex items-center gap-1.5 font-bold text-sky-700 hover:underline"><ReceiptText size={15} />{t("karta.savdoOchish")}</Link></Malumot>}
              <Malumot nomi={t("karta.yaratilgan")}><span className="text-slate-600">{sanaVaqtMatni(vazifa.createdAt)}</span></Malumot>
            </dl>
          </Bolim>
        </aside>
      </div>

      <section className="rounded-[22px] border border-slate-200 bg-white">
        <div className="flex gap-1 border-b border-slate-100 p-2" role="tablist">
          {([["izohlar", MessageSquare, izohlar.length], ["tarix", History, tarix.length]] as const).map(([kalit, Icon, soni]) => (
            <button key={kalit} type="button" role="tab" aria-selected={pastTab === kalit} onClick={() => setPastTab(kalit)} className={cn("inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold", pastTab === kalit ? "bg-orange-50 text-orange-700" : "text-slate-500 hover:bg-slate-50")}>
              <Icon size={15} />{t(`karta.${kalit}`)}{soni > 0 && <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{soni}</span>}
            </button>
          ))}
        </div>
        <div className="p-4">
          {pastTab === "izohlar" ? (
            <div className="space-y-3">
              {izohlar.length === 0 && <p className="text-sm text-slate-400">{t("karta.izohYoq")}</p>}
              {izohlar.map((iz) => {
                const meniki = iz.authorId === men.id;
                return (
                  <div key={iz.id} className={cn("flex", meniki ? "justify-end" : "justify-start")}>
                    <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5", meniki ? "rounded-br-md bg-orange-50" : "rounded-bl-md bg-slate-100")}>
                      <p className="text-xs font-black text-slate-500">{nomi(iz.authorId)} · {sanaVaqtMatni(iz.createdAt)}</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{iz.text}</p>
                    </div>
                  </div>
                );
              })}
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">{t("karta.izohTezOrada")}</p>
            </div>
          ) : (
            <ol className="space-y-2.5">
              {tarix.map((q) => {
                const { eski, yangi } = tarixHolatlari(q);
                const maydon = tarixMaydoni(q);
                const matn = q.action === "status" && eski && yangi
                  ? t("karta.tarixQator.status", { eski: t(`holat.${eski}`), yangi: t(`holat.${yangi}`) })
                  : q.action === "field_changed" && maydon
                    ? t("karta.tarixQator.field_changed", { maydon: t(`karta.maydon.${maydon}`, { defaultValue: maydon }) })
                    : t(`karta.tarixQator.${q.action}`, { defaultValue: t("karta.tarixQator.boshqa") });
                return (
                  <li key={q.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="text-xs font-semibold text-slate-400">{sanaVaqtMatni(q.createdAt)}</span>
                    <span className="font-bold text-slate-700">{nomi(q.userId)}</span>
                    <span className="text-slate-600">{matn}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      {amal.oyna}
      {tahrir && (
        <VazifaPanel
          vazifa={vazifa}
          xodimlar={xodimlar}
          onYopish={() => setTahrir(false)}
          onSaqlandi={() => { setTahrir(false); vazifalarOzgardi(); void yuklash(); }}
        />
      )}
    </div>
  );
}

function Bolim({ sarlavha, qoshimcha, children }: { sarlavha?: string; qoshimcha?: string; children: ReactNode }) {
  return (
    <section className="rounded-[22px] border border-slate-200 bg-white p-4 sm:p-5">
      {sarlavha && <h2 className="mb-3 flex items-center justify-between text-sm font-black uppercase tracking-wide text-slate-500">{sarlavha}{qoshimcha && <span className="text-slate-700">{qoshimcha}</span>}</h2>}
      {children}
    </section>
  );
}

function Malumot({ nomi, children }: { nomi: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-bold uppercase tracking-wide text-slate-400">{nomi}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
