import HisobotHavolasi from "@/Components/common/HisobotHavolasi";
import type { HujjatQatoriTanlovi, HujjatHisobotManbasi } from "@/lib/hujjatQatoriTanlovi";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import AppSelect from "@/Components/ui/AppSelect";
import SummaMaydoni from "@/Components/common/SummaMaydoni";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  Ban,
  Edit3,
  FileText,
  LoaderCircle,
  Package,
  PackageCheck,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import AppModal from "@/Components/common/AppModal";
import XatoliMaydon, { MaydonXatosi } from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import HujjatOchirish from "@/Components/common/HujjatOchirish";
import HujjatSanasiMaydoni, { KiritilganBelgisi } from "@/Components/common/HujjatSanasi";
import { tahrirSanasi, toshkentKuni } from "@/lib/hujjatSanasi";
import { qoralamaQatorlari } from "@/lib/inventarizatsiyaKorobka";
import { tovarBirliklariniYangilash } from "@/hooks/useTovarBirliklari";
import { variantBirliklari } from "@/lib/kopBirlik";
import { useHujjatniBekorQilishMumkinmi } from "@/hooks/useHujjatniOchirishMumkinmi";
import { useOmborStore } from "@/store/omborStore";
import InventoryDocumentActivity from "./InventoryDocumentActivity";
import InventarizatsiyaKorinish from "./InventarizatsiyaKorinish";
import { kirimYetkazibBeruvchiNomi } from "@/lib/kirimYetkazibBeruvchi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { inventarizatsiyaTahririMumkin } from "@/lib/inventarizatsiyaTahriri";
import { inventarizatsiyaImportiMumkin } from "@/lib/roles";
import InventarizatsiyaImportOynasi, { InventarizatsiyaShablonTugmasi } from "./InventarizatsiyaImporti";
import MahsulotTanlov, { type MahsulotVarianti } from "./MahsulotTanlov";
import type { InventoryDocumentType } from "@/types/inventoryDocuments";
import type {
  ChiqimHujjati,
  ChiqimSababi,
  InventarizatsiyaHujjati,
  InventarizatsiyaTuri,
  KirimHujjati,
  KochirishHujjati,
} from "@/types/ombor";
import {
  holat,
  hujjatRaqami,
  modificationNomi,
  pul,
  sana,
} from "./omborYordamchilari";
import KeyingiSanoqHavolasi from "./KeyingiSanoqHavolasi";

export type InventoryHujjatTuri =
  | "kirim"
  | "chiqim"
  | "kochirish"
  | "inventarizatsiya";

type Props = {
  tur: InventoryHujjatTuri;
  ajratilganQator?: HujjatQatoriTanlovi;
  hisobotManbasi?: HujjatHisobotManbasi;
  id: string;
  onClose: () => void;
  onTasdiqlanganTahrir?: (hujjat: InventarizatsiyaHujjati) => void | Promise<void>;
  // Qoralama inventarizatsiyani yaratish oynasining o'zida tahrirlash (skaner, tizim qoldig'i, farq, korobkada sanash bilan).
  // Berilmasa (masalan, hisobotdan ochilganda) — shu oynadagi oddiy forma.
  onQoralamaTahrir?: (hujjat: InventarizatsiyaHujjati) => void | Promise<void>;
  // Qatorsiz qoralama yaratib "Excel'dan yuklash" bosilganda: oyna ochilishi bilan yuklash oynasi ham ochiladi.
  importniOchish?: boolean;
};

type Hujjat =
  | KirimHujjati
  | ChiqimHujjati
  | KochirishHujjati
  | InventarizatsiyaHujjati;

type Qator = {
  modificationId: string;
  quantity: number;
  price: number;
};

const documentTypes: Record<InventoryHujjatTuri, InventoryDocumentType> = {
  kirim: "PURCHASE", chiqim: "WRITE_OFF", kochirish: "TRANSFER", inventarizatsiya: "STOCK_TAKE",
};

const chiqimSabablari: ChiqimSababi[] = ["DAMAGE", "EXPIRY", "THEFT", "OTHER"];

// Tahrirda server xatosi qaysi maydonga tegishli (kalit — PATCH tanasidagi backend nomi).
const HUJJAT_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  date: { maydonlar: ["date"], kodlar: ["period_closed", "date_in_future"] },
  supplierId: { maydonlar: ["supplierId"], kodlar: ["supplier"], sozlar: ["yetkazib beruvchi", "поставщик"] },
  sourceWarehouseId: { maydonlar: ["sourceWarehouseId"], kodlar: ["source"], sozlar: ["manba ombor", "склад-источник", "исходн"] },
  destWarehouseId: { maydonlar: ["destWarehouseId"], kodlar: ["dest"], sozlar: ["qabul qiluvchi ombor", "склад назначения", "склад-получател"] },
  warehouseId: { maydonlar: ["warehouseId"], kodlar: ["warehouse"] },
  reason: { maydonlar: ["reason"] },
  type: { maydonlar: ["type"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["responsible"] },
  note: { maydonlar: ["note"] },
};

function hujjatHolati(hujjat: Hujjat | null) {
  return String(hujjat?.status ?? "DRAFT").toUpperCase();
}

