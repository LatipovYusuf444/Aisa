import HisobotHavolasi from "@/Components/common/HisobotHavolasi";
import { useHisobotQatori } from "@/hooks/useHisobotQatori";
import type { HujjatQatoriTanlovi, HujjatHisobotManbasi } from "@/lib/hujjatQatoriTanlovi";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import { useInventorySettingsStore } from "@/store/inventorySettingsStore";
import NegativeStockBadge from "@/Components/common/NegativeStockBadge";
import AppSelect from "@/Components/ui/AppSelect";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Ban,
  Edit3,
  FileText,
  LoaderCircle,
  PackageCheck,
  Printer,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import XatoliMaydon, { MaydonXatosi } from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import { KiritilganBelgisi } from "@/Components/common/HujjatSanasi";
import { useTranslation } from "react-i18next";
import { useOmborStore } from "@/store/omborStore";
import HujjatOchirish from "@/Components/common/HujjatOchirish";
import HujjatBekorQilish from "@/Components/common/HujjatBekorQilish";
import { useHujjatniBekorQilishMumkinmi } from "@/hooks/useHujjatniOchirishMumkinmi";
import type { KochirishHujjati, MahsulotModifikatsiyasi, NomliEntity } from "@/types/ombor";
import { holat, hujjatRaqami, modificationNomi, pul, qoldiqMiqdori } from "./omborYordamchilari";
import InventoryDocumentActivity from "./InventoryDocumentActivity";
import { AsosiyEkvivalent, BirlikliMiqdor, QatorBirligiTanlovi } from "./HujjatBirligi";
import { useTovarBirliklari } from "@/hooks/useTovarBirliklari";
import { variantBirliklari } from "@/lib/kopBirlik";
import { asosiyBirlikdagiMiqdor, birlikMiqdoriYaroqli, birlikNomi, qatorBirligi, qatorKoeffi, saqlanganQatorBirligida, unitIdQismi } from "@/lib/hujjatBirligi";

type Props = { id: string; onClose: () => void; ajratilganQator?: HujjatQatoriTanlovi; hisobotManbasi?: HujjatHisobotManbasi };
// `birlikId` "" — asosiy birlik; `koeff` — saqlangan qatorning koeffitsienti (birliklar yuklanguncha).
type TahrirQatori = { modificationId: string; quantity: number; birlikId: string; koeff?: number };

// Tahrirda server xatosi qaysi maydonga tegishli (kalit — backend maydon nomi).
const KOCHIRISH_TAHRIR_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  sourceWarehouseId: { maydonlar: ["sourceWarehouseId"], kodlar: ["source"], sozlar: ["manba ombor", "склад-источник", "исходн"] },
  destWarehouseId: { maydonlar: ["destWarehouseId"], kodlar: ["dest"], sozlar: ["qabul qiluvchi ombor", "склад назначения", "склад-получател"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["responsible"] },
  note: { maydonlar: ["note"] },
};
type KengaytirilganItem = NonNullable<KochirishHujjati["items"]>[number] & {
  price?: number | string;
  unitPrice?: number | string;
  costPrice?: number | string;
  unit?: string;
};

function status(hujjat?: KochirishHujjati | null) {
  return String(hujjat?.status ?? "DRAFT").toUpperCase();
}

function shaxsNomi(shaxs?: NomliEntity) {
  return shaxs?.fullName || shaxs?.name || shaxs?.username || "—";
}

