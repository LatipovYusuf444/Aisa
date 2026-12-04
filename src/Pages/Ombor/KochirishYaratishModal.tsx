import SmartTable from "@/Components/common/smart-table/SmartTable";
import { useInventorySettingsStore } from "@/store/inventorySettingsStore";
import AppSelect from "@/Components/ui/AppSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Barcode,
  Clock3,
  Copy,
  GripVertical,
  LoaderCircle,
  MessageSquare,
  Package,
  Plus,
  Printer,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import { useOzgarishBormi } from "@/hooks/useOzgarishBormi";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import HujjatSanasiMaydoni from "@/Components/common/HujjatSanasi";
import { bugungiToshkentKuni, yangiHujjatSanasi } from "@/lib/hujjatSanasi";
import { useTranslation } from "react-i18next";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { useOmborStore } from "@/store/omborStore";
import type { MahsulotModifikatsiyasi, OmborQoldigi } from "@/types/ombor";
import { kodBilanTopish, modificationNomi, pul, qoldiqMiqdori } from "./omborYordamchilari";
import MahsulotTanlov, { type MahsulotVarianti } from "./MahsulotTanlov";
import ShtrixKodMaydoni, { type SkanNatijasi } from "./ShtrixKodMaydoni";
import { AsosiyEkvivalent, QatorBirligiTanlovi, UmumiyBirlikPaneli } from "./HujjatBirligi";
import { tovarBirliklariniOlish, useTovarBirliklari } from "@/hooks/useTovarBirliklari";
import { variantBirliklari } from "@/lib/kopBirlik";
import {
  asosiyBirlikdagiMiqdor,
  birlikMiqdoriYaroqli,
  birlikNomi,
  qatorBirligi,
  qatorKoeffi,
  umumiyBirlikTovarda,
  umumiyBirlikVariantlari,
  unitIdQismi,
} from "@/lib/hujjatBirligi";

type Props = { onClose: () => void };

// Server xatosi qaysi maydonga tegishli: validatsiya maydoni, xato kodining oxirgi qismi yoki xabardagi so'z (kalit — backend nomi).
const KOCHIRISH_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  sourceWarehouseId: { maydonlar: ["sourceWarehouseId"], kodlar: ["source"], sozlar: ["manba ombor", "склад-источник", "исходн"] },
  destWarehouseId: { maydonlar: ["destWarehouseId"], kodlar: ["dest"], sozlar: ["qabul qiluvchi ombor", "склад назначения", "склад-получател"] },
  date: { maydonlar: ["date"], kodlar: ["period_closed", "date_in_future"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["responsible"] },
  note: { maydonlar: ["note"] },
};
// `birlikId` "" — asosiy birlik; aks holda miqdor shu birlikda (korobka), ombordan quantity × koeffitsient chiqadi.
type Qator = { id: string; modificationId: string; quantity: number; birlikId: string };

function yangiQator(): Qator {
  return { id: crypto.randomUUID(), modificationId: "", quantity: 1, birlikId: "" };
}

function shaxsNomi(shaxs?: { fullName?: string; username?: string; name?: string }) {
  return shaxs?.fullName || shaxs?.name || shaxs?.username || "—";
}

function modifikatsiyaNarxi(mod?: MahsulotModifikatsiyasi) {
  const qiymat = mod?.price?.retailPrice ?? mod?.price?.costPrice ?? mod?.price?.wholesalePrice ?? 0;
  const narx = Number(qiymat);
  return Number.isFinite(narx) ? narx : 0;
}

