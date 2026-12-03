import { useInventorySettingsStore } from "@/store/inventorySettingsStore";
import AppSelect from "@/Components/ui/AppSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Barcode,
  Clock3,
  Image,
  LoaderCircle,
  MessageSquare,
  Package,
  Plus,
  Trash2,
} from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import { useOzgarishBormi } from "@/hooks/useOzgarishBormi";
import XatoliMaydon, { MaydonXatosi } from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import HujjatSanasiMaydoni from "@/Components/common/HujjatSanasi";
import { bugungiToshkentKuni, yangiHujjatSanasi } from "@/lib/hujjatSanasi";
import { chiqimJamilari, chiqimTannarxi } from "@/lib/chiqimTannarxi";
import { useYagonaValyuta } from "@/lib/valyuta";
import { useTranslation } from "react-i18next";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { useOmborStore } from "@/store/omborStore";
import type { ChiqimSababi } from "@/types/ombor";
import { kodBilanTopish, modificationNomi, pul, qoldiqMiqdori } from "./omborYordamchilari";
import MahsulotTanlov, { type MahsulotVarianti } from "./MahsulotTanlov";
import ShtrixKodMaydoni, { type SkanNatijasi } from "./ShtrixKodMaydoni";
import { asosiyValyuta } from "@/lib/asosiyValyuta";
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
// `birlikId` "" — asosiy birlik; aks holda miqdor shu birlikda (korobka), ombordan quantity × koeffitsient chiqadi.
type Qator = { id: string; modificationId: string; quantity: number; birlikId: string };

const input =
  "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70";
const yangiQator = (): Qator => ({ id: crypto.randomUUID(), modificationId: "", quantity: 1, birlikId: "" });

// Server xatosini maydonga bog'lash: kalit — so'rov tanasidagi yo'l (qatorlar "items.<i>.quantity", tartibi ekrandagi qatorlar bilan bir xil).
const CHIQIM_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  reason: { maydonlar: ["reason"], kodlar: ["reason"] },
  warehouseId: { maydonlar: ["warehouseId"], kodlar: ["warehouse"], sozlar: ["ombor topilmadi", "склад не найден"] },
  date: { maydonlar: ["date"], kodlar: ["date_in_future", "period_closed", "before_stock_take"], sozlar: ["hujjat sanasi", "дата документа"] },
  responsibleId: { maydonlar: ["responsibleId"], kodlar: ["responsible"], sozlar: ["mas'ul xodim", "ответственн"] },
  note: { maydonlar: ["note"] },
  items: { maydonlar: ["items"], kodlar: ["negative_stock", "insufficient", "serial_required"] },
};