export default function InventoryHujjatModal({ tur, id, onClose, onTasdiqlanganTahrir, onQoralamaTahrir, ajratilganQator, hisobotManbasi, importniOchish = false }: Props) {
  const profil = useAuthProfileStore(state => state.profil);
  // Inventarizatsiya qoralamasini Excel'dan to'ldirish oynasi (InventarizatsiyaImporti).
  const [importOchiq, setImportOchiq] = useState(importniOchish);
  const bekorMumkin = useHujjatniBekorQilishMumkinmi("ombor");
  const { t } = useTranslation("ombor_hujjat");
  const store = useOmborStore();
  const kirimOlish = useOmborStore((state) => state.kirimOlish);
  const chiqimOlish = useOmborStore((state) => state.chiqimOlish);
  const kochirishOlish = useOmborStore((state) => state.kochirishOlish);
  const inventarizatsiyaOlish = useOmborStore(
    (state) => state.inventarizatsiyaOlish
  );
  const xatolikniTozalash = useOmborStore(
    (state) => state.xatolikniTozalash
  );
  const [hujjat, setHujjat] = useState<Hujjat | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [tahrir, setTahrir] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [sourceWarehouseId, setSourceWarehouseId] = useState("");
  const [destWarehouseId, setDestWarehouseId] = useState("");
  const [responsibleId, setResponsibleId] = useState("");
  // Hujjat sanasi (kun): tahrirda o'zgargan bo'lsagina PATCH `date` yuboriladi.
  const [hujjatSanasi, setHujjatSanasi] = useState("");
  const [boshlangichSana, setBoshlangichSana] = useState("");
  const [reason, setReason] = useState<ChiqimSababi>("OTHER");
  const [stockTakeType, setStockTakeType] =
    useState<InventarizatsiyaTuri>("FULL");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<Qator[]>([]);
  const [validatsiyaXatosi, setValidatsiyaXatosi] = useState("");
  const fx = useMaydonXatolari(HUJJAT_XATO_QOIDALARI);
  // Klaviatura bilan tez kiritish: keyingi fokus (mahsulot ro'yxati, miqdor yoki tannarx maydoni).
  const [fokus, setFokus] = useState<{ qator: number; maydon: "mahsulot" | "miqdor" | "narx"; n: number } | null>(null);
  const fokusNavbati = useRef(0);
  const qatorlarRef = useRef<HTMLDivElement | null>(null);
  const mahsulotVariantlari = useMemo<MahsulotVarianti[]>(
    () => store.modifikatsiyalar.map((modification) => ({ id: modification.id, modification })),
    [store.modifikatsiyalar]
  );

  // Mahsulot ro'yxatini ochishni MahsulotTanlov o'zi bajaradi (`ochishSorovi`); qolgan maydonlarga fokusni shu yerda beramiz.
  useEffect(() => {
    if (!fokus) return;
    if (fokus.maydon !== "mahsulot") {
      const maydon = qatorlarRef.current?.querySelector<HTMLInputElement>(
        `input[data-hujjat-${fokus.maydon}="${fokus.qator}"]`
      );
      maydon?.focus();
      maydon?.select();
    }
    setFokus(null);
  }, [fokus]);

  useEffect(() => {
    let faol = true;
    async function yuklash() {
      setYuklanmoqda(true);
      xatolikniTozalash();
      const item =
        tur === "kirim"
          ? await kirimOlish(id)
          : tur === "chiqim"
            ? await chiqimOlish(id)
            : tur === "kochirish"
              ? await kochirishOlish(id)
              : await inventarizatsiyaOlish(id);
      if (!faol) return;
      setHujjat(item);
      setYuklanmoqda(false);
    }
    void yuklash();
    return () => {
      faol = false;
    };
  }, [
    chiqimOlish,
    id,
    inventarizatsiyaOlish,
    kirimOlish,
    kochirishOlish,
    tur,
    xatolikniTozalash,
  ]);

  function formaniToldirish(item: Hujjat) {
    const kun = toshkentKuni(item.date ?? item.createdAt);
    setHujjatSanasi(kun);
    setBoshlangichSana(kun);
    setResponsibleId(item.responsibleId ?? "");
    setNote(item.note ?? "");

    if (tur === "kirim") {
      const kirim = item as KirimHujjati;
      setSupplierId(kirim.supplierId);
      setWarehouseId(kirim.warehouseId);
      setItems(
        (kirim.items ?? []).map((qator) => ({
          modificationId: qator.modificationId,
          quantity: Number(qator.quantity),
          price: Number(qator.price),
        }))
      );
    } else if (tur === "chiqim") {
      const chiqim = item as ChiqimHujjati;
      setWarehouseId(chiqim.warehouseId);
      setReason(chiqim.reason as ChiqimSababi);
      setItems(
        (chiqim.items ?? []).map((qator) => ({
          modificationId: qator.modificationId,
          quantity: Number(qator.quantity),
          price: 0,
        }))
      );
    } else if (tur === "kochirish") {
      const kochirish = item as KochirishHujjati;
      setSourceWarehouseId(kochirish.sourceWarehouseId);
      setDestWarehouseId(kochirish.destWarehouseId);
      setItems(
        (kochirish.items ?? []).map((qator) => ({
          modificationId: qator.modificationId,
          quantity: Number(qator.quantity),
          price: 0,
        }))
      );
    } else {
      const inventarizatsiya = item as InventarizatsiyaHujjati;
      setWarehouseId(inventarizatsiya.warehouseId);
      setStockTakeType(
        inventarizatsiya.type === "PARTIAL" ? "PARTIAL" : "FULL"
      );
      setItems(
        (inventarizatsiya.items ?? []).map((qator) => ({
          modificationId: qator.modificationId,
          quantity: Number(qator.actualQuantity),
          price: 0,
        }))
      );
    }
  }

  function tahrirlashniBoshlash() {
    if (!hujjat) return;
    formaniToldirish(hujjat);
    store.xatolikniTozalash();
    setValidatsiyaXatosi("");
    fx.ornat({});
    setTahrir(true);
  }

  const jami = useMemo(
    () =>
      items.reduce(
        (summa, item) => summa + Number(item.quantity) * Number(item.price),
        0
      ),
    [items]
  );

  const korishJami = useMemo(() => {
    if (!hujjat) return undefined;
    const summaMaydonlari = hujjat as Hujjat & {
      total?: number | string;
      totalAmount?: number | string;
    };
    const backendSummasi = summaMaydonlari.totalAmount ?? summaMaydonlari.total;
    if (backendSummasi != null && Number.isFinite(Number(backendSummasi))) {
      return Number(backendSummasi);
    }
    if (tur !== "kirim" || !hujjat.items?.length) return undefined;
    return (hujjat as KirimHujjati).items?.reduce(
      (summa, item) => summa + Number(item.quantity || 0) * Number(item.price || 0),
      0
    );
  }, [hujjat, tur]);

  async function saqlash() {
    if (!hujjat) return;
    setValidatsiyaXatosi("");
    const yaroqsizQator = items.some(
      (item) =>
        !item.modificationId ||
        !Number.isFinite(Number(item.quantity)) ||
        (tur === "inventarizatsiya" ? Number(item.quantity) < 0 : Number(item.quantity) <= 0) ||
        (tur === "kirim" && (!Number.isFinite(Number(item.price)) || Number(item.price) < 0))
    );
    // Majburiy maydonlar (avval jim to'xtardi): endi maydon ostida ko'rsatiladi; qatorlar xatosi qaysi qatorda ekanini bildiradi.
    const maydonXatolari: Record<string, string> = {};
    if (tur === "kirim" && !supplierId) maydonXatolari.supplierId = t("errors.supplierRequired");
    if (tur !== "kochirish" && !warehouseId) maydonXatolari.warehouseId = t("errors.warehouseRequired");
    if (tur === "kochirish" && !sourceWarehouseId) maydonXatolari.sourceWarehouseId = t("errors.sourceWarehouseRequired");
    if (tur === "kochirish" && !destWarehouseId) maydonXatolari.destWarehouseId = t("errors.destWarehouseRequired");
    else if (tur === "kochirish" && sourceWarehouseId === destWarehouseId) maydonXatolari.destWarehouseId = t("errors.sameWarehouse");
    if (items.length === 0 || yaroqsizQator) {
      const kalit = tur === "inventarizatsiya" ? "errors.invalidStockTakeQuantity" : "errors.invalidItems";
      const matn = t(kalit);
      if (items.length === 0) maydonXatolari.items = matn;
      items.forEach((item, index) => {
        const miqdor = Number(item.quantity);
        if (!item.modificationId) maydonXatolari[`items.${index}.modificationId`] = matn;
        if (!Number.isFinite(miqdor) || (tur === "inventarizatsiya" ? miqdor < 0 : miqdor <= 0)) maydonXatolari[`items.${index}.quantity`] = matn;
        if (tur === "kirim" && (!Number.isFinite(Number(item.price)) || Number(item.price) < 0)) maydonXatolari[`items.${index}.price`] = matn;
      });
      setValidatsiyaXatosi(kalit);
      fx.ornat(maydonXatolari);
      return;
    }
    if (Object.keys(maydonXatolari).length) {
      fx.ornat(maydonXatolari);
      return;
    }
    fx.ornat({});
    const tozaItems = items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      price: Number(item.price),
    }));

    let ok = false;
    if (tur === "kirim") {
      if (!supplierId || !warehouseId) return;
      ok = Boolean(await fx.kuzat(() => store.kirimYangilash(id, {
        ...tahrirSanasi(hujjatSanasi, boshlangichSana),
        supplierId,
        warehouseId,
        responsibleId: responsibleId || undefined,
        note,
        items: tozaItems.map(({ modificationId, quantity, price }) => ({
          modificationId,
          quantity,
          price,
        })),
      })));
    } else if (tur === "chiqim") {
      if (!warehouseId) return;
      ok = await fx.kuzat(() => store.chiqimYangilash(id, {
        ...tahrirSanasi(hujjatSanasi, boshlangichSana),
        warehouseId,
        reason,
        responsibleId: responsibleId || undefined,
        note,
        items: tozaItems.map(({ modificationId, quantity }) => ({
          modificationId,
          quantity,
        })),
      }));
    } else if (tur === "kochirish") {
      if (
        !sourceWarehouseId ||
        !destWarehouseId ||
        sourceWarehouseId === destWarehouseId
      )
        return;
      ok = await fx.kuzat(() => store.kochirishYangilash(id, {
        ...tahrirSanasi(hujjatSanasi, boshlangichSana),
        sourceWarehouseId,
        destWarehouseId,
        responsibleId: responsibleId || undefined,
        note,
        items: tozaItems.map(({ modificationId, quantity }) => ({
          modificationId,
          quantity,
        })),
      }));
    } else {
      if (!warehouseId) return;
      // Korobkali qatorlar: tovar birliklari serverdan yangidan olinadi — koeffitsienti o'zgarmagan qatorgina korobka bo'lib qayta ketadi.
      const aslQatorlar = (hujjat as InventarizatsiyaHujjati).items ?? [];
      const tovarIdsi = new Map(aslQatorlar.filter((qator) => qator.closedUnitId).map((qator) => {
        const mod = qator.modification ?? store.modifikatsiyalar.find((item) => item.id === qator.modificationId);
        return [qator.modificationId, mod?.productId ?? mod?.product?.id ?? store.modifikatsiyalar.find((item) => item.id === qator.modificationId)?.productId ?? ""] as const;
      }));
      const birliklar = tovarIdsi.size ? await tovarBirliklariniYangilash([...tovarIdsi.values()]) : {};
      const joriyKoeff = (modificationId: string, unitId: string) =>
        variantBirliklari(birliklar[tovarIdsi.get(modificationId) ?? ""] ?? [], modificationId).find((birlik) => !birlik.asosiy && birlik.unitId === unitId)?.koeff;
      ok = await fx.kuzat(() => store.inventarizatsiyaYangilash(id, {
        ...tahrirSanasi(hujjatSanasi, boshlangichSana),
        warehouseId,
        type: stockTakeType,
        responsibleId: responsibleId || undefined,
        note,
        // Miqdori o'zgarmagan korobkali qatorlar korobka ko'rinishida qoladi ("5 korobka + 3").
        items: qoralamaQatorlari(tozaItems, aslQatorlar, joriyKoeff),
      }));
    }

    if (!ok) return;
    const yangilangan =
      tur === "kirim"
        ? await store.kirimOlish(id)
        : tur === "chiqim"
          ? await store.chiqimOlish(id)
          : tur === "kochirish"
            ? await store.kochirishOlish(id)
            : await store.inventarizatsiyaOlish(id);
    setHujjat(yangilangan);
    setTahrir(false);
  }

  function qatorQoshish() {
    fx.tozala("items");
    setItems((oldingi) => [
      ...oldingi,
      { modificationId: "", quantity: 1, price: 0 },
    ]);
  }

  function fokusSoralish(qator: number, maydon: "mahsulot" | "miqdor" | "narx") {
    fokusNavbati.current += 1;
    setFokus({ qator, maydon, n: fokusNavbati.current });
  }

  // Qator oxirida Enter: keyingi qatorga o'tadi. Keyingi qator yo'q bo'lsa va joriy qatorda mahsulot bor bo'lsa,
  // yangi qator qo'shiladi va uning mahsulot ro'yxati ochiladi. Enter hech qachon hujjatni saqlamaydi.
  function keyingiQatorgaOtish(index: number) {
    const joriy = items[index];
    if (!joriy?.modificationId) return;
    const miqdor = Number(joriy.quantity);
    if (!Number.isFinite(miqdor) || (tur === "inventarizatsiya" ? miqdor < 0 : miqdor <= 0)) return;
    const keyingi = items[index + 1];
    if (keyingi) {
      fokusSoralish(index + 1, keyingi.modificationId ? "miqdor" : "mahsulot");
      return;
    }
    qatorQoshish();
    fokusSoralish(index + 1, "mahsulot");
  }

  function qatorniYangilash(index: number, data: Partial<Qator>) {
    // Inventarizatsiyada miqdor backendda `actualQuantity`.
    fx.tozala(...Object.keys(data).flatMap((maydon) => (maydon === "quantity" ? [`items.${index}.quantity`, `items.${index}.actualQuantity`] : [`items.${index}.${maydon}`])));
    setItems((oldingi) =>
      oldingi.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...data } : item
      )
    );
  }

  async function inventarizatsiyaniYakunlash() {
    if (tur !== "inventarizatsiya" || !hujjat || hujjatHolati(hujjat) !== "DRAFT") return;
    setValidatsiyaXatosi("");
    store.xatolikniTozalash();
    const ok = await store.inventarizatsiyaTasdiqlash(id);
    if (!ok) return;
    const yangilangan = await store.inventarizatsiyaOlish(id);
    if (yangilangan) setHujjat(yangilangan);
  }

  async function inventarizatsiyaniBekorQilish() {
    if (tur !== "inventarizatsiya" || !hujjat || hujjatHolati(hujjat) !== "CONFIRMED") return;
    if (!(await tasdiqSorash(t("confirm.cancelStockTake"))).rozi) return;
    setValidatsiyaXatosi("");
    store.xatolikniTozalash();
    const ok = await store.inventarizatsiyaBekorQilish(id);
    if (!ok) return;
    const yangilangan = await store.inventarizatsiyaOlish(id);
    if (yangilangan) setHujjat(yangilangan);
  }

  // Qayta tiklangach (CANCELLED -> DRAFT) hujjatni backenddagi yangi holati bilan almashtiramiz.
  async function inventarizatsiyaniQaytaYuklash() {
    const yangilangan = await store.inventarizatsiyaOlish(id);
    if (yangilangan) setHujjat(yangilangan);
  }

  async function kochirishHolatiniYangilash(amal: "send" | "receive" | "cancel") {
    if (tur !== "kochirish" || !hujjat) return;
    setValidatsiyaXatosi("");
    store.xatolikniTozalash();
    const ok =
      amal === "send"
        ? await store.kochirishJonatish(id)
        : amal === "receive"
          ? await store.kochirishQabulQilish(id)
          : await store.kochirishBekorQilish(id);
    if (!ok) return;
    const yangilangan = await store.kochirishOlish(id);
    if (yangilangan) setHujjat(yangilangan);
  }

  const qoralama = hujjatHolati(hujjat) === "DRAFT";
  const inventarizatsiyaAmallari = hujjat && tur === "inventarizatsiya" && !tahrir ? <>
    {onTasdiqlanganTahrir && inventarizatsiyaTahririMumkin(hujjat, profil?.role) && <button type="button" onClick={() => void onTasdiqlanganTahrir(hujjat as InventarizatsiyaHujjati)} disabled={store.amalBajarilmoqda} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"><Edit3 size={17} />{t("actions.edit")}</button>}
    <HujjatOchirish
      korinish="tugma"
      guruh="ombor"
      status={hujjat.status}
      nom={hujjatRaqami(hujjat)}
      izoh={qoralama ? t("hujjatOchirish.freezeNote", { ns: "common" }) : undefined}
      onTasdiq={() => store.inventarizatsiyaOchirish(hujjat.id)}
      onTiklash={() => store.inventarizatsiyaTiklash(hujjat.id)}
      onOchirildi={onClose}
      onTiklandi={() => void inventarizatsiyaniQaytaYuklash()}
    />
    {hujjatHolati(hujjat) === "CONFIRMED" && bekorMumkin && <button type="button" onClick={() => void inventarizatsiyaniBekorQilish()} disabled={store.amalBajarilmoqda} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50">{store.amalBajarilmoqda ? <LoaderCircle size={17} className="animate-spin" /> : <Ban size={17} />}{t("actions.cancel")}</button>}
    {qoralama && inventarizatsiyaImportiMumkin(profil) && <>
      <InventarizatsiyaShablonTugmasi warehouseId={(hujjat as InventarizatsiyaHujjati).warehouseId} hujjatRaqami={hujjatRaqami(hujjat)} />
      <button type="button" data-excel-import onClick={() => setImportOchiq(true)} disabled={store.amalBajarilmoqda} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"><Upload size={17} />{t("stockTakeImport.openButton")}</button>
    </>}
    {qoralama && <button type="button" onClick={() => void inventarizatsiyaniYakunlash()} disabled={store.amalBajarilmoqda} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50">{store.amalBajarilmoqda ? <LoaderCircle size={17} className="animate-spin" /> : <CheckCircle2 size={17} />}{t("actions.confirmStockTake")}</button>}
  </> : null;
  const inventarizatsiyaKorinish = hujjat && tur === "inventarizatsiya" ? <div className="space-y-5"><InventarizatsiyaKorinish
    hujjat={hujjat as InventarizatsiyaHujjati}
    ajratilganQator={ajratilganQator}
    modifikatsiyalar={store.modifikatsiyalar}
    omborNomi={(hujjat as InventarizatsiyaHujjati).warehouse?.name ?? store.omborlar.find(item => item.id === (hujjat as InventarizatsiyaHujjati).warehouseId)?.name ?? t("view.unknownWarehouse")}
    masulNomi={hujjat.responsible?.fullName ?? hujjat.responsible?.username ?? store.xodimlar.find(item => item.id === hujjat.responsibleId)?.fullName ?? t("view.unassigned")}
  />{/* Kommentariya, Tarix va Biriktirilgan fayllar InventarizatsiyaKorinish ichida bir marta chiziladi (data-stock-take-activity). */}</div> : null;

  return (
    <AppModal onClose={onClose} className={tur === "inventarizatsiya" ? "bg-slate-950/75 backdrop-blur-[5px]" : ""}>
      <div className={tur === "inventarizatsiya" ? "stock-take-details scrollbar-hidden max-h-[94dvh] w-full max-w-[1360px] overflow-y-auto rounded-[26px] border border-slate-200 bg-[#F3F6FB] shadow-[0_30px_100px_rgba(2,6,23,.4)]" : "scrollbar-hidden max-h-[95dvh] w-full max-w-[1500px] overflow-y-auto rounded-[36px] border border-orange-100 bg-[#F8FAFC] shadow-[0_30px_100px_rgba(15,23,42,.28)]"}>
        <header className={tur === "inventarizatsiya" ? "sticky top-0 z-10 flex flex-col items-start justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-6 py-5 backdrop-blur-xl lg:flex-row lg:items-center" : "sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-orange-100 bg-[#F8FAFC]/95 px-7 py-5 backdrop-blur-xl"}>
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-200">
              <FileText size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-500">
                {t("header.detailsLabel")}
              </p>
              <h2 className="text-2xl font-black text-slate-950 sm:text-3xl">
                {t(`documentTitles.${tur}`)}
                {hujjat && tur !== "inventarizatsiya" ? ` · ${hujjatRaqami(hujjat)}` : ""}
              </h2>
              {hujjat && <div className="flex flex-wrap items-center gap-2">
                {tur === "inventarizatsiya" && <span className="mt-2 inline-flex rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-blue-700">{hujjatRaqami(hujjat)}</span>}
                <span
                  className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-black uppercase ${
                    ["CANCELLED", "CANCELED"].includes(hujjatHolati(hujjat))
                      ? "bg-red-50 text-red-500"
                      : hujjatHolati(hujjat) === "DRAFT"
                        ? "bg-orange-50 text-orange-600"
                      : hujjatHolati(hujjat) === "SENT"
                        ? "bg-blue-50 text-blue-600"
                        : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  {holat(hujjat.status)}
                </span>
              </div>}
            </div>
          </div>
          <div data-stock-take-actions={tur === "inventarizatsiya" ? "true" : undefined} className="flex shrink-0 flex-wrap items-center gap-2">
            {hujjat && tur === "kochirish" && !tahrir && hujjatHolati(hujjat) === "DRAFT" && (
              <>
                {bekorMumkin && (
                <button
                  type="button"
                  onClick={() => void kochirishHolatiniYangilash("cancel")}
                  disabled={store.amalBajarilmoqda}
                  className="inline-flex h-12 items-center gap-2 rounded-2xl bg-red-50 px-4 font-black text-red-500 transition hover:bg-red-100 disabled:opacity-50"
                >
                  <Ban size={17} /> {t("actions.cancel")}
                </button>
                )}
                <button
                  type="button"
                  onClick={() => void kochirishHolatiniYangilash("send")}
                  disabled={store.amalBajarilmoqda}
                  className="inline-flex h-12 items-center gap-2 rounded-2xl bg-sky-500 px-4 font-black text-white transition hover:bg-sky-600 disabled:opacity-50"
                >
                  <Send size={17} /> {t("actions.send")}
                </button>
              </>
            )}
            {hujjat && tur === "kochirish" && !tahrir && hujjatHolati(hujjat) === "SENT" && (
              <button
                type="button"
                onClick={() => void kochirishHolatiniYangilash("receive")}
                disabled={store.amalBajarilmoqda}
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-emerald-500 px-4 font-black text-white transition hover:bg-emerald-600 disabled:opacity-50"
              >
                <PackageCheck size={18} /> {t("actions.receive")}
              </button>
            )}
            {hujjat && qoralama && !tahrir && (
              <button
                type="button"
                data-qoralama-tahrir
                onClick={() => (tur === "inventarizatsiya" && onQoralamaTahrir ? void onQoralamaTahrir(hujjat as InventarizatsiyaHujjati) : tahrirlashniBoshlash())}
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-orange-500 px-5 font-black text-white shadow-lg shadow-orange-200 transition hover:bg-orange-600"
              >
                <Edit3 size={18} /> {t("actions.edit")}
              </button>
            )}
            {inventarizatsiyaAmallari}
          </div>
        </header>
        <HisobotHavolasi manba={hisobotManbasi} />

        {yuklanmoqda ? (
          <div className="flex h-72 items-center justify-center">
            <LoaderCircle className="animate-spin text-orange-500" size={34} />
          </div>
        ) : !hujjat ? (
          <div className="p-12 text-center text-gray-500">
            {t("header.loadError")}
          </div>
        ) : (
          <div className="p-5 sm:p-7">
            {(fx.tepadagi || (!(tahrir && fx.bor) && (store.xatolik || validatsiyaXatosi))) && (
              <div className="mb-5 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">
                {fx.tepadagi || (validatsiyaXatosi ? t(validatsiyaXatosi) : store.xatolik)}
                {tur === "inventarizatsiya" && !fx.tepadagi && !validatsiyaXatosi && <div><KeyingiSanoqHavolasi /></div>}
              </div>
            )}

            {!tahrir ? (inventarizatsiyaKorinish ?? (
              <>
                <section className="rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="border-b border-orange-100 pb-4 text-sm font-black uppercase tracking-wide text-slate-600">
                    {t("header.aboutTitle", { title: t(`documentTitles.${tur}`) })}
                  </h3>
                  {korishJami != null && (
                    <div className="mt-5 rounded-[24px] bg-gradient-to-br from-orange-50 to-orange-100/70 px-7 py-8">
                      <p className="text-xs font-black uppercase tracking-wider text-orange-600">{t("view.totalAmount")}</p>
                      <p className="mt-2 text-4xl font-black tracking-tight text-slate-950">{pul(korishJami)}</p>
                    </div>
                  )}
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Malumot nom={t("view.status")} qiymat={holat(hujjat.status)} />
                  <Malumot
                    nom={t("view.createdAt")}
                    qiymat={sana(hujjat.date ?? hujjat.createdAt)}
                    qoshimcha={<KiritilganBelgisi date={hujjat.date} createdAt={hujjat.createdAt} className="mt-1" />}
                  />
                  <Malumot
                    nom={t("view.responsible")}
                    qiymat={
                      hujjat.responsible?.fullName ??
                      hujjat.responsible?.username ??
                      store.xodimlar.find(
                        (item) => item.id === hujjat.responsibleId
                      )?.fullName ??
                      t("view.unassigned")
                    }
                  />
                  <Malumot nom={t("view.products")} qiymat={t("view.productsCount", { count: hujjat.items?.length ?? 0 })} />
                </div>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {tur === "kirim" && (
                    <>
                      <Malumot
                        nom={t("view.supplier")}
                        qiymat={
                          kirimYetkazibBeruvchiNomi(hujjat as KirimHujjati, store.yetkazibBeruvchilar) ||
                          t("view.unknownSupplier")
                        }
                      />
                      <Malumot
                        nom={t("view.warehouse")}
                        qiymat={
                          (hujjat as KirimHujjati).warehouse?.name ??
                          store.omborlar.find(
                            (item) =>
                              item.id === (hujjat as KirimHujjati).warehouseId
                          )?.name ??
                          t("view.unknownWarehouse")
                        }
                      />
                    </>
                  )}
                  {tur === "chiqim" && (
                    <>
                      <Malumot
                        nom={t("view.warehouse")}
                        qiymat={
                          (hujjat as ChiqimHujjati).warehouse?.name ??
                          store.omborlar.find(
                            (item) =>
                              item.id === (hujjat as ChiqimHujjati).warehouseId
                          )?.name ??
                          t("view.unknownWarehouse")
                        }
                      />
                      <Malumot
                        nom={t("view.writeOffReason")}
                        qiymat={t(
                          `reasons.${String((hujjat as ChiqimHujjati).reason ?? "").toLowerCase()}`,
                          { defaultValue: (hujjat as ChiqimHujjati).reason }
                        )}
                      />
                    </>
                  )}
                  {tur === "kochirish" && (
                    <>
                      <Malumot
                        nom={t("view.sourceWarehouse")}
                        qiymat={
                          (hujjat as KochirishHujjati).sourceWarehouse?.name ??
                          store.omborlar.find(
                            (item) =>
                              item.id ===
                              (hujjat as KochirishHujjati).sourceWarehouseId
                          )?.name ??
                          t("view.unknownWarehouse")
                        }
                      />
                      <Malumot
                        nom={t("view.destWarehouse")}
                        qiymat={
                          (hujjat as KochirishHujjati).destWarehouse?.name ??
                          store.omborlar.find(
                            (item) =>
                              item.id ===
                              (hujjat as KochirishHujjati).destWarehouseId
                          )?.name ??
                          t("view.unknownWarehouse")
                        }
                      />
                    </>
                  )}
                  {tur === "inventarizatsiya" && (
                    <>
                      <Malumot
                        nom={t("view.warehouse")}
                        qiymat={
                          (hujjat as InventarizatsiyaHujjati).warehouse?.name ??
                          store.omborlar.find(
                            (item) =>
                              item.id ===
                              (hujjat as InventarizatsiyaHujjati).warehouseId
                          )?.name ??
                          t("view.unknownWarehouse")
                        }
                      />
                      <Malumot
                        nom={t("view.stockTakeType")}
                        qiymat={
                          (hujjat as InventarizatsiyaHujjati).type === "PARTIAL"
                            ? t("stockTakeType.partial")
                            : t("stockTakeType.full")
                        }
                      />
                    </>
                  )}
                </div>
                </section>

                <section className="mt-5 rounded-[28px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="border-b border-orange-100 pb-4 text-sm font-black uppercase tracking-wide text-slate-600">{t("table.sectionTitle")}</h3>
                <div className="mt-5 overflow-x-auto rounded-2xl border border-orange-100">
                  <SmartTable tableId="Ombor/InventoryHujjatModal/table-1" replaceColumnControls><table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-slate-50 text-gray-600">
                      <tr>
                        <th data-column-id="h1" className="px-4 py-3">{t("table.product")}</th>
                        {tur === "inventarizatsiya" ? (
                          <>
                            <th data-column-id="h2" className="px-4 py-3">{t("table.barcode")}</th>
                            <th data-column-id="h3" className="px-4 py-3">{t("table.warehouse")}</th>
                            <th data-column-id="h4" className="px-4 py-3">{t("table.systemQuantity")}</th>
                            <th data-column-id="h5" className="px-4 py-3">{t("table.actualQuantity")}</th>
                            <th data-column-id="h6" className="px-4 py-3">{t("table.difference")}</th>
                          </>
                        ) : (
                          <>
                            <th data-column-id="h7" className="px-4 py-3">{t("table.quantity")}</th>
                            {tur === "kirim" && (
                              <>
                                <th data-column-id="h8" className="px-4 py-3">{t("table.price")}</th>
                                <th data-column-id="h9" className="px-4 py-3">{t("table.total")}</th>
                              </>
                            )}
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-orange-100">
                      {(hujjat.items ?? []).map((item, index) => {
                        const mod =
                          item.modification ??
                          store.modifikatsiyalar.find(
                            (modification) =>
                              modification.id === item.modificationId
                          );
                        const quantity =
                          "actualQuantity" in item
                            ? item.actualQuantity
                            : item.quantity;
                        const price = "price" in item ? item.price : 0;
                        // expectedQuantity — DRAFT holatida ombordagi joriy qoldiq,
                        // tasdiqlangandan keyin tasdiqlash paytidagi qoldiq — har
                        // doim to'g'ri to'ldirilgan bo'ladi. systemQuantity esa
                        // DRAFT holatida 0 (haqiqiy 0 emas, hali qayd etilmagan
                        // degani) bo'lgani uchun faqat zaxira sifatida ishlatiladi
                        // — "??" o'zi 0 ni "mavjud" deb hisoblab, expectedQuantity'ga
                        // hech qachon tushmay qolishiga yo'l qo'ymaslik uchun.
                        const expectedQuantity =
                          "actualQuantity" in item
                            ? item.expectedQuantity ?? item.systemQuantity
                            : undefined;
                        const difference =
                          expectedQuantity == null
                            ? null
                            : Number(quantity) - Number(expectedQuantity);
                        const inventarizatsiyaOmbori =
                          tur === "inventarizatsiya"
                            ? (hujjat as InventarizatsiyaHujjati).warehouse?.name ??
                              store.omborlar.find(
                                (warehouse) =>
                                  warehouse.id === (hujjat as InventarizatsiyaHujjati).warehouseId
                              )?.name ??
                              t("view.unknownWarehouse")
                            : "";
                        return (
                          <tr key={item.id ?? `${item.modificationId}-${index}`}>
                            <td className="px-4 py-3 font-bold">
                              {modificationNomi(mod)}
                            </td>
                            {tur === "inventarizatsiya" ? (
                              <>
                                <td className="px-4 py-3 text-slate-500">{mod?.barcode ?? "—"}</td>
                                <td className="px-4 py-3">{inventarizatsiyaOmbori}</td>
                                <td className="px-4 py-3">{expectedQuantity ?? "—"}</td>
                                <td className="px-4 py-3 font-black text-slate-900">{quantity}</td>
                                <td
                                  className={`px-4 py-3 font-black ${
                                    difference == null || difference === 0
                                      ? "text-slate-500"
                                      : difference > 0
                                        ? "text-emerald-600"
                                        : "text-red-500"
                                  }`}
                                >
                                  {difference == null
                                    ? "—"
                                    : difference > 0
                                      ? `+${difference}`
                                      : difference}
                                </td>
                              </>
                            ) : (
                              <>
                            <td className="px-4 py-3">{quantity}</td>
                            {tur === "kirim" && (
                              <>
                                <td className="px-4 py-3">
                                  {pul(Number(price))}
                                </td>
                                <td className="px-4 py-3 font-bold">
                                  {pul(Number(quantity) * Number(price))}
                                </td>
                              </>
                            )}
                              </>
                            )}
                          </tr>
                        );
                      })}
                      {(hujjat.items ?? []).length === 0 && (
                        <tr>
                          <td
                            colSpan={tur === "inventarizatsiya" ? 6 : tur === "kirim" ? 4 : 2}
                            className="px-5 py-12 text-center font-bold text-slate-400"
                          >
                            {t("table.empty")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table></SmartTable>
                </div>
                </section>

                {hujjat.note && (
                  <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      {t("view.note")}
                    </p>
                    <p className="mt-1 text-sm font-medium text-gray-700">
                      {hujjat.note}
                    </p>
                  </div>
                )}

                <div className="mt-5">
                  <InventoryDocumentActivity documentType={documentTypes[tur]} documentId={hujjat.id}/>
                </div>

              </>
            )) : (
              <div>
                <div className="grid gap-4 md:grid-cols-2">
                  <XatoliMaydon xato={fx.xato("date")}>
                  <label className="grid gap-1.5 text-sm font-bold text-slate-500">
                    <span>{t("form.dateLabel")}</span>
                    <HujjatSanasiMaydoni
                      value={hujjatSanasi}
                      onChange={(kun) => {
                        fx.tozala("date");
                        setHujjatSanasi(kun);
                      }}
                      aria-label={t("form.dateLabel")}
                      className="h-12 w-full rounded-2xl border px-4 text-slate-700"
                    />
                  </label>
                  </XatoliMaydon>
                  {tur === "kirim" && (
                    <XatoliMaydon xato={fx.xato("supplierId")}>
                    <AppSelect
                      value={supplierId}
                      onChange={(event) => {
                        fx.tozala("supplierId");
                        setSupplierId(event.target.value);
                      }}
                      className="h-12 rounded-2xl border px-4"
                    >
                      <option value="">{t("form.supplierPlaceholder")}</option>
                      {store.yetkazibBeruvchilar.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name ?? item.id}
                        </option>
                      ))}
                    </AppSelect>
                    </XatoliMaydon>
                  )}
                  {(tur === "kirim" ||
                    tur === "chiqim" ||
                    tur === "inventarizatsiya") && (
                    <XatoliMaydon xato={fx.xato("warehouseId")}>
                    <AppSelect
                      value={warehouseId}
                      onChange={(event) => {
                        fx.tozala("warehouseId");
                        setWarehouseId(event.target.value);
                      }}
                      className="h-12 rounded-2xl border px-4"
                    >
                      <option value="">{t("form.warehousePlaceholder")}</option>
                      {store.omborlar.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </AppSelect>
                    </XatoliMaydon>
                  )}
                  {tur === "kochirish" && (
                    <>
                      <XatoliMaydon xato={fx.xato("sourceWarehouseId")}>
                      <AppSelect
                        value={sourceWarehouseId}
                        onChange={(event) => {
                          fx.tozala("sourceWarehouseId", "destWarehouseId");
                          setSourceWarehouseId(event.target.value);
                        }}
                        className="h-12 rounded-2xl border px-4"
                      >
                        <option value="">{t("form.sourceWarehousePlaceholder")}</option>
                        {store.omborlar.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </AppSelect>
                      </XatoliMaydon>
                      <XatoliMaydon xato={fx.xato("destWarehouseId")}>
                      <AppSelect
                        value={destWarehouseId}
                        onChange={(event) => {
                          fx.tozala("destWarehouseId");
                          setDestWarehouseId(event.target.value);
                        }}
                        className="h-12 rounded-2xl border px-4"
                      >
                        <option value="">{t("form.destWarehousePlaceholder")}</option>
                        {store.omborlar
                          .filter((item) => item.id !== sourceWarehouseId)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                      </AppSelect>
                      </XatoliMaydon>
                    </>
                  )}
                  {tur === "chiqim" && (
                    <XatoliMaydon xato={fx.xato("reason")}>
                    <AppSelect
                      value={reason}
                      onChange={(event) => {
                        fx.tozala("reason");
                        setReason(event.target.value as ChiqimSababi);
                      }}
                      className="h-12 rounded-2xl border px-4"
                    >
                      {chiqimSabablari.map((value) => (
                        <option key={value} value={value}>
                          {t(`reasons.${value.toLowerCase()}`)}
                        </option>
                      ))}
                    </AppSelect>
                    </XatoliMaydon>
                  )}
                  {tur === "inventarizatsiya" && (
                    <XatoliMaydon xato={fx.xato("type")}>
                    <AppSelect
                      value={stockTakeType}
                      onChange={(event) => {
                        fx.tozala("type");
                        setStockTakeType(
                          event.target.value as InventarizatsiyaTuri
                        );
                      }}
                      className="h-12 rounded-2xl border px-4"
                    >
                      <option value="FULL">{t("stockTakeType.full")}</option>
                      <option value="PARTIAL">{t("stockTakeType.partial")}</option>
                    </AppSelect>
                    </XatoliMaydon>
                  )}
                  <XatoliMaydon xato={fx.xato("responsibleId")}>
                  <AppSelect
                    value={responsibleId}
                    onChange={(event) => {
                      fx.tozala("responsibleId");
                      setResponsibleId(event.target.value);
                    }}
                    className="h-12 rounded-2xl border px-4"
                  >
                    <option value="">{t("form.responsibleUnassigned")}</option>
                    {store.xodimlar.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.fullName ?? item.username ?? item.id}
                      </option>
                    ))}
                  </AppSelect>
                  </XatoliMaydon>
                </div>

                <div ref={qatorlarRef} className="mt-5 space-y-3">
                  {items.map((item, index) => (
                    <div
                      key={`${index}-${item.modificationId}`}
                      className={`grid gap-3 rounded-2xl bg-gray-50 p-4 ${
                        tur === "kirim"
                          ? "md:grid-cols-[1fr_120px_150px_44px]"
                          : "md:grid-cols-[1fr_140px_44px]"
                      }`}
                    >
                      <XatoliMaydon xato={fx.xato(`items.${index}.modificationId`)}>
                      <MahsulotTanlov
                        value={item.modificationId}
                        variantlar={mahsulotVariantlari}
                        onChange={(id) => {
                          qatorniYangilash(index, { modificationId: id });
                          // Mahsulot tanlangach fokus shu qatorning miqdoriga o'tadi.
                          fokusSoralish(index, "miqdor");
                        }}
                        placeholder={t("form.productPlaceholder")}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 outline-none transition-colors focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        ochishSorovi={fokus?.maydon === "mahsulot" && fokus.qator === index ? fokus.n : 0}
                      />
                      </XatoliMaydon>
                      {/* Inventarizatsiyada backend miqdorni `actualQuantity` deb qaytaradi. */}
                      <XatoliMaydon xato={fx.xato(`items.${index}.quantity`) ?? fx.xato(`items.${index}.actualQuantity`)}>
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        data-hujjat-miqdor={index}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          // Kirimda miqdordan keyin tannarxga o'tiladi, qolgan hujjatlarda keyingi qatorga.
                          if (tur === "kirim") fokusSoralish(index, "narx");
                          else keyingiQatorgaOtish(index);
                        }}
                        value={item.quantity}
                        onChange={(event) =>
                          qatorniYangilash(index, {
                            quantity: Number(event.target.value),
                          })
                        }
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 outline-none transition-colors focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                        placeholder={
                          tur === "inventarizatsiya"
                            ? t("form.actualQuantityPlaceholder")
                            : t("form.quantityPlaceholder")
                        }
                      />
                      </XatoliMaydon>
                      {tur === "kirim" && (
                        <XatoliMaydon xato={fx.xato(`items.${index}.price`)}>
                        <SummaMaydoni
                          data-hujjat-narx={index}
                          onKeyDown={(event) => {
                            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                            event.preventDefault();
                            keyingiQatorgaOtish(index);
                          }}
                          value={item.price}
                          onChange={(qiymat) =>
                            qatorniYangilash(index, {
                              price: Number(qiymat),
                            })
                          }
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 outline-none transition-colors focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                          placeholder={t("form.costPricePlaceholder")}
                        />
                        </XatoliMaydon>
                      )}
                      <button aria-label={t("common:actions.delete")}
                        type="button"
                        disabled={items.length === 1}
                        onClick={() => {
                          fx.tozala("items");
                          setItems((oldingi) =>
                            oldingi.filter(
                              (_, itemIndex) => itemIndex !== index
                            )
                          );
                        }}
                        className="flex h-11 items-center justify-center rounded-xl bg-red-50 text-red-500 disabled:opacity-30"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={qatorQoshish}
                    className="inline-flex items-center gap-2 rounded-xl bg-orange-50 px-4 py-2.5 text-sm font-bold text-orange-600"
                  >
                    <Plus size={16} />
                    {t("actions.addProduct")}
                  </button>
                  <MaydonXatosi matn={fx.xato("items")} />
                </div>

                {tur === "kirim" && (
                  <div className="mt-4 flex justify-end rounded-2xl bg-orange-50 p-4">
                    <span className="font-black text-orange-700">
                      {t("view.documentTotal", { amount: pul(jami) })}
                    </span>
                  </div>
                )}

                <XatoliMaydon xato={fx.xato("note")}>
                <textarea
                  value={note}
                  onChange={(event) => {
                    fx.tozala("note");
                    setNote(event.target.value);
                  }}
                  className="mt-5 min-h-24 w-full rounded-2xl border border-slate-200 p-4 outline-none transition-colors focus:border-orange-300 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70"
                  placeholder={t("form.notePlaceholder")}
                />
                </XatoliMaydon>

                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      fx.ornat({});
                      setTahrir(false);
                    }}
                    className="h-11 rounded-2xl bg-gray-100 px-5 font-bold text-gray-600"
                  >
                    {t("actions.cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void saqlash()}
                    disabled={store.amalBajarilmoqda || items.length === 0}
                    className="inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-6 font-black text-white disabled:opacity-50"
                  >
                    {store.amalBajarilmoqda ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <Save size={17} />
                    )}
                    {t("actions.saveChanges")}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {importOchiq && hujjat && tur === "inventarizatsiya" && qoralama && inventarizatsiyaImportiMumkin(profil) && (
        <InventarizatsiyaImportOynasi
          hujjatId={hujjat.id}
          hujjatRaqami={hujjatRaqami(hujjat)}
          warehouseId={(hujjat as InventarizatsiyaHujjati).warehouseId}
          onYopish={() => setImportOchiq(false)}
          onYuklandi={inventarizatsiyaniQaytaYuklash}
        />
      )}
    </AppModal>
  );
}

function Malumot({ nom, qiymat, qoshimcha }: { nom: string; qiymat: string; qoshimcha?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
      <div className="flex items-center gap-2 text-gray-400">
        <Package size={15} />
        <span className="text-xs font-bold uppercase tracking-wider">{nom}</span>
      </div>
      <p className="mt-2 break-words text-base font-black text-slate-800">{qiymat}</p>
      {qoshimcha}
    </div>
  );
}