function hozirgiVaqt() {
  return new Intl.DateTimeFormat("uz-UZ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function KochirishYaratishModal({ onClose }: Props) {
  const { t } = useTranslation("ombor_modal");
  const store = useOmborStore();
  const canSellNegative = useInventorySettingsStore((s) => s.canSellNegative);
  const [sourceWarehouseId, setSource] = useState("");
  const [destWarehouseId, setDest] = useState("");
  const [responsibleId, setResponsible] = useState("");
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);

  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  useEffect(() => {
    // Ko'chirish hujjatining mas'ul xodimi har doim tizimga real kirgan
    // foydalanuvchi bo'lishi kerak.
    if (joriyProfil?.id) setResponsible(joriyProfil.id);
  }, [joriyProfil]);

  const [note, setNote] = useState("");
  // Hujjat sanasi: bugun yoki o'tgan kun (kelajak yo'q); o'tgan kun tanlansa backend hujjatni shu kunning oxirida yozadi.
  const [hujjatSanasi, setHujjatSanasi] = useState(() => bugungiToshkentKuni());
  const [items, setItems] = useState<Qator[]>([yangiQator()]);
  const ozgarishBor = useOzgarishBormi({ note, hujjatSanasi, items });
  const [xato, setXato] = useState("");
  const fx = useMaydonXatolari(KOCHIRISH_XATO_QOIDALARI);
  const [jonatilmoqda, setJonatilmoqda] = useState(false);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !store.amalBajarilmoqda) onClose();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose, store.amalBajarilmoqda]);

  const qoldiqlar = useMemo(() => {
    const map = new Map<string, OmborQoldigi>();
    store.qoldiqlar.forEach((qoldiq) => {
      const warehouseId = qoldiq.warehouseId ?? qoldiq.warehouse?.id;
      if (sourceWarehouseId && warehouseId && warehouseId !== sourceWarehouseId) return;
      const oldingi = map.get(qoldiq.modificationId);
      if (!oldingi || qoldiqMiqdori(qoldiq) > qoldiqMiqdori(oldingi)) {
        map.set(qoldiq.modificationId, qoldiq);
      }
    });
    if (canSellNegative) for (const mod of store.modifikatsiyalar) { if (!map.has(mod.id)) map.set(mod.id, { modificationId: mod.id, modification: mod, warehouseId: sourceWarehouseId, quantity: 0 }); }
    return Array.from(map.values());
  }, [sourceWarehouseId, store.qoldiqlar, canSellNegative, store.modifikatsiyalar]);

  // Qator tovarining birliklari (korobka, qop): qator birligi va "Umumiy birlik" uchun.
  function qatorTovari(modificationId: string) {
    const mod = qoldiqlar.find((qator) => qator.modificationId === modificationId)?.modification
      ?? store.modifikatsiyalar.find((modification) => modification.id === modificationId);
    return mod?.productId ?? mod?.product?.id ?? "";
  }
  const tovarBirliklari = useTovarBirliklari(items.map((item) => qatorTovari(item.modificationId)));
  // Shu variantga qo'llanadigan birliklar: o'z qatori (1 l: 1 blok = 8), bo'lmasa umumiy.
  const qatorBirliklari = (item: Pick<Qator, "modificationId">) => variantBirliklari(tovarBirliklari[qatorTovari(item.modificationId)], item.modificationId);
  // Asosiy birlikdagi miqdor (qoldiq bilan solishtirish va summa uchun).
  const asosiyMiqdori = (item: Qator) => asosiyBirlikdagiMiqdor(Number(item.quantity || 0), qatorKoeffi(qatorBirliklari(item), item.birlikId));

  const qatorMalumotlari = useMemo(
    () =>
      items.map((item) => {
        const qoldiq = qoldiqlar.find((qator) => qator.modificationId === item.modificationId);
        const mod =
          qoldiq?.modification ??
          store.modifikatsiyalar.find((modification) => modification.id === item.modificationId);
        const birliklar = variantBirliklari(tovarBirliklari[mod?.productId ?? mod?.product?.id ?? ""], item.modificationId);
        const koeff = qatorKoeffi(birliklar, item.birlikId);
        // Narx — tanlangan birlikdagi (1 korobka narxi), summa — asosiy birlikdagi miqdor bo'yicha.
        const narx = modifikatsiyaNarxi(mod);
        return { item, qoldiq, mod, birliklar, koeff, narx: narx * koeff, summa: narx * asosiyBirlikdagiMiqdor(Number(item.quantity || 0), koeff) };
      }),
    [items, qoldiqlar, store.modifikatsiyalar, tovarBirliklari]
  );
  const jami = qatorMalumotlari.reduce((summa, qator) => summa + qator.summa, 0);

  // "Umumiy birlik": hamma qatorga va keyin qo'shiladiganlarga bir yo'la (shu birligi bor tovarlarga).
  const [umumiyBirlik, setUmumiyBirlik] = useState<string | null>(null);
  const [birlikXabari, setBirlikXabari] = useState("");
  const umumiyBirlikRef = useRef<string | null>(null);
  const umumiyVariantlar = umumiyBirlikVariantlari(items.filter((item) => item.modificationId).map(qatorBirliklari));
  const { t: tb } = useTranslation("ombor_kichik");

  function umumiyBirlikniTanlash(unitId: string) {
    setUmumiyBirlik(unitId);
    umumiyBirlikRef.current = unitId;
    // Natija joriy qatorlardan darhol hisoblanadi (xabardagi son to'g'ri chiqishi uchun — updater funksiyasi keyinroq ishlaydi).
    let qolgan = 0;
    const kutilayotgan: Qator[] = [];
    const yangi = items.map((item) => {
      if (!item.modificationId) return item;
      if (!unitId) return item.birlikId ? { ...item, birlikId: "" } : item;
      if (!qatorBirliklari(item)) {
        kutilayotgan.push(item);
        return item;
      }
      const birlik = umumiyBirlikTovarda(qatorBirliklari(item), unitId);
      if (!birlik) {
        qolgan += 1;
        return item;
      }
      return item.birlikId === birlik.unitId ? item : { ...item, birlikId: birlik.unitId };
    });
    setItems(yangi);
    kutilayotgan.forEach((item) => umumiyniQollash(item.id, item.modificationId));
    fx.tozala(...items.map((_, index) => `items.${index}.quantity`));
    const nom = umumiyVariantlar.find((variant) => variant.unitId === unitId)?.nom ?? "";
    setBirlikXabari(unitId && qolgan > 0 ? tb("hujjatBirligi.umumiy.skipped", { count: qolgan, unit: nom }) : "");
  }

  // Yangi tanlangan mahsulot: umumiy birlik tanlangan bo'lsa, tovar birliklari yuklangach qatorga qo'yiladi (shu birligi bo'lsa).
  function umumiyniQollash(qatorId: string, modificationId: string) {
    const unitId = umumiyBirlikRef.current;
    const productId = qatorTovari(modificationId);
    if (!unitId || !productId) return;
    void tovarBirliklariniOlish(productId).then((birliklar) => {
      const birlik = umumiyBirlikTovarda(variantBirliklari(birliklar, modificationId), unitId);
      if (!birlik || umumiyBirlikRef.current !== unitId) return;
      setItems((oldingi) => oldingi.map((item) => (item.id === qatorId && item.modificationId === modificationId && !item.birlikId ? { ...item, birlikId: birlik.unitId } : item)));
    });
  }

  // Klaviatura bilan tez kiritish: keyingi fokus (mahsulot ro'yxati yoki miqdor maydoni).
  const { t: tk } = useTranslation("ombor_kichik");
  const [fokus, setFokus] = useState<{ qatorId: string; maydon: "mahsulot" | "miqdor"; n: number } | null>(null);
  const fokusNavbati = useRef(0);
  const qatorlarRef = useRef<HTMLTableSectionElement | null>(null);

  // Mahsulot ro'yxatini ochishni MahsulotTanlov o'zi bajaradi (`ochishSorovi`); miqdor maydoniga fokusni shu yerda beramiz.
  useEffect(() => {
    if (!fokus) return;
    if (fokus.maydon === "miqdor") {
      const maydon = qatorlarRef.current?.querySelector<HTMLInputElement>(`input[data-kochirish-miqdor="${fokus.qatorId}"]`);
      maydon?.focus();
      maydon?.select();
    }
    setFokus(null);
  }, [fokus]);

  async function manbaTanlash(id: string) {
    setSource(id);
    setDest((oldingi) => (oldingi === id ? "" : oldingi));
    setItems([yangiQator()]);
    setXato("");
    fx.ornat({});
    if (id) await store.qoldiqlarniYuklash(id);
  }

  function qatorniYangilash(id: string, data: Partial<Qator>) {
    const index = items.findIndex((item) => item.id === id);
    if (index >= 0) fx.tozala(...Object.keys(data).map((maydon) => `items.${index}.${maydon}`));
    setItems((oldingi) => oldingi.map((item) => (item.id === id ? { ...item, ...data } : item)));
  }

  function fokusSoralish(qatorId: string, maydon: "mahsulot" | "miqdor") {
    fokusNavbati.current += 1;
    setFokus({ qatorId, maydon, n: fokusNavbati.current });
  }

  // Tanlash ro'yxati: manba ombordagi mahsulotlar; boshqa qatorda tanlangani ko'rinadi, lekin tanlab bo'lmaydi (takror yo'q).
  function mahsulotVariantlari(qatorId: string): MahsulotVarianti[] {
    return qoldiqlar.map((variant) => ({
      id: variant.modificationId,
      modification: variant.modification,
      disabled: items.some((qator) => qator.id !== qatorId && qator.modificationId === variant.modificationId),
    }));
  }

  // Miqdorda Enter: keyingi qatorga o'tadi. Keyingi qator yo'q bo'lsa va joriy qatorda mahsulot bor bo'lsa,
  // yangi qator qo'shiladi va uning mahsulot ro'yxati ochiladi.
  function keyingiQatorgaOtish(qatorId: string) {
    const index = items.findIndex((item) => item.id === qatorId);
    const joriy = items[index];
    if (!joriy?.modificationId || !(joriy.quantity > 0)) return;
    const keyingi = items[index + 1];
    if (keyingi) {
      fokusSoralish(keyingi.id, keyingi.modificationId ? "miqdor" : "mahsulot");
      return;
    }
    const yangi = yangiQator();
    fx.tozala("items");
    setItems((oldingi) => [...oldingi, yangi]);
    fokusSoralish(yangi.id, "mahsulot");
  }

  // Shtrix-kod (yoki artikul) to'liq mos kelsa mahsulot qo'shiladi; qator bor bo'lsa miqdori 1 taga oshadi (qoldiqdan oshmaydi).
  function kodniQoshish(kod: string): SkanNatijasi {
    if (!sourceWarehouseId) return { xato: true, matn: tk("shtrixKod.pickWarehouse") };
    const mos = kodBilanTopish(qoldiqlar, kod, (qoldiq) => qoldiq.modification);
    if (mos.length === 0) return { xato: true, matn: tk("shtrixKod.notFound") };
    if (mos.length > 1) return { xato: true, matn: tk("shtrixKod.ambiguous") };
    const qoldiq = mos[0];
    const nom = modificationNomi(qoldiq.modification);
    const mavjud = qoldiqMiqdori(qoldiq);
    if (!canSellNegative && !(mavjud > 0)) return { xato: true, matn: tk("shtrixKod.outOfStock", { name: nom }) };
    const bor = items.find((item) => item.modificationId === qoldiq.modificationId);
    if (bor) {
      // Miqdor qator birligida oshadi (korobkali qatorda +1 korobka); qoldiq asosiy birlikda solishtiriladi.
      const yangiMiqdor = Number(bor.quantity || 0) + 1;
      const koeff = qatorKoeffi(qatorBirliklari(bor), bor.birlikId);
      if (!canSellNegative && asosiyBirlikdagiMiqdor(yangiMiqdor, koeff) > mavjud) return { xato: true, matn: tk("shtrixKod.notEnough", { name: nom, available: mavjud }) };
      qatorniYangilash(bor.id, { quantity: yangiMiqdor });
      return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: yangiMiqdor }) };
    }
    const bosh = items.find((item) => !item.modificationId);
    if (bosh) {
      qatorniYangilash(bosh.id, { modificationId: qoldiq.modificationId, birlikId: "" });
      umumiyniQollash(bosh.id, qoldiq.modificationId);
      return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: bosh.quantity || 1 }) };
    }
    fx.tozala("items");
    const yangi = { ...yangiQator(), modificationId: qoldiq.modificationId };
    setItems((oldingi) => [...oldingi, yangi]);
    umumiyniQollash(yangi.id, qoldiq.modificationId);
    return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: 1 }) };
  }

  function tekshirish() {
    if (!sourceWarehouseId || !destWarehouseId) return "kochirishYaratishModal.errors.warehousesRequired";
    if (sourceWarehouseId === destWarehouseId) return "kochirishYaratishModal.errors.sameWarehouse";
    if (!items.length || items.some((item) => !item.modificationId || !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      return "kochirishYaratishModal.errors.rowsInvalid";
    }
    if (new Set(items.map((item) => item.modificationId)).size !== items.length) {
      return "kochirishYaratishModal.errors.duplicateProduct";
    }
    if (items.some((item) => !birlikMiqdoriYaroqli(qatorBirligi(qatorBirliklari(item), item.birlikId), item.quantity))) return "hujjatBirligi.notWhole";
    const ortiqcha = items.some((item) => {
      const qoldiq = qoldiqlar.find((qator) => qator.modificationId === item.modificationId);
      return !qoldiq || asosiyMiqdori(item) > qoldiqMiqdori(qoldiq);
    });
    if (!canSellNegative && ortiqcha) return "kochirishYaratishModal.errors.exceedsStock";
    return "";
  }

  // Tekshiruv xatosi qaysi maydon(lar)ga tegishli: shu maydonlar qizil, matn ostida (qoidalar va matnlar tekshirish() bilan bir xil).
  function tekshiruvMaydonlari(kalit: string): Record<string, string> {
    const matn = t(kalit);
    const maydonlar: Record<string, string> = {};
    if (kalit === "hujjatBirligi.notWhole") {
      items.forEach((item, index) => {
        const birlik = qatorBirligi(qatorBirliklari(item), item.birlikId);
        if (!birlikMiqdoriYaroqli(birlik, item.quantity)) maydonlar[`items.${index}.quantity`] = tb("hujjatBirligi.notWhole", { unit: birlikNomi(birlik) });
      });
      return maydonlar;
    }
    if (kalit === "kochirishYaratishModal.errors.warehousesRequired") {
      if (!sourceWarehouseId) maydonlar.sourceWarehouseId = matn;
      if (!destWarehouseId) maydonlar.destWarehouseId = matn;
    } else if (kalit === "kochirishYaratishModal.errors.sameWarehouse") {
      maydonlar.destWarehouseId = matn;
    } else if (kalit === "kochirishYaratishModal.errors.rowsInvalid") {
      items.forEach((item, index) => {
        if (!item.modificationId) maydonlar[`items.${index}.modificationId`] = matn;
        if (!Number.isFinite(item.quantity) || item.quantity <= 0) maydonlar[`items.${index}.quantity`] = matn;
      });
    } else if (kalit === "kochirishYaratishModal.errors.duplicateProduct") {
      items.forEach((item, index) => {
        if (items.findIndex((qator) => qator.modificationId === item.modificationId) !== index) maydonlar[`items.${index}.modificationId`] = matn;
      });
    } else if (kalit === "kochirishYaratishModal.errors.exceedsStock") {
      items.forEach((item, index) => {
        const qoldiq = qoldiqlar.find((qator) => qator.modificationId === item.modificationId);
        if (!qoldiq) maydonlar[`items.${index}.modificationId`] = matn;
        else if (asosiyMiqdori(item) > qoldiqMiqdori(qoldiq)) maydonlar[`items.${index}.quantity`] = matn;
      });
    }
    return maydonlar;
  }

  async function saqlashVaYopish(send = false) {
    const validatsiya = tekshirish();
    if (validatsiya) {
      // Butun son xatosi faqat maydonning o'zida (umumiy matn tepada takrorlanmaydi).
      setXato(validatsiya === "hujjatBirligi.notWhole" ? "" : validatsiya);
      fx.ornat(tekshiruvMaydonlari(validatsiya));
      return;
    }
    setXato("");
    fx.ornat({});
    setJonatilmoqda(send);
    const hujjat = await fx.kuzat(() => store.kochirishYaratish({
      ...yangiHujjatSanasi(hujjatSanasi),
      sourceWarehouseId,
      destWarehouseId,
      responsibleId: responsibleId || undefined,
      note: note.trim() || undefined,
      // Birlikda kiritilgan qator `unitId` bilan: miqdor shu birlikda, ombordan quantity × koeffitsient chiqadi.
      items: items.map((item) => ({ modificationId: item.modificationId, quantity: item.quantity, ...unitIdQismi(qatorBirliklari(item), item.birlikId) })),
    }));
    if (!hujjat) {
      setJonatilmoqda(false);
      return;
    }
    if (send) {
      const jonatildi = await store.kochirishJonatish(hujjat.id);
      setJonatilmoqda(false);
      if (!jonatildi) {
        onClose();
        return;
      }
    }
    onClose();
  }

  return (
    <AppModal onClose={onClose} ozgarishBor={ozgarishBor} className="items-start justify-start overflow-hidden bg-slate-950/60 p-0 py-4 pl-[92px] pr-4 backdrop-blur-[3px]">
      <div className="relative h-[calc(100dvh-32px)] w-full">
        <aside className="absolute -left-[58px] top-6 z-30 flex flex-col items-center gap-3">
          <button type="button" data-modal-yopish onClick={onClose} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-xl ring-1 ring-white/80" aria-label={t("kochirishYaratishModal.closeAria")}>
            <X size={21} />
          </button>
          <button type="button" onClick={() => window.print()} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-lg ring-1 ring-orange-100" aria-label={t("kochirishYaratishModal.printAria")}>
            <Printer size={18} />
          </button>
        </aside>

        <div className="flex h-full flex-col overflow-hidden rounded-l-[44px] rounded-r-[36px] border border-orange-100 bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#E8EEF7] shadow-[0_35px_110px_rgba(15,23,42,.42)]">
          <header className="flex min-h-[92px] shrink-0 items-center gap-4 border-b border-orange-100 bg-[#F8FAFC]/95 px-8 py-4 relative isolate shisha-xira-xl">
            <div className="flex items-center gap-4">
              <h2 className="text-3xl font-black tracking-tight text-slate-950 sm:text-[38px]">{t("kochirishYaratishModal.title")}</h2>
              <Copy size={19} className="text-slate-300" />
              <span className="rounded-full bg-orange-50 px-4 py-1.5 text-xs font-black uppercase text-[#2563EB]">{t("kochirishYaratishModal.badge")}</span>
            </div>
          </header>

          <div className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto p-6 sm:p-8">
            <div className="grid gap-6 xl:grid-cols-2">
              <section className="rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                <h3 className="border-b border-orange-100 pb-4 text-base font-black uppercase text-slate-600">{t("kochirishYaratishModal.sections.about")}</h3>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <XatoliMaydon xato={fx.xato("sourceWarehouseId")}>
                  <label className="grid gap-2 text-sm font-bold text-slate-400">
                    {t("kochirishYaratishModal.fields.sourceWarehouse")}
                    <AppSelect value={sourceWarehouseId} onChange={(event) => void manbaTanlash(event.target.value)} className="input text-slate-700">
                      <option value="">{t("kochirishYaratishModal.fields.sourceWarehousePlaceholder")}</option>
                      {store.omborlar.map((ombor) => <option key={ombor.id} value={ombor.id}>{ombor.name}</option>)}
                    </AppSelect>
                  </label>
                  </XatoliMaydon>
                  <XatoliMaydon xato={fx.xato("destWarehouseId")}>
                  <label className="grid gap-2 text-sm font-bold text-slate-400">
                    {t("kochirishYaratishModal.fields.destWarehouse")}
                    <AppSelect value={destWarehouseId} onChange={(event) => { fx.tozala("destWarehouseId"); setDest(event.target.value); }} className="input text-slate-700">
                      <option value="">{t("kochirishYaratishModal.fields.destWarehousePlaceholder")}</option>
                      {store.omborlar.filter((ombor) => ombor.id !== sourceWarehouseId).map((ombor) => <option key={ombor.id} value={ombor.id}>{ombor.name}</option>)}
                    </AppSelect>
                  </label>
                  </XatoliMaydon>
                  <XatoliMaydon xato={fx.xato("date")} className="sm:col-span-2">
                  <label className="grid gap-2 text-sm font-bold text-slate-400 sm:col-span-2">
                    {t("kochirishYaratishModal.fields.createdDate")}
                    <HujjatSanasiMaydoni value={hujjatSanasi} onChange={(kun) => { fx.tozala("date"); setHujjatSanasi(kun); }} className="input text-slate-700" aria-label={t("kochirishYaratishModal.fields.createdDate")} />
                  </label>
                  </XatoliMaydon>
                  <XatoliMaydon xato={fx.xato("responsibleId")} className="sm:col-span-2">
                  <label className="grid gap-2 text-sm font-bold text-slate-400 sm:col-span-2">
                    {t("kochirishYaratishModal.fields.responsible")}
                    <AppSelect value={responsibleId} onChange={(event) => { fx.tozala("responsibleId"); setResponsible(event.target.value); }} className="input text-slate-700">
                      <option value="">{t("kochirishYaratishModal.fields.responsiblePlaceholder")}</option>
                      {store.xodimlar.map((xodim) => <option key={xodim.id} value={xodim.id}>{shaxsNomi(xodim)}</option>)}
                    </AppSelect>
                  </label>
                  </XatoliMaydon>
                </div>
              </section>

              <div className="space-y-6">
                <section className="rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-2 border-b border-orange-100 pb-4"><MessageSquare size={18} className="text-[#2563EB]" /><h3 className="font-black uppercase text-slate-600">{t("kochirishYaratishModal.sections.comment")}</h3></div>
                  <XatoliMaydon xato={fx.xato("note")}>
                  <textarea value={note} onChange={(event) => { fx.tozala("note"); setNote(event.target.value); }} rows={4} className="mt-5 w-full resize-none rounded-2xl border border-slate-200 p-4 font-semibold outline-none transition-colors focus:border-orange-300 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70" placeholder={t("kochirishYaratishModal.fields.commentPlaceholder")} />
                  </XatoliMaydon>
                </section>
                <section className="rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex items-center gap-2 border-b border-orange-100 pb-4"><Clock3 size={18} className="text-[#2563EB]" /><h3 className="font-black uppercase text-slate-600">{t("kochirishYaratishModal.sections.history")}</h3></div>
                  <div className="mt-5 flex gap-3"><span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#2563EB]" /><div><p className="font-black text-slate-700">{t("kochirishYaratishModal.history.draftCreated")}</p><p className="text-sm font-bold text-slate-400">{hozirgiVaqt()}</p></div></div>
                </section>
              </div>
            </div>

            <section className="mt-6 rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-100 pb-4">
                <h3 className="font-black uppercase text-slate-600">{t("kochirishYaratishModal.sections.items")}</h3>
                <button type="button" onClick={() => { fx.tozala("items"); setItems((oldingi) => [...oldingi, yangiQator()]); }} disabled={!sourceWarehouseId} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#2563EB] px-5 text-sm font-black uppercase text-white shadow-lg shadow-orange-100 disabled:opacity-40">
                  <Plus size={17} /> {t("kochirishYaratishModal.items.addRow")}
                </button>
              </div>

              <div className="mt-5">
                <ShtrixKodMaydoni onSkan={kodniQoshish} inputClassName="input" />
              </div>
              <UmumiyBirlikPaneli className="mt-4" variantlar={umumiyVariantlar} tanlangan={umumiyBirlik} onTanlash={umumiyBirlikniTanlash} xabar={birlikXabari} />

              <div className="mt-5 overflow-x-auto rounded-2xl border border-orange-100">
                <SmartTable tableId="Ombor/KochirishYaratishModal/table-1" replaceColumnControls><table className="w-full min-w-[1300px] table-fixed text-left text-sm">
                  <thead className="bg-[#F8FAFC] text-xs font-black uppercase text-slate-500">
                    <tr><th data-column-id="h1" className="w-12 px-3 py-4">{t("kochirishYaratishModal.items.columns.number")}</th><th data-column-id="h2" className="w-[310px] px-3 py-4">{t("kochirishYaratishModal.items.columns.product")}</th><th data-column-id="h3" className="w-44 px-3 py-4">{t("kochirishYaratishModal.items.columns.barcode")}</th><th data-column-id="h4" className="w-36 px-3 py-4">{t("kochirishYaratishModal.items.columns.price")}</th><th data-column-id="h5" className="w-36 px-3 py-4">{t("kochirishYaratishModal.items.columns.quantity")}</th><th data-column-id="birlik" className="w-44 px-3 py-4">{tb("hujjatBirligi.label")}</th><th data-column-id="h6" className="w-44 px-3 py-4">{t("kochirishYaratishModal.items.columns.stockAtWarehouse")}</th><th data-column-id="h7" className="w-40 px-3 py-4">{t("kochirishYaratishModal.items.columns.amount")}</th><th data-column-id="h8" className="w-16 px-3 py-4"><Package size={16} /></th></tr>
                  </thead>
                  <tbody ref={qatorlarRef} className="divide-y divide-orange-100">
                    {qatorMalumotlari.map(({ item, qoldiq, mod, birliklar, koeff, narx, summa }, index) => (
                      <tr key={item.id}>
                        <td className="px-3 py-3 font-bold text-slate-400"><span className="flex items-center gap-1"><GripVertical size={14} className="text-slate-300" />{index + 1}</span></td>
                        <td className="px-3 py-3"><XatoliMaydon xato={fx.xato(`items.${index}.modificationId`)}><MahsulotTanlov value={item.modificationId} variantlar={mahsulotVariantlari(item.id)} disabled={!sourceWarehouseId} onChange={(id) => { qatorniYangilash(item.id, { modificationId: id, birlikId: "" }); umumiyniQollash(item.id, id); fokusSoralish(item.id, "miqdor"); }} placeholder={sourceWarehouseId ? t("kochirishYaratishModal.items.selectProduct") : t("kochirishYaratishModal.items.selectWarehouseFirst")} className="input" tanlanganNomi={mod ? modificationNomi(mod) : undefined} ochishSorovi={fokus?.maydon === "mahsulot" && fokus.qatorId === item.id ? fokus.n : 0} /></XatoliMaydon></td>
                        <td className="px-3 py-3"><span className="flex h-12 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-slate-500"><Barcode size={16} />{mod?.barcode ?? "—"}</span></td>
                        <td className="px-3 py-3 font-black text-slate-700">{pul(narx)}</td>
                        <td className="px-3 py-3"><XatoliMaydon xato={fx.xato(`items.${index}.quantity`)}><label className="relative block"><input type="number" min={koeff === 1 ? "0.001" : "1"} max={canSellNegative ? undefined : qoldiq ? qoldiqMiqdori(qoldiq) / koeff : undefined} step={koeff === 1 ? "0.001" : "1"} value={item.quantity} data-kochirish-miqdor={item.id} onChange={(event) => qatorniYangilash(item.id, { quantity: Number(event.target.value) })} onKeyDown={(event) => { if (event.key !== "Enter" || event.nativeEvent.isComposing) return; event.preventDefault(); keyingiQatorgaOtish(item.id); }} className="input pr-12" /><span className="pointer-events-none absolute right-3 top-1/2 max-w-[44px] -translate-y-1/2 truncate text-xs font-bold text-slate-400">{birlikNomi(qatorBirligi(birliklar, item.birlikId) ?? birliklar?.find((birlik) => birlik.asosiy)) || t("kochirishYaratishModal.items.unit")}</span></label><AsosiyEkvivalent className="mt-1" birliklar={birliklar} birlikId={item.birlikId} miqdor={Number(item.quantity || 0)} /></XatoliMaydon></td>
                        <td className="px-3 py-3"><QatorBirligiTanlovi birliklar={birliklar} value={item.birlikId} disabled={!item.modificationId} ariaLabel={`${tb("hujjatBirligi.label")} ${index + 1}`} onChange={(birlikId) => { qatorniYangilash(item.id, { birlikId }); fx.tozala(`items.${index}.quantity`); }} /></td>
                        <td className="px-3 py-3"><p className="font-black text-slate-700">{qoldiq ? qoldiqMiqdori(qoldiq) : 0} <span className="text-xs font-bold text-slate-400">{birlikNomi(birliklar?.find((birlik) => birlik.asosiy))}</span></p><p className="text-xs font-bold text-slate-400">{store.omborlar.find((ombor) => ombor.id === sourceWarehouseId)?.name ?? "—"}</p></td>
                        <td className="px-3 py-3 font-black text-emerald-600">{pul(summa)}</td>
                        <td className="px-3 py-3"><button type="button" onClick={() => { fx.tozala("items"); setItems((oldingi) => oldingi.filter((qator) => qator.id !== item.id)); }} disabled={items.length === 1} className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500 disabled:opacity-30" aria-label={t("kochirishYaratishModal.items.removeRowAria")}><Trash2 size={16} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table></SmartTable>
              </div>
              <div className="mt-5 flex justify-end"><div className="text-right"><p className="text-xs font-black uppercase text-slate-400">{t("kochirishYaratishModal.items.total")}</p><p className="mt-1 text-2xl font-black text-slate-950">{pul(jami)}</p></div></div>
            </section>

            {(fx.tepadagi || (!fx.bor && (xato || store.xatolik))) && <p className="mt-5 rounded-2xl bg-red-50 px-5 py-4 text-sm font-bold text-red-600">{fx.tepadagi || (xato ? t(xato) : store.xatolik)}</p>}
          </div>

          <footer className="flex shrink-0 justify-end gap-3 border-t border-orange-100 bg-[#F8FAFC]/95 px-8 py-4 relative isolate shisha-xira-xl">
            <button type="button" data-modal-yopish onClick={onClose} disabled={store.amalBajarilmoqda} className="h-12 rounded-2xl bg-slate-100 px-7 font-black text-slate-600 disabled:opacity-50">{t("kochirishYaratishModal.footer.cancel")}</button>
            <button type="button" onClick={() => void saqlashVaYopish(false)} disabled={store.amalBajarilmoqda} className="inline-flex h-12 items-center gap-2 rounded-2xl border border-orange-300 bg-white px-7 font-black text-[#2563EB] disabled:opacity-50">{store.amalBajarilmoqda && !jonatilmoqda ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />} {t("kochirishYaratishModal.footer.save")}</button>
            <button type="button" onClick={() => void saqlashVaYopish(true)} disabled={store.amalBajarilmoqda} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#2563EB] px-7 font-black text-white shadow-lg shadow-orange-100 disabled:opacity-50">{store.amalBajarilmoqda && jonatilmoqda ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />} {t("kochirishYaratishModal.footer.saveAndSend")}</button>
          </footer>
        </div>
      </div>
    </AppModal>
  );
}