export default function YangiChiqimModal({ onClose }: Props) {
  const { t } = useTranslation("ombor_modal");
  const store = useOmborStore();
  const canSellNegative = useInventorySettingsStore((s) => s.canSellNegative);
  const chiqimSabablari: Record<ChiqimSababi, string> = {
    DAMAGE: t("yangiChiqimModal.reasons.damage"),
    EXPIRY: t("yangiChiqimModal.reasons.expiry"),
    THEFT: t("yangiChiqimModal.reasons.theft"),
    OTHER: t("yangiChiqimModal.reasons.other"),
  };
  const birinchiOmbor =
    store.omborlar.find((item) => item.isActive !== false)?.id ?? store.omborlar[0]?.id ?? "";
  const [warehouseId, setWarehouseId] = useState(birinchiOmbor);
  const [responsibleId, setResponsibleId] = useState("");
  const joriyProfil = useAuthProfileStore((state) => state.profil);
  const profilniYuklash = useAuthProfileStore((state) => state.profilniYuklash);

  useEffect(() => {
    if (!joriyProfil) void profilniYuklash();
  }, [joriyProfil, profilniYuklash]);

  useEffect(() => {
    // Chiqim hujjatining mas'ul xodimi har doim tizimga real kirgan
    // foydalanuvchi bo'lishi kerak.
    if (joriyProfil?.id) setResponsibleId(joriyProfil.id);
  }, [joriyProfil]);

  const [reason, setReason] = useState<ChiqimSababi | "">("");
  const [note, setNote] = useState("");
  const [qatorlar, setQatorlar] = useState<Qator[]>([yangiQator()]);
  const fx = useMaydonXatolari(CHIQIM_XATO_QOIDALARI);
  // Klaviatura bilan tez kiritish: keyingi fokus (mahsulot ro'yxati yoki miqdor maydoni).
  const { t: tk } = useTranslation("ombor_kichik");
  const [fokus, setFokus] = useState<{ qatorId: string; maydon: "mahsulot" | "miqdor"; n: number } | null>(null);
  const fokusNavbati = useRef(0);
  const qatorlarRef = useRef<HTMLDivElement | null>(null);

  // Mahsulot ro'yxatini ochishni MahsulotTanlov o'zi bajaradi (`ochishSorovi`); miqdor maydoniga fokusni shu yerda beramiz.
  useEffect(() => {
    if (!fokus) return;
    if (fokus.maydon === "miqdor") {
      const maydon = qatorlarRef.current?.querySelector<HTMLInputElement>(`input[data-chiqim-miqdor="${fokus.qatorId}"]`);
      maydon?.focus();
      maydon?.select();
    }
    setFokus(null);
  }, [fokus]);

  // Hujjat sanasi: bugun yoki o'tgan kun (kelajak yo'q); o'tgan kun tanlansa backend hujjatni shu kunning oxirida yozadi.
  const [hujjatSanasi, setHujjatSanasi] = useState(() => bugungiToshkentKuni());
  const ozgarishBor = useOzgarishBormi({ reason, note, hujjatSanasi, qatorlar });
  const hozir = useMemo(
    () => new Intl.DateTimeFormat("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date()),
    []
  );
  const hujjatNomi = t("yangiChiqimModal.docNameTemplate", { number: store.chiqimlar.length + 1 });

  useEffect(() => {
    if (warehouseId) void store.qoldiqlarniYuklash(warehouseId);
    // Store funksiyasi Zustand ichida barqaror.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warehouseId]);

  const omborQoldiqlari = useMemo(
    () =>
      store.qoldiqlar.filter(
        (item) => item.warehouseId === warehouseId || item.warehouse?.id === warehouseId
      ),
    [store.qoldiqlar, warehouseId]
  );

  const mavjudMahsulotlar = useMemo(
    () => canSellNegative ? [...omborQoldiqlari, ...store.modifikatsiyalar.filter((mod) => !omborQoldiqlari.some((row) => row.modificationId === mod.id)).map((mod) => ({ modificationId: mod.id, modification: mod, warehouseId, quantity: 0 }))] : omborQoldiqlari.filter((item) => Number(qoldiqMiqdori(item)) > 0),
    [omborQoldiqlari, canSellNegative, store.modifikatsiyalar, warehouseId]
  );

  // Qator tovarining birliklari (korobka, qop): qator birligi va "Umumiy birlik" uchun.
  function qatorTovari(modificationId: string) {
    const mod = store.modifikatsiyalar.find((item) => item.id === modificationId)
      ?? omborQoldiqlari.find((item) => item.modificationId === modificationId)?.modification;
    return mod?.productId ?? mod?.product?.id ?? "";
  }
  const tovarBirliklari = useTovarBirliklari(qatorlar.map((row) => qatorTovari(row.modificationId)));
  // Shu variantga qo'llanadigan birliklar: o'z qatori (1 l: 1 blok = 8), bo'lmasa umumiy.
  const qatorBirliklari = (row: Pick<Qator, "modificationId">) => variantBirliklari(tovarBirliklari[qatorTovari(row.modificationId)], row.modificationId);
  // Asosiy birlikdagi miqdor (qoldiq bilan solishtirish va tannarx summasi uchun).
  const asosiyMiqdori = (row: Qator) => asosiyBirlikdagiMiqdor(Number(row.quantity || 0), qatorKoeffi(qatorBirliklari(row), row.birlikId));

  // "Umumiy birlik": hamma qatorga va keyin qo'shiladiganlarga bir yo'la (shu birligi bor tovarlarga).
  const { t: tb } = useTranslation("ombor_kichik");
  const [umumiyBirlik, setUmumiyBirlik] = useState<string | null>(null);
  const [birlikXabari, setBirlikXabari] = useState("");
  const umumiyBirlikRef = useRef<string | null>(null);
  const umumiyVariantlar = umumiyBirlikVariantlari(qatorlar.filter((row) => row.modificationId).map(qatorBirliklari));

  function umumiyBirlikniTanlash(unitId: string) {
    setUmumiyBirlik(unitId);
    umumiyBirlikRef.current = unitId;
    // Natija joriy qatorlardan darhol hisoblanadi (xabardagi son to'g'ri chiqishi uchun — updater funksiyasi keyinroq ishlaydi).
    let qolgan = 0;
    const kutilayotgan: Qator[] = [];
    const yangi = qatorlar.map((row) => {
      if (!row.modificationId) return row;
      if (!unitId) return row.birlikId ? { ...row, birlikId: "" } : row;
      if (!qatorBirliklari(row)) {
        kutilayotgan.push(row);
        return row;
      }
      const birlik = umumiyBirlikTovarda(qatorBirliklari(row), unitId);
      if (!birlik) {
        qolgan += 1;
        return row;
      }
      return row.birlikId === birlik.unitId ? row : { ...row, birlikId: birlik.unitId };
    });
    setQatorlar(yangi);
    kutilayotgan.forEach((row) => umumiyniQollash(row.id, row.modificationId));
    fx.tozala(...qatorlar.map((_, index) => `items.${index}.quantity`));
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
      setQatorlar((rows) => rows.map((row) => (row.id === qatorId && row.modificationId === modificationId && !row.birlikId ? { ...row, birlikId: birlik.unitId } : row)));
    });
  }

  // Tannarx o'z valyutasida (dollar bo'lsa $); tanlanmagan qator jamiga kirmaydi.
  // Mahsulot hali tanlanmagan bo'lsa bo'sh jami bir valyutali rejimda rejim valyutasida chiqadi ("Faqat dollar"da "$0", "0 so'm" emas).
  const yagona = useYagonaValyuta();
  const chiqimQiymatiMatni = useMemo(() => {
    const tanlangan = qatorlar.filter((row) => row.modificationId).map((row) => {
      const mod = store.modifikatsiyalar.find((item) => item.id === row.modificationId);
      const { narx, valyuta } = chiqimTannarxi(mod);
      // Tannarx asosiy birlikda: korobkali qatorda miqdor × koeffitsient.
      const koeff = qatorKoeffi(variantBirliklari(tovarBirliklari[mod?.productId ?? mod?.product?.id ?? ""], row.modificationId), row.birlikId);
      return { summa: asosiyBirlikdagiMiqdor(row.quantity, koeff) * narx, valyuta };
    });
    return chiqimJamilari(tanlangan, undefined, yagona ?? asosiyValyuta()).map((jami) => pul(jami.summa, jami.valyuta)).join(" + ");
  }, [qatorlar, store.modifikatsiyalar, yagona, tovarBirliklari]);

  function qatorniYangilash(id: string, value: Partial<Qator>) {
    setQatorlar((rows) => rows.map((row) => (row.id === id ? { ...row, ...value } : row)));
  }

  function fokusSoralish(qatorId: string, maydon: "mahsulot" | "miqdor") {
    fokusNavbati.current += 1;
    setFokus({ qatorId, maydon, n: fokusNavbati.current });
  }

  // Tanlash ro'yxati: ombordagi qoldig'i bor mahsulotlar; boshqa qatorda tanlangani ko'rinadi, lekin tanlab bo'lmaydi (takror yo'q).
  function mahsulotVariantlari(qatorId: string): MahsulotVarianti[] {
    const korilgan = new Set<string>();
    const royxat: MahsulotVarianti[] = [];
    for (const item of mavjudMahsulotlar) {
      if (korilgan.has(item.modificationId)) continue;
      korilgan.add(item.modificationId);
      royxat.push({
        id: item.modificationId,
        modification: item.modification ?? store.modifikatsiyalar.find((modification) => modification.id === item.modificationId),
        disabled: qatorlar.some((boshqa) => boshqa.id !== qatorId && boshqa.modificationId === item.modificationId),
      });
    }
    return royxat;
  }

  // Miqdorda Enter: keyingi qatorga o'tadi. Keyingi qator yo'q bo'lsa va joriy qatorda mahsulot bor bo'lsa,
  // yangi qator qo'shiladi va uning mahsulot ro'yxati ochiladi.
  function keyingiQatorgaOtish(qatorId: string) {
    const index = qatorlar.findIndex((row) => row.id === qatorId);
    const joriy = qatorlar[index];
    if (!joriy?.modificationId || !(joriy.quantity > 0)) return;
    const keyingi = qatorlar[index + 1];
    if (keyingi) {
      fokusSoralish(keyingi.id, keyingi.modificationId ? "miqdor" : "mahsulot");
      return;
    }
    const yangi = yangiQator();
    setQatorlar((rows) => [...rows, yangi]);
    fokusSoralish(yangi.id, "mahsulot");
  }

  // Shtrix-kod (yoki artikul) to'liq mos kelsa mahsulot qo'shiladi; qator bor bo'lsa miqdori 1 taga oshadi (qoldiqdan oshmaydi).
  function kodniQoshish(kod: string): SkanNatijasi {
    const mos = kodBilanTopish(
      mavjudMahsulotlar,
      kod,
      (item) => item.modification ?? store.modifikatsiyalar.find((modification) => modification.id === item.modificationId)
    );
    if (mos.length === 0) return { xato: true, matn: tk("shtrixKod.notFound") };
    if (new Set(mos.map((item) => item.modificationId)).size > 1) return { xato: true, matn: tk("shtrixKod.ambiguous") };
    const qoldiq = mos[0];
    const mod = qoldiq.modification ?? store.modifikatsiyalar.find((modification) => modification.id === qoldiq.modificationId);
    const nom = modificationNomi(mod);
    const mavjud = Number(qoldiqMiqdori(qoldiq));
    if (!canSellNegative && !(mavjud > 0)) return { xato: true, matn: tk("shtrixKod.outOfStock", { name: nom }) };
    const bor = qatorlar.find((row) => row.modificationId === qoldiq.modificationId);
    if (bor) {
      // Miqdor qator birligida oshadi (korobkali qatorda +1 korobka); qoldiq asosiy birlikda solishtiriladi.
      const yangiMiqdor = Number(bor.quantity || 0) + 1;
      const koeff = qatorKoeffi(qatorBirliklari(bor), bor.birlikId);
      if (!canSellNegative && asosiyBirlikdagiMiqdor(yangiMiqdor, koeff) > mavjud) return { xato: true, matn: tk("shtrixKod.notEnough", { name: nom, available: mavjud }) };
      qatorniYangilash(bor.id, { quantity: yangiMiqdor });
      return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: yangiMiqdor }) };
    }
    const bosh = qatorlar.find((row) => !row.modificationId);
    if (bosh) {
      qatorniYangilash(bosh.id, { modificationId: qoldiq.modificationId, birlikId: "" });
      umumiyniQollash(bosh.id, qoldiq.modificationId);
      return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: bosh.quantity || 1 }) };
    }
    const yangi = { ...yangiQator(), modificationId: qoldiq.modificationId };
    setQatorlar((rows) => [...rows, yangi]);
    umumiyniQollash(yangi.id, qoldiq.modificationId);
    return { xato: false, matn: tk("shtrixKod.added", { name: nom, qty: 1 }) };
  }

  function omborniAlmashtirish(value: string) {
    fx.tozala("warehouseId", "items");
    setWarehouseId(value);
    setQatorlar((rows) => rows.map((row) => ({ ...row, modificationId: "", birlikId: "" })));
  }

  async function saqlash(tasdiqlash: boolean) {
    fx.ornat({});
    store.xatolikniTozalash();
    // Xato o'sha maydonning o'zida ko'rsatiladi; bo'sh maydonlarning hammasi birdaniga belgilanadi.
    const xatolar: Record<string, string> = {};
    if (!reason) xatolar.reason = t("yangiChiqimModal.errors.reasonRequired");
    if (!warehouseId) xatolar.warehouseId = t("yangiChiqimModal.errors.warehouseRequired");
    if (!qatorlar.length) xatolar.items = t("yangiChiqimModal.errors.rowsInvalid");
    qatorlar.forEach((row, index) => {
      if (!row.modificationId) xatolar[`items.${index}.modificationId`] = t("yangiChiqimModal.fieldErrors.productRequired");
      if (row.quantity <= 0) xatolar[`items.${index}.quantity`] = t("yangiChiqimModal.fieldErrors.quantityInvalid");
      // Qo'shimcha birlikda (korobka) faqat butun son.
      else {
        const birlik = qatorBirligi(qatorBirliklari(row), row.birlikId);
        if (!birlikMiqdoriYaroqli(birlik, row.quantity)) xatolar[`items.${index}.quantity`] = tb("hujjatBirligi.notWhole", { unit: birlikNomi(birlik) });
      }
    });
    // Sabab bo'sh bo'lsa `xatolar.reason` bor; `!reason` sharti TypeScript uchun sababni toraytiradi.
    if (!reason || Object.keys(xatolar).length) return fx.ornat(xatolar);
    const takrorlar = qatorlar.flatMap((row, index) =>
      qatorlar.findIndex((boshqa) => boshqa.modificationId === row.modificationId) < index ? [index] : []
    );
    if (takrorlar.length) {
      return fx.ornat(Object.fromEntries(takrorlar.map((index) => [`items.${index}.modificationId`, t("yangiChiqimModal.fieldErrors.duplicateProduct")])));
    }
    const ortiqchalar = qatorlar.flatMap((row, index) => {
      const stock = omborQoldiqlari.find((item) => item.modificationId === row.modificationId);
      const mavjud = Number(stock ? qoldiqMiqdori(stock) : 0);
      return asosiyMiqdori(row) > mavjud
        ? [[`items.${index}.quantity`, t("yangiChiqimModal.fieldErrors.exceedsStock", { available: mavjud.toLocaleString("uz-UZ") })] as const]
        : [];
    });
    if (!canSellNegative && ortiqchalar.length) return fx.ornat(Object.fromEntries(ortiqchalar));

    const hujjat = await fx.kuzat(() => store.chiqimYaratish({
      ...yangiHujjatSanasi(hujjatSanasi),
      warehouseId,
      reason,
      responsibleId: responsibleId || undefined,
      note: note.trim() || undefined,
      // Birlikda kiritilgan qator `unitId` bilan: miqdor shu birlikda, ombordan quantity × koeffitsient chiqadi.
      items: qatorlar.map((row) => ({ modificationId: row.modificationId, quantity: row.quantity, ...unitIdQismi(qatorBirliklari(row), row.birlikId) })),
    }));
    if (!hujjat) return;
    if (tasdiqlash && !(await fx.kuzat(() => store.chiqimTasdiqlash(hujjat.id)))) return;
    onClose();
  }

  // Maydoni ko'rsatilgan xato faqat maydon ostida; maydonga bog'lanmagan server xatosi tepada.
  const tepadagiXato = fx.tepadagi || (fx.bor ? "" : store.xatolik);

  return (
    <AppModal onClose={onClose} ozgarishBor={ozgarishBor} className="sidebar-aligned-document-modal items-stretch p-3 sm:p-5">
      <div className="flex min-h-0 w-full flex-col overflow-hidden rounded-[34px] border border-orange-100 bg-[#F8FAFC] shadow-[0_28px_90px_rgba(15,23,42,.32)]">
        <header className="flex shrink-0 items-center border-b border-orange-100 bg-white/80 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{t("yangiChiqimModal.title")}</h2>
            <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-black text-orange-500">{t("yangiChiqimModal.badge")}</span>
          </div>
        </header>

        <div className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
          {tepadagiXato && (
            <div className="mb-4 flex items-start justify-between gap-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-bold text-red-600">
              <span>{tepadagiXato}</span>
              <button type="button" onClick={() => { fx.ornat({}); store.xatolikniTozalash(); }}>{t("yangiChiqimModal.errors.close")}</button>
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
              <SectionTitle icon={<Package size={18} />} text={t("yangiChiqimModal.sections.about")} />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                <Field label={t("yangiChiqimModal.fields.docName")}>
                  <input value={hujjatNomi} readOnly className={input} />
                </Field>
                <SelectField
                  label={t("yangiChiqimModal.fields.reason")}
                  value={reason}
                  xato={fx.xato("reason")}
                  onChange={(value) => { fx.tozala("reason"); setReason(value as ChiqimSababi | ""); }}
                  placeholder={t("yangiChiqimModal.fields.reasonPlaceholder")}
                  options={Object.entries(chiqimSabablari).map(([id, name]) => ({ id, name }))}
                />
                <XatoliMaydon xato={fx.xato("date")}>
                  <Field label={t("yangiChiqimModal.fields.docDate")}>
                    <HujjatSanasiMaydoni value={hujjatSanasi} onChange={(kun) => { fx.tozala("date"); setHujjatSanasi(kun); }} className={input} aria-label={t("yangiChiqimModal.fields.docDate")} />
                  </Field>
                </XatoliMaydon>
                <SelectField
                  label={t("yangiChiqimModal.fields.responsible")}
                  value={responsibleId}
                  xato={fx.xato("responsibleId")}
                  onChange={(value) => { fx.tozala("responsibleId"); setResponsibleId(value); }}
                  placeholder={t("yangiChiqimModal.fields.responsiblePlaceholder")}
                  options={store.xodimlar.map((item) => ({
                    id: item.id,
                    name: item.fullName ?? item.name ?? item.username ?? item.id,
                  }))}
                />
              </div>
            </section>

            <div className="space-y-5">
              <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
                <SectionTitle icon={<MessageSquare size={18} />} text={t("yangiChiqimModal.sections.comment")} />
                <XatoliMaydon xato={fx.xato("note")}>
                  <textarea value={note} onChange={(event) => { fx.tozala("note"); setNote(event.target.value); }} rows={4} placeholder={t("yangiChiqimModal.fields.commentPlaceholder")} className="w-full resize-none rounded-2xl border border-slate-200 p-4 text-sm font-medium text-slate-700 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100" />
                </XatoliMaydon>
              </section>
              <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
                <SectionTitle icon={<Clock3 size={18} />} text={t("yangiChiqimModal.sections.history")} />
                <div className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" />
                  <div><p className="font-bold text-slate-700">{t("yangiChiqimModal.history.draftCreated")}</p><p className="text-xs font-semibold text-slate-400">{hozir}</p></div>
                </div>
              </section>
            </div>
          </div>

          <section className="mt-5 rounded-[26px] border border-orange-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wide text-slate-600">{t("yangiChiqimModal.sections.items")}</h3>
                <p className="mt-1 text-xs font-medium text-slate-400">{t("yangiChiqimModal.items.hint")}</p>
              </div>
              <button type="button" onClick={() => { fx.tozala("items"); setQatorlar((rows) => [...rows, yangiQator()]); }} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-black text-white shadow-lg shadow-orange-100 transition hover:bg-orange-600">
                <Plus size={18} /> {t("yangiChiqimModal.items.addRow")}
              </button>
            </div>

            <div className="mb-4">
              <ShtrixKodMaydoni
                onSkan={(kod) => {
                  const natija = kodniQoshish(kod);
                  if (natija && !natija.xato) fx.tozala("items");
                  return natija;
                }}
                inputClassName={input}
              />
            </div>

            <UmumiyBirlikPaneli className="mb-4" variantlar={umumiyVariantlar} tanlangan={umumiyBirlik} onTanlash={umumiyBirlikniTanlash} xabar={birlikXabari} />

            <div className="scrollbar-orange overflow-x-auto pb-2">
              <div ref={qatorlarRef} className="min-w-[1680px] space-y-3">
                <div className="grid grid-cols-[42px_76px_2.6fr_1fr_1fr_1.15fr_1.4fr_1.5fr_1fr_1fr_48px] gap-3 px-3 text-[13px] font-semibold text-slate-600">
                  <span>{t("yangiChiqimModal.items.columns.number")}</span><span /><span>{t("yangiChiqimModal.items.columns.product")}</span><span>{t("yangiChiqimModal.items.columns.barcode")}</span><span>{t("yangiChiqimModal.items.columns.costPrice")}</span><span>{t("yangiChiqimModal.items.columns.quantity")}</span><span>{tb("hujjatBirligi.label")}</span><span>{t("yangiChiqimModal.items.columns.warehouse")}</span><span>{t("yangiChiqimModal.items.columns.stock")}</span><span>{t("yangiChiqimModal.items.columns.amount")}</span><span />
                </div>
                {qatorlar.map((row, index) => {
                  const mod = store.modifikatsiyalar.find((item) => item.id === row.modificationId);
                  const stock = omborQoldiqlari.find((item) => item.modificationId === row.modificationId);
                  const mavjud = Number(stock ? qoldiqMiqdori(stock) : 0);
                  const { narx: asosiyNarx, valyuta: narxValyutasi } = chiqimTannarxi(mod);
                  const birliklar = qatorBirliklari(row);
                  const koeff = qatorKoeffi(birliklar, row.birlikId);
                  // Tannarx tanlangan birlikda (1 korobka), summa — asosiy birlikdagi miqdor bo'yicha.
                  const narx = asosiyNarx * koeff;
                  return (
                    <div key={row.id} className="grid grid-cols-[42px_76px_2.6fr_1fr_1fr_1.15fr_1.4fr_1.5fr_1fr_1fr_48px] items-center gap-3 rounded-2xl border border-orange-100 bg-[#FFFFFF] p-3">
                      <span className="text-center text-sm font-black text-slate-400">{index + 1}</span>
                      <div className="flex h-12 items-center justify-center rounded-xl border border-dashed border-orange-200 bg-white text-slate-300"><Image size={20} /></div>
                      <XatoliMaydon xato={fx.xato(`items.${index}.modificationId`)}>
                      <MahsulotTanlov
                        value={row.modificationId}
                        variantlar={mahsulotVariantlari(row.id)}
                        onChange={(id) => {
                          fx.tozala(`items.${index}`);
                          qatorniYangilash(row.id, { modificationId: id, birlikId: "" });
                          umumiyniQollash(row.id, id);
                          // Mahsulot tanlangach fokus shu qatorning miqdoriga o'tadi.
                          fokusSoralish(row.id, "miqdor");
                        }}
                        placeholder={t("yangiChiqimModal.items.selectProduct")}
                        className={input}
                        tanlanganNomi={mod ? modificationNomi(mod) : undefined}
                        ochishSorovi={fokus?.maydon === "mahsulot" && fokus.qatorId === row.id ? fokus.n : 0}
                      />
                      </XatoliMaydon>
                      <div className="relative"><Barcode size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={mod?.barcode ?? ""} readOnly placeholder={t("yangiChiqimModal.items.barcodePlaceholder")} className={`${input} pl-9`} /></div>
                      <input value={narx ? narx.toLocaleString("uz-UZ", { maximumFractionDigits: 4 }) : ""} placeholder="0" readOnly className={input} />
                      <XatoliMaydon xato={fx.xato(`items.${index}.quantity`)}><div className="relative"><input type="number" min={koeff === 1 ? "0.001" : "1"} max={canSellNegative ? undefined : mavjud ? mavjud / koeff : undefined} step={koeff === 1 ? "0.001" : "1"} value={row.quantity} data-chiqim-miqdor={row.id} onChange={(event) => { fx.tozala(`items.${index}.quantity`); qatorniYangilash(row.id, { quantity: Number(event.target.value) }); }} onKeyDown={(event) => { if (event.key !== "Enter" || event.nativeEvent.isComposing) return; event.preventDefault(); keyingiQatorgaOtish(row.id); }} className={`${input} pr-14`} /><span className="pointer-events-none absolute right-4 top-1/2 max-w-[44px] -translate-y-1/2 truncate text-[11px] font-bold text-slate-400">{birlikNomi(qatorBirligi(birliklar, row.birlikId) ?? birliklar?.find((birlik) => birlik.asosiy)) || t("yangiChiqimModal.items.unit")}</span></div><AsosiyEkvivalent className="mt-1" birliklar={birliklar} birlikId={row.birlikId} miqdor={Number(row.quantity || 0)} /></XatoliMaydon>
                      <QatorBirligiTanlovi birliklar={birliklar} value={row.birlikId} disabled={!row.modificationId} ariaLabel={`${tb("hujjatBirligi.label")} ${index + 1}`} onChange={(birlikId) => { fx.tozala(`items.${index}.quantity`); qatorniYangilash(row.id, { birlikId }); }} />
                      {/* AppSelect o'z strelkasini chizadi va padding'ni tugmaga beradi: ortiqcha ikonka/strelka va keng padding nomni yashirib qo'yardi. */}
                      <XatoliMaydon xato={index === 0 ? fx.xato("warehouseId") : undefined}><AppSelect value={warehouseId} aria-label={t("yangiChiqimModal.items.columns.warehouse")} onChange={(event) => omborniAlmashtirish(event.target.value)} className={`${input} px-3`}><option value="">{t("yangiChiqimModal.items.selectWarehouse")}</option>{store.omborlar.filter((item) => item.isActive !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</AppSelect></XatoliMaydon>
                      <div className="rounded-xl bg-slate-50 px-3 py-2.5"><p className="font-black text-slate-700">{mavjud.toLocaleString("uz-UZ")} <span className="text-[11px] font-bold text-slate-400">{birlikNomi(birliklar?.find((birlik) => birlik.asosiy))}</span></p><p className="truncate text-[10px] font-semibold text-slate-400">{store.omborlar.find((item) => item.id === warehouseId)?.name ?? t("yangiChiqimModal.items.warehouseFallback")}</p></div>
                      <p className="font-black text-emerald-600">{pul(asosiyBirlikdagiMiqdor(row.quantity, koeff) * asosiyNarx, narxValyutasi)}</p>
                      <button type="button" disabled={qatorlar.length === 1} onClick={() => { fx.tozala("items"); setQatorlar((rows) => rows.filter((item) => item.id !== row.id)); }} aria-label={t("yangiChiqimModal.items.removeRowAria")} className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-500 transition hover:bg-red-100 disabled:opacity-30"><Trash2 size={17} /></button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-3 empty:hidden"><MaydonXatosi matn={fx.xato("items")} /></div>

            <div className="mt-4 flex justify-end border-t border-orange-100 pt-4 text-right">
              <div><p className="text-xs font-black uppercase text-slate-400">{t("yangiChiqimModal.items.total")}</p><p className="mt-1 text-2xl font-black text-slate-950">{chiqimQiymatiMatni}</p></div>
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-orange-100 bg-white/80 px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
          <button type="button" data-modal-yopish onClick={onClose} className="h-12 rounded-2xl bg-slate-100 px-7 text-sm font-black text-slate-600 transition hover:bg-slate-200">{t("yangiChiqimModal.footer.cancel")}</button>
          <ActionButton busy={store.amalBajarilmoqda} outline onClick={() => void saqlash(false)}>{t("yangiChiqimModal.footer.save")}</ActionButton>
          <ActionButton busy={store.amalBajarilmoqda} onClick={() => void saqlash(true)}>{t("yangiChiqimModal.footer.saveAndConfirm")}</ActionButton>
        </footer>
      </div>
    </AppModal>
  );
}

function SectionTitle({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div className="mb-4 flex items-center gap-2 border-b border-orange-100 pb-4 text-sm font-black uppercase tracking-wide text-slate-600"><span className="text-orange-500">{icon}</span>{text}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="space-y-2 text-sm font-bold text-slate-500"><span>{label}</span>{children}</label>;
}

function SelectField({ label, value, onChange, placeholder, options, xato }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; options: Array<{ id: string; name: string }>; xato?: string }) {
  return <XatoliMaydon xato={xato}><label className="space-y-2 text-sm font-bold text-slate-500"><span>{label}</span><div className="relative"><AppSelect value={value} onChange={(event) => onChange(event.target.value)} className={input}><option value="">{placeholder}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</AppSelect></div></label></XatoliMaydon>;
}

function ActionButton({ children, busy, outline, onClick }: { children: React.ReactNode; busy: boolean; outline?: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} disabled={busy} className={`inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-7 text-sm font-black transition disabled:opacity-50 ${outline ? "border border-orange-300 bg-white text-orange-600 hover:bg-orange-50" : "bg-orange-500 text-white shadow-lg shadow-orange-100 hover:bg-orange-600"}`}>{busy && <LoaderCircle size={17} className="animate-spin" />}{children}</button>;
}