function sana(value?: string, vaqt = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("uz-UZ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(vaqt ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function narxniOlish(item: KengaytirilganItem, mod?: MahsulotModifikatsiyasi) {
  const qiymat =
    item.unitPrice ??
    item.price ??
    item.costPrice ??
    mod?.price?.retailPrice ??
    mod?.price?.costPrice ??
    mod?.price?.wholesalePrice ??
    0;
  const narx = Number(qiymat);
  return Number.isFinite(narx) ? narx : 0;
}

function statusKlasi(value: string) {
  if (["RECEIVED", "CONFIRMED"].includes(value)) return "bg-emerald-50 text-emerald-600";
  if (value === "SENT") return "bg-sky-50 text-sky-600";
  if (["CANCELLED", "CANCELED"].includes(value)) return "bg-red-50 text-red-500";
  return "bg-amber-50 text-amber-600";
}

export default function KochirishKorishModal({ id, onClose, ajratilganQator, hisobotManbasi }: Props) {
  const ajratish = useHisobotQatori(ajratilganQator);
  const bekorMumkin = useHujjatniBekorQilishMumkinmi("ombor");
  const { t } = useTranslation("ombor_modal");
  const store = useOmborStore();
  const canSellNegative = useInventorySettingsStore((s) => s.canSellNegative);
  const [hujjat, setHujjat] = useState<KochirishHujjati | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [tahrir, setTahrir] = useState(false);
  const [sourceWarehouseId, setSource] = useState("");
  const [destWarehouseId, setDest] = useState("");
  const [responsibleId, setResponsible] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<TahrirQatori[]>([]);
  const [xato, setXato] = useState("");
  const fx = useMaydonXatolari(KOCHIRISH_TAHRIR_XATO_QOIDALARI);
  const { t: tb } = useTranslation("ombor_kichik");
  // Tovar birliklari: ko'rishda "2 korobka = 24 dona", tahrirda qator birligi uchun.
  function tovarId(modificationId: string) {
    const mod = store.modifikatsiyalar.find((modification) => modification.id === modificationId)
      ?? hujjat?.items?.find((item) => item.modificationId === modificationId)?.modification
      ?? store.qoldiqlar.find((qoldiq) => qoldiq.modificationId === modificationId)?.modification;
    return mod?.productId ?? mod?.product?.id ?? "";
  }
  const tovarBirliklari = useTovarBirliklari([
    ...(hujjat?.items ?? []).map((item) => tovarId(item.modificationId)),
    ...items.map((item) => tovarId(item.modificationId)),
  ]);
  // Shu variantga qo'llanadigan birliklar: o'z qatori (1 l: 1 blok = 8), bo'lmasa umumiy.
  const birliklariniOl = (modificationId: string) => variantBirliklari(tovarBirliklari[tovarId(modificationId)], modificationId);

  async function hujjatniYuklash() {
    setYuklanmoqda(true);
    store.xatolikniTozalash();
    const item = await store.kochirishOlish(id);
    setHujjat(item);
    setYuklanmoqda(false);
  }

  useEffect(() => {
    void hujjatniYuklash();
    // id o'zgargandagina yangi hujjat yuklanadi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    function tugma(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", tugma);
    return () => window.removeEventListener("keydown", tugma);
  }, [onClose]);

  const toliqItems = useMemo(
    () =>
      (hujjat?.items ?? []).map((item) => ({
        item: item as KengaytirilganItem,
        mod:
          item.modification ??
          store.modifikatsiyalar.find((modification) => modification.id === item.modificationId),
      })),
    [hujjat?.items, store.modifikatsiyalar]
  );

  const jami = useMemo(() => {
    const backend = Number(hujjat?.totalAmount ?? hujjat?.total);
    if (Number.isFinite(backend) && (hujjat?.totalAmount != null || hujjat?.total != null)) return backend;
    return toliqItems.reduce(
      (summa, { item, mod }) => summa + Number(item.quantity || 0) * narxniOlish(item, mod),
      0
    );
  }, [hujjat?.total, hujjat?.totalAmount, toliqItems]);

  const manbaNomi =
    hujjat?.sourceWarehouse?.name ??
    store.omborlar.find((ombor) => ombor.id === hujjat?.sourceWarehouseId)?.name ??
    t("kochirishKorishModal.view.unknownWarehouse");
  const qabulNomi =
    hujjat?.destWarehouse?.name ??
    store.omborlar.find((ombor) => ombor.id === hujjat?.destWarehouseId)?.name ??
    t("kochirishKorishModal.view.unknownWarehouse");
  const masulObyekti = hujjat?.responsible ?? hujjat?.createdBy;
  const masulRoyxatdan = store.xodimlar.find(
    (xodim) =>
      xodim.id === hujjat?.responsibleId ||
      xodim.id === hujjat?.createdById ||
      xodim.id === masulObyekti?.id
  );
  const masulNomi =
    shaxsNomi(masulObyekti) !== "—"
      ? shaxsNomi(masulObyekti)
      : shaxsNomi(masulRoyxatdan);
  const joriyStatus = status(hujjat);

  async function amalBajarish(amal: "send" | "receive" | "cancel") {
    setXato("");
    const ok =
      amal === "send"
        ? await store.kochirishJonatish(id)
        : amal === "receive"
          ? await store.kochirishQabulQilish(id)
          : await store.kochirishBekorQilish(id);
    if (!ok) return;
    await hujjatniYuklash();
  }

  async function tahrirlashniOchish() {
    if (!hujjat) return;
    setSource(hujjat.sourceWarehouseId);
    setDest(hujjat.destWarehouseId);
    setResponsible(hujjat.responsibleId ?? "");
    setNote(hujjat.note ?? "");
    // Birlikda kiritilgan qator o'z birligida ochiladi (2 korobka), saqlashda ham `unitId` bilan qaytadi.
    setItems((hujjat.items ?? []).map((item) => {
      const qator = saqlanganQatorBirligida(item as KengaytirilganItem & { unitId?: string | null; unitQuantity?: unknown; factorSnapshot?: unknown });
      return { modificationId: item.modificationId, quantity: qator.miqdor, birlikId: qator.birlikId, koeff: qator.koeff };
    }));
    setXato("");
    fx.ornat({});
    setTahrir(true);
    await store.qoldiqlarniYuklash(hujjat.sourceWarehouseId);
  }

  async function manbaniAlmashtirish(value: string) {
    setSource(value);
    setDest((oldingi) => (oldingi === value ? "" : oldingi));
    setItems([]);
    fx.tozala("sourceWarehouseId", "destWarehouseId", "items");
    if (value) await store.qoldiqlarniYuklash(value);
  }

  async function saqlash() {
    const tozaItems = items.filter((item) => item.modificationId && item.quantity > 0);
    if (!sourceWarehouseId || !destWarehouseId || sourceWarehouseId === destWarehouseId) {
      setXato("kochirishKorishModal.errors.warehousesInvalid");
      const matn = t("kochirishKorishModal.errors.warehousesInvalid");
      fx.ornat({
        ...(!sourceWarehouseId ? { sourceWarehouseId: matn } : {}),
        ...(!destWarehouseId || sourceWarehouseId === destWarehouseId ? { destWarehouseId: matn } : {}),
      });
      return;
    }
    if (!tozaItems.length || tozaItems.length !== items.length) {
      setXato("kochirishKorishModal.errors.rowsIncomplete");
      const matn = t("kochirishKorishModal.errors.rowsIncomplete");
      const maydonlar: Record<string, string> = items.length ? {} : { items: matn };
      items.forEach((item, index) => {
        if (!item.modificationId) maydonlar[`items.${index}.modificationId`] = matn;
        if (!(item.quantity > 0)) maydonlar[`items.${index}.quantity`] = matn;
      });
      fx.ornat(maydonlar);
      return;
    }
    // Qo'shimcha birlikda (korobka) faqat butun son.
    const butunEmas = items.flatMap((item, index) => {
      const birlik = qatorBirligi(birliklariniOl(item.modificationId), item.birlikId);
      return item.quantity > 0 && !birlikMiqdoriYaroqli(birlik, item.quantity) ? [[`items.${index}.quantity`, tb("hujjatBirligi.notWhole", { unit: birlikNomi(birlik) })] as const] : [];
    });
    if (butunEmas.length) {
      setXato("");
      fx.ornat(Object.fromEntries(butunEmas));
      return;
    }
    // Qoldiq asosiy birlikda solishtiriladi (korobka × koeffitsient).
    const ortiqchaQatorlar = tozaItems.map((item) => {
      const qoldiq = store.qoldiqlar.find((qator) => qator.modificationId === item.modificationId);
      const avvalgi = hujjat?.items?.find((qator) => qator.modificationId === item.modificationId);
      const asosiy = asosiyBirlikdagiMiqdor(item.quantity, qatorKoeffi(birliklariniOl(item.modificationId), item.birlikId, item.koeff));
      return Boolean(qoldiq && asosiy > qoldiqMiqdori(qoldiq) + Number(avvalgi?.quantity ?? 0));
    });
    const ortiqcha = ortiqchaQatorlar.some(Boolean);
    if (!canSellNegative && ortiqcha) {
      setXato("kochirishKorishModal.errors.exceedsStock");
      const matn = t("kochirishKorishModal.errors.exceedsStock");
      fx.ornat(Object.fromEntries(ortiqchaQatorlar.flatMap((ortiq, index) => (ortiq ? [[`items.${index}.quantity`, matn]] : []))));
      return;
    }
    fx.ornat({});
    const ok = await fx.kuzat(() => store.kochirishYangilash(id, {
      sourceWarehouseId,
      destWarehouseId,
      responsibleId: responsibleId || undefined,
      note: note.trim() || undefined,
      items: tozaItems.map((item) => ({ modificationId: item.modificationId, quantity: item.quantity, ...unitIdQismi(birliklariniOl(item.modificationId), item.birlikId) })),
    }));
    if (!ok) return;
    setTahrir(false);
    await hujjatniYuklash();
  }

  return (
    <AppModal className="items-start justify-start overflow-hidden bg-slate-950/60 p-0 py-4 pl-[92px] pr-4 backdrop-blur-[3px]">
      <div className="relative h-[calc(100dvh-32px)] w-full">
        <aside className="absolute -left-[58px] top-6 z-30 flex flex-col items-center gap-3">
          <button type="button" onClick={onClose} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-xl ring-1 ring-white/80" aria-label={t("kochirishKorishModal.closeAria")}>
            <X size={21} />
          </button>
          <button type="button" onClick={() => window.print()} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-lg ring-1 ring-orange-100" aria-label={t("kochirishKorishModal.printAria")}>
            <Printer size={18} />
          </button>
        </aside>

        <div className="h-full overflow-hidden rounded-l-[44px] rounded-r-[36px] border border-orange-100 bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#E8EEF7] shadow-[0_35px_110px_rgba(15,23,42,.42)]">
          <header className="sticky top-0 z-20 flex min-h-[92px] items-center justify-between gap-4 border-b border-orange-100 bg-[#F8FAFC]/95 px-8 py-4 backdrop-blur-xl">
            <div className="flex min-w-0 flex-wrap items-center gap-4">
              <h2 className="truncate text-3xl font-black tracking-tight text-slate-950 sm:text-[36px]">
                {t("kochirishKorishModal.title", { number: hujjat ? hujjatRaqami(hujjat) : "..." })}
              </h2>
              {hujjat && <span className={`rounded-full px-4 py-1.5 text-xs font-black uppercase ${statusKlasi(joriyStatus)}`}>{holat(joriyStatus)}</span>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {hujjat && joriyStatus === "DRAFT" && !tahrir && (
                <>
                  <button type="button" onClick={() => void tahrirlashniOchish()} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-4 font-black text-slate-700 shadow-sm ring-1 ring-slate-200">
                    <Edit3 size={17} /> {t("kochirishKorishModal.actions.edit")}
                  </button>
                  <button type="button" onClick={() => void amalBajarish("send")} disabled={store.amalBajarilmoqda} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#2563EB] px-5 font-black text-white disabled:opacity-50">
                    <Send size={17} /> {t("kochirishKorishModal.actions.send")}
                  </button>
                  {bekorMumkin && (
                  <button type="button" onClick={() => void amalBajarish("cancel")} disabled={store.amalBajarilmoqda} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-slate-700 px-5 font-black text-white disabled:opacity-50">
                    <Ban size={17} /> {t("kochirishKorishModal.actions.cancel")}
                  </button>
                  )}
                </>
              )}
              {hujjat && joriyStatus === "SENT" && (
                <button type="button" onClick={() => void amalBajarish("receive")} disabled={store.amalBajarilmoqda} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-emerald-500 px-5 font-black text-white disabled:opacity-50">
                  <PackageCheck size={18} /> {t("kochirishKorishModal.actions.receive")}
                </button>
              )}
            </div>
          </header>
        <HisobotHavolasi manba={hisobotManbasi} />

          <div className="scrollbar-hidden h-[calc(100%-92px)] overflow-y-auto p-6 sm:p-8">
            {yuklanmoqda ? (
              <div className="flex h-full items-center justify-center"><LoaderCircle className="animate-spin text-orange-500" size={36} /></div>
            ) : !hujjat ? (
              <div className="flex h-full items-center justify-center text-lg font-bold text-slate-500">{t("kochirishKorishModal.states.loadFailed")}</div>
            ) : tahrir ? (
              <section className="mx-auto max-w-5xl rounded-[28px] border border-orange-100 bg-white p-6 shadow-sm">
                <h3 className="border-b border-orange-100 pb-4 text-lg font-black text-slate-700">{t("kochirishKorishModal.edit.title")}</h3>
                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  <XatoliMaydon xato={fx.xato("sourceWarehouseId")}><AppSelect value={sourceWarehouseId} onChange={(event) => void manbaniAlmashtirish(event.target.value)} className="input"><option value="">{t("kochirishKorishModal.edit.sourceWarehouse")}</option>{store.omborlar.map((ombor) => <option key={ombor.id} value={ombor.id}>{ombor.name}</option>)}</AppSelect></XatoliMaydon>
                  <XatoliMaydon xato={fx.xato("destWarehouseId")}><AppSelect value={destWarehouseId} onChange={(event) => { fx.tozala("destWarehouseId"); setDest(event.target.value); }} className="input"><option value="">{t("kochirishKorishModal.edit.destWarehouse")}</option>{store.omborlar.filter((ombor) => ombor.id !== sourceWarehouseId).map((ombor) => <option key={ombor.id} value={ombor.id}>{ombor.name}</option>)}</AppSelect></XatoliMaydon>
                  <XatoliMaydon xato={fx.xato("responsibleId")}><AppSelect value={responsibleId} onChange={(event) => { fx.tozala("responsibleId"); setResponsible(event.target.value); }} className="input"><option value="">{t("kochirishKorishModal.edit.responsible")}</option>{store.xodimlar.map((xodim) => <option key={xodim.id} value={xodim.id}>{shaxsNomi(xodim)}</option>)}</AppSelect></XatoliMaydon>
                </div>
                <div className="mt-5 space-y-3">
                  {items.map((item, index) => (
                    <div key={`${item.modificationId}-${index}`} className="grid gap-3 rounded-2xl bg-orange-50/60 p-3 md:grid-cols-[1fr_160px_180px_44px]">
                      <XatoliMaydon xato={fx.xato(`items.${index}.modificationId`)}><AppSelect value={item.modificationId} onChange={(event) => { fx.tozala(`items.${index}.modificationId`); setItems((oldingi) => oldingi.map((qator, i) => i === index ? { ...qator, modificationId: event.target.value, birlikId: "", koeff: undefined } : qator)); }} className="input"><option value="">{t("kochirishKorishModal.edit.productPlaceholder")}</option>{store.qoldiqlar.map((qoldiq) => <option key={`${qoldiq.modificationId}-${qoldiq.id ?? "q"}`} value={qoldiq.modificationId}>{modificationNomi(qoldiq.modification)} — {qoldiqMiqdori(qoldiq)}</option>)}</AppSelect></XatoliMaydon>
                      <XatoliMaydon xato={fx.xato(`items.${index}.quantity`)}><input type="number" min="0.001" step="0.001" value={item.quantity} onChange={(event) => { fx.tozala(`items.${index}.quantity`); setItems((oldingi) => oldingi.map((qator, i) => i === index ? { ...qator, quantity: Number(event.target.value) } : qator)); }} className="input" /><AsosiyEkvivalent className="mt-1" birliklar={birliklariniOl(item.modificationId)} birlikId={item.birlikId} miqdor={item.quantity} zaxiraKoeff={item.koeff} /></XatoliMaydon>
                      <QatorBirligiTanlovi birliklar={birliklariniOl(item.modificationId)} value={item.birlikId} disabled={!item.modificationId} ariaLabel={`${tb("hujjatBirligi.label")} ${index + 1}`} onChange={(birlikId) => { fx.tozala(`items.${index}.quantity`); setItems((oldingi) => oldingi.map((qator, i) => i === index ? { ...qator, birlikId, koeff: undefined } : qator)); }} />
                      <button aria-label={t("common:actions.delete")} type="button" disabled={items.length === 1} onClick={() => { fx.tozala("items"); setItems((oldingi) => oldingi.filter((_, i) => i !== index)); }} className="flex h-12 items-center justify-center rounded-2xl bg-red-50 text-red-500 disabled:opacity-30"><Trash2 size={17} /></button>
                    </div>
                  ))}
                  <MaydonXatosi matn={fx.xato("items")} />
                  <button type="button" onClick={() => { fx.tozala("items"); setItems((oldingi) => [...oldingi, { modificationId: "", quantity: 1, birlikId: "" }]); }} className="rounded-xl bg-orange-50 px-4 py-2.5 text-sm font-black text-orange-600">{t("kochirishKorishModal.edit.addItem")}</button>
                </div>
                <XatoliMaydon xato={fx.xato("note")}><textarea value={note} onChange={(event) => { fx.tozala("note"); setNote(event.target.value); }} rows={3} className="mt-5 w-full rounded-2xl border border-slate-200 p-4 outline-none focus:border-orange-300" placeholder={t("kochirishKorishModal.edit.commentPlaceholder")} /></XatoliMaydon>
                {(fx.tepadagi || (!fx.bor && (xato || store.xatolik))) && <p className="mt-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{fx.tepadagi || (xato ? t(xato) : store.xatolik)}</p>}
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={() => setTahrir(false)} className="h-12 rounded-2xl bg-slate-100 px-6 font-black text-slate-600">{t("kochirishKorishModal.edit.cancel")}</button>
                  <button type="button" onClick={() => void saqlash()} disabled={store.amalBajarilmoqda} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#2563EB] px-6 font-black text-white disabled:opacity-50"><Save size={17} /> {t("kochirishKorishModal.edit.save")}</button>
                </div>
              </section>
            ) : (
              <>
                {(store.xatolik || xato) && <div className="mb-5 rounded-2xl bg-red-50 p-4 font-bold text-red-600">{xato ? t(xato) : store.xatolik}</div>}
                <div className="grid gap-6 xl:grid-cols-2">
                  <section className="rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                    <h3 className="border-b border-orange-100 pb-4 text-base font-black uppercase text-slate-600">{t("kochirishKorishModal.view.about")}</h3>
                    <div className="mt-5 flex min-h-48 flex-col justify-center rounded-[24px] bg-gradient-to-br from-[#EFF6FF] to-[#E8EEF7] p-8">
                      <p className="text-sm font-black uppercase tracking-wide text-[#2563EB]">{t("kochirishKorishModal.view.totalAmount")}</p>
                      <p className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">{pul(jami)}</p>
                    </div>
                    <div className="mt-5">
                      <p className="text-sm font-bold text-slate-400">{t("kochirishKorishModal.view.direction")}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 font-black">
                        <span className="rounded-xl bg-orange-50 px-3 py-2 text-orange-600">{manbaNomi}</span>
                        <ArrowRight size={18} className="text-slate-400" />
                        <span className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-600">{qabulNomi}</span>
                      </div>
                    </div>
                    <div className="mt-6 grid grid-cols-2 gap-5 border-t border-orange-100 pt-5">
                      <div><p className="text-sm font-bold text-slate-400">{t("kochirishKorishModal.view.movedDate")}</p><p className="mt-1 text-lg font-black text-slate-800">{sana(hujjat.date ?? hujjat.createdAt)}</p><KiritilganBelgisi date={hujjat.date} createdAt={hujjat.createdAt} className="mt-1" /></div>
                      <div><p className="text-sm font-bold text-slate-400">{t("kochirishKorishModal.view.responsible")}</p><p className="mt-1 text-lg font-black text-slate-800">{masulNomi}</p></div>
                    </div>
                  </section>

                  <InventoryDocumentActivity documentType="TRANSFER" documentId={hujjat.id}/>
                </div>

                <section className="mt-6 rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-2 border-b border-orange-100 pb-4"><FileText size={18} className="text-[#2563EB]" /><h3 className="font-black uppercase text-slate-600">{t("kochirishKorishModal.view.items")}</h3></div>
                  <div className="mt-5 overflow-x-auto rounded-2xl border border-orange-100">
                    <SmartTable tableId="Ombor/KochirishKorishModal/table-1" replaceColumnControls><table className="w-full min-w-[900px] text-left text-sm">
                      <thead className="bg-[#F8FAFC] text-xs font-black uppercase text-slate-500"><tr><th data-column-id="h1" className="px-4 py-4">{t("kochirishKorishModal.view.columns.number")}</th><th data-column-id="h2" className="px-4 py-4">{t("kochirishKorishModal.view.columns.product")}</th><th data-column-id="h3" className="px-4 py-4">{t("kochirishKorishModal.view.columns.barcode")}</th><th data-column-id="h4" className="px-4 py-4">{t("kochirishKorishModal.view.columns.price")}</th><th data-column-id="h5" className="px-4 py-4">{t("kochirishKorishModal.view.columns.quantity")}</th><th data-column-id="h6" className="px-4 py-4">{t("kochirishKorishModal.view.columns.amount")}</th></tr></thead>
                      <tbody className="divide-y divide-orange-100">{toliqItems.map(({ item, mod }, index) => { const narx = narxniOlish(item, mod); return <tr {...ajratish(item)} key={item.id ?? `${item.modificationId}-${index}`}><td className="px-4 py-4 font-bold text-slate-400">{index + 1}</td><td className="px-4 py-4 font-black text-slate-800">{modificationNomi(mod)}<NegativeStockBadge wentNegative={item.wentNegative} /></td><td className="px-4 py-4 text-slate-500">{mod?.barcode ?? "—"}</td><td className="px-4 py-4">{pul(narx)}</td><td className="px-4 py-4">{(() => {
                        // Birlikda kiritilgan qator: "2 korobka" va ostida "= 24 dona"; aks holda avvalgidek.
                        const birlikli = item as KengaytirilganItem & { unitId?: string | null; unitQuantity?: unknown; factorSnapshot?: unknown };
                        const qator = saqlanganQatorBirligida(birlikli);
                        const birliklar = birliklariniOl(item.modificationId);
                        if (!qator.birlikId) return <>{item.quantity} {item.unit ?? t("kochirishKorishModal.view.unit")}</>;
                        const nom = birlikNomi(birliklar?.find((birlik) => birlik.unitId === qator.birlikId)) || tb("hujjatBirligi.label");
                        return <BirlikliMiqdor miqdor={qator.miqdor} birlikNomi={nom} asosiyMiqdor={Number(item.quantity)} asosiyNomi={birlikNomi(birliklar?.find((birlik) => birlik.asosiy)) || item.unit || t("kochirishKorishModal.view.unit")} />;
                      })()}</td><td className="px-4 py-4 font-black text-emerald-600">{pul(Number(item.quantity) * narx)}</td></tr>; })}{!toliqItems.length && <tr><td colSpan={6} className="px-5 py-12 text-center font-bold text-slate-400">{t("kochirishKorishModal.states.noItems")}</td></tr>}</tbody>
                    </table></SmartTable>
                  </div>
                </section>

                <div className="mt-6 flex flex-wrap justify-end gap-3 empty:hidden">
                  <HujjatBekorQilish
                    korinish="tugma"
                    status={hujjat.status}
                    nom={hujjatRaqami(hujjat)}
                    holatlar={["SENT", "RECEIVED"]}
                    tavsifKaliti="hujjatBekorQilish.transferDescription"
                    onTasdiq={() => store.kochirishBekorQilish(hujjat.id)}
                    onBajarildi={() => void hujjatniYuklash()}
                  />
                  <HujjatOchirish korinish="tugma" guruh="ombor" status={hujjat.status} nom={hujjatRaqami(hujjat)} onTasdiq={() => store.kochirishOchirish(hujjat.id)} onTiklash={() => store.kochirishTiklash(hujjat.id)} onOchirildi={onClose} onTiklandi={() => void hujjatniYuklash()} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppModal>
  );
}
