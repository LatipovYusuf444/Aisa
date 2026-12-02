import AppSelect from "@/Components/ui/AppSelect";
import SummaMaydoni from "@/Components/common/SummaMaydoni";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { ChevronDown, ImagePlus, Plus, X } from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import { birliklarApi, mahsulotlarApi, mediaApi, modifikatsiyalarApi } from "@/api/catalogApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import type { Mahsulot, MahsulotModifikatsiyasi, OlchovBirligi } from "@/types/catalog";
import { useHisobotRealData } from "./HisobotRealData";
import type { Maxsulot } from "./types";
import { ustamaFoizi } from "@/Pages/Mahsulotlar/narxHisobi";
import { narxQoralamaValyutalari, ozgarmaganBoshqaValyutaMaydonlar, rejimgaMosEmasNarx } from "@/Pages/Mahsulotlar/narxValyutaYuklama";
import type { NarxValyutasi } from "@/lib/narxValyutasi";
import { TANNARX_KASRI } from "@/Pages/Ombor/kirimValyuta";
import { useYagonaValyuta } from "@/lib/valyuta";
import { useTranslation } from "react-i18next";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";

// Server xatosi qaysi maydonga tushadi (mahsulot, variant va narx so'rovlari tanasidagi nomlar).
const XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  barcode: { maydonlar: ["barcode"], kodlar: ["barcode"], sozlar: ["barcode", "barkod", "shtrix", "штрих"] },
  article: { maydonlar: ["article"], kodlar: ["article"], sozlar: ["artikul", "артикул"] },
  categoryId: { maydonlar: ["categoryId"], kodlar: ["category"], sozlar: ["kategoriya", "категори"] },
  unitId: { maydonlar: ["unitId"], kodlar: ["unit"], sozlar: ["o'lchov birlig", "единиц"] },
  costPrice: { maydonlar: ["costPrice"], kodlar: ["cost"] },
  retailPrice: { maydonlar: ["retailPrice"], kodlar: ["retail"] },
  wholesalePrice: { maydonlar: ["wholesalePrice"], kodlar: ["wholesale"] },
  name: { maydonlar: ["name"] },
};

// Hisobotdan ochilgan mahsulot real katalog endpointlari orqali tahrirlanadi.

function tasodifiyRaqam(uzunlik: number) {
  let natija = "";
  for (let i = 0; i < uzunlik; i++) natija += Math.floor(Math.random() * 10);
  return natija;
}

export default function MahsulotModal({
  mahsulot,
  onClose,
}: {
  mahsulot: Maxsulot;
  onClose: () => void;
}) {
  const { kategoriyalar } = useHisobotRealData();
  const { t } = useTranslation("mahsulotlar");
  const fx = useMaydonXatolari(XATO_QOIDALARI);
  const [nomi, setNomi] = useState(mahsulot.nomi);
  const [barkod, setBarkod] = useState(mahsulot.barkod);
  const [artikul, setArtikul] = useState(mahsulot.artikul);
  const [birlik, setBirlik] = useState(mahsulot.birlik);
  const [kategoriya, setKategoriya] = useState(mahsulot.categoryId);
  const [faol, setFaol] = useState(true);
  const [rasm, setRasm] = useState("");
  const [atribut, setAtribut] = useState("");
  const [tanNarx, setTanNarx] = useState(String(mahsulot.tanNarx));
  const [sotuvNarx, setSotuvNarx] = useState(String(mahsulot.sotuvNarx));
  const [ulgurji, setUlgurji] = useState(String(mahsulot.ulgurjiNarx));
  const [asosiyMahsulot, setAsosiyMahsulot] = useState<Mahsulot | null>(null);
  const [modifikatsiya, setModifikatsiya] = useState<MahsulotModifikatsiyasi | null>(null);
  const [birliklar, setBirliklar] = useState<OlchovBirligi[]>([]);
  const [rasmFayli, setRasmFayli] = useState<File | null>(null);
  const [saqlanmoqda, setSaqlanmoqda] = useState(false);
  const [xato, setXato] = useState("");
  const rasmInput = useRef<HTMLInputElement | null>(null);
  // Bir valyutali rejimda (Faqat so'm / Faqat dollar) narxlar doim rejim valyutasida; ikki valyutada har narx o'z valyutasida.
  const yagona = useYagonaValyuta();
  const narxValyutalari = narxQoralamaValyutalari(modifikatsiya?.price, yagona);
  // Bir valyutali rejimda boshqa valyutada saqlangan narx: summalarni tekshirish haqida ogohlantiriladi (Mahsulotlar sahifasidagi kabi).
  const valyutaOzgardi = rejimgaMosEmasNarx(modifikatsiya?.price, yagona);

  useEffect(() => {
    let active = true;
    Promise.all([mahsulotlarApi.olish(mahsulot.id), modifikatsiyalarApi.royxat(mahsulot.id), birliklarApi.royxat()])
      .then(([product, modifications, units]) => {
        if (!active) return;
        const main = modifications[0] ?? null;
        setAsosiyMahsulot(product);
        setModifikatsiya(main);
        setBirliklar(units);
        setNomi(product.name);
        setKategoriya(product.categoryId);
        setBirlik(product.unitId);
        setFaol(product.isActive);
        setBarkod(main?.barcode ?? product.barcode ?? "");
        setArtikul(main?.article ?? product.article ?? "");
        setRasm(main?.imageUrl ?? product.imageUrl ?? "");
        setTanNarx(String(main?.price?.costPrice ?? 0));
        setSotuvNarx(String(main?.price?.retailPrice ?? 0));
        setUlgurji(String(main?.price?.wholesalePrice ?? 0));
      })
      .catch((error) => setXato(getApiErrorMessage(error)));
    return () => { active = false; };
  }, [mahsulot.id]);

  // Ustama sotuv narxidan hisoblanadi: (sotuv − kelish) ÷ sotuv × 100.
  const ustamaQiymati = ustamaFoizi(Number(tanNarx), Number(sotuvNarx));
  const ustama = ustamaQiymati === null ? "" : ustamaQiymati.toFixed(1);

  function rasmTanlash(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    setRasmFayli(file);
    setRasm(URL.createObjectURL(file));
  }

  async function saqlash() {
    if (!asosiyMahsulot) return;
    // Majburiy maydonlar: bo'shlari o'z maydoni ostida ko'rsatiladi (saqlash avvalgidek to'xtaydi).
    const majburiy: Record<string, string> = {};
    if (!nomi.trim()) majburiy.name = t("validation.nameRequired");
    if (!kategoriya) majburiy.categoryId = t("validation.categoryRequired");
    if (!birlik) majburiy.unitId = t("validation.unitRequired");
    // Bir valyutali rejimda narxning faqat bir qismi o'zgartirilsa, boshqa valyutada saqlangan va tegilmagan narx (masalan "Faqat so'm"da
    // $8 tannarx) jimgina "8 so'm" bo'lib ketmasin: shu maydonlarda narxni rejim valyutasida qayta kiritish so'raladi (Mahsulotlar'dagi kabi).
    // Tekshiruv birinchi so'rovdan oldin: aks holda nom saqlanib, narx xato bilan qolardi.
    if (modifikatsiya && yagona) {
      const raqamlar = { costPrice: Number(tanNarx) || 0, retailPrice: Number(sotuvNarx) || 0, wholesalePrice: Number(ulgurji) || 0 };
      for (const maydon of ozgarmaganBoshqaValyutaMaydonlar(raqamlar, modifikatsiya.price, yagona)) {
        majburiy[maydon] = t(`currencyMode.reenterPrice.${yagona}`);
      }
    }
    fx.ornat(majburiy);
    if (Object.keys(majburiy).length > 0) return;
    setSaqlanmoqda(true);
    setXato("");
    try {
      const uploaded = rasmFayli ? await mediaApi.yuklash(rasmFayli) : null;
      await mahsulotlarApi.yangilash(asosiyMahsulot.id, {
        name: nomi.trim(), categoryId: kategoriya, unitId: birlik,
        imageUrl: uploaded?.imageUrl ?? asosiyMahsulot.imageUrl ?? undefined,
        barcode: barkod.trim() || undefined, article: artikul.trim() || undefined, isActive: faol,
      });
      if (modifikatsiya) {
        await modifikatsiyalarApi.yangilash(modifikatsiya.id, {
          name: modifikatsiya.name ?? undefined, params: modifikatsiya.params ?? undefined, barcode: barkod.trim(),
          article: artikul.trim() || undefined,
          imageUrl: uploaded?.imageUrl ?? modifikatsiya.imageUrl ?? undefined,
        });
        // Narx faqat raqamlari haqiqatan o'zgarganda yuboriladi (narx yo'q bo'lsa — biror narx kiritilganda). Aks holda faqat nomi
        // tuzatilgan mahsulotning boshqa valyutadagi eski narxi (masalan, 9 000 so'm) jimgina rejim valyutasiga ($9 000) o'tib qolardi.
        const saqlangan = modifikatsiya.price;
        const raqamlar = {
          costPrice: Number(tanNarx) || 0, retailPrice: Number(sotuvNarx) || 0,
          wholesalePrice: Number(ulgurji) || 0,
        };
        const teng = (a: number, b?: number | string | null) => a === (Number(b) || 0);
        const narxOzgardi = saqlangan
          ? !teng(raqamlar.costPrice, saqlangan.costPrice) || !teng(raqamlar.retailPrice, saqlangan.retailPrice)
            || !teng(raqamlar.wholesalePrice, saqlangan.wholesalePrice)
          : raqamlar.costPrice > 0 || raqamlar.retailPrice > 0 || raqamlar.wholesalePrice > 0;
        if (narxOzgardi) {
          // Narxlar bu oynada valyutasiz tahrirlanadi: ikki valyutada har narxning saqlangan valyutasi o'zgarmaydi (yangi narx — backend
          // standarti), bir valyutali rejimda esa uchala narx ham rejim valyutasida yuboriladi (boshqasini backend rad etadi).
          const valyutalar = saqlangan || yagona ? narxQoralamaValyutalari(saqlangan, yagona) : {};
          await modifikatsiyalarApi.narxYangilash(modifikatsiya.id, { ...raqamlar, ...valyutalar });
        }
      }
      onClose();
    } catch (error) {
      setXato(getApiErrorMessage(error));
      fx.serverdan((error as { response?: { data?: unknown } })?.response?.data);
    } finally {
      setSaqlanmoqda(false);
    }
  }

  function rasmTashlandi(e: DragEvent) {
    e.preventDefault();
    rasmTanlash(e.dataTransfer.files?.[0]);
  }

  return (
    <AppModal>
      <form
        onSubmit={(e) => { e.preventDefault(); void saqlash(); }}
        className="scrollbar-hidden max-h-[94dvh] w-full max-w-[min(1200px,calc(100vw-32px))] overflow-y-auto rounded-[30px] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-gray-100 px-6 py-5">
          <div className="flex min-w-0 items-center gap-4">
            <button aria-label={t("common:actions.close")}
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-600 hover:bg-orange-500 hover:text-white"
            >
              <X size={18} />
            </button>
            <h2 className="truncate text-2xl font-black">{t("hisobotModal.title")}</h2>
          </div>
        </div>

        <div className="px-6 py-6">
          {(fx.tepadagi || (!fx.bor && xato)) && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">{fx.tepadagi || xato}</p>}
          <section className="space-y-5">
            <div className="flex items-center gap-4">
              <h3 className="text-xl font-black">{t("hisobotModal.main")}</h3>
              <div className="h-px flex-1 bg-gray-100" />
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <div className="space-y-4">
                <XatoliMaydon xato={fx.xato("name")}>
                <label className="block text-sm font-black text-gray-500">
                  {t("hisobotModal.name")}
                  <div className="relative mt-2">
                    <input value={nomi} onChange={(e) => { setNomi(e.target.value); fx.tozala("name"); }} className="input pr-16" placeholder={t("hisobotModal.namePlaceholder")} />
                    <button
                      type="button"
                      onClick={() => { setNomi(mahsulot.nomi); fx.tozala("name"); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-2 py-1.5 text-xs font-black text-orange-600 hover:bg-orange-50"
                    >
                      {t("hisobotModal.quick")}
                    </button>
                  </div>
                </label>
                </XatoliMaydon>
                <XatoliMaydon xato={fx.xato("article")}>
                <label className="block text-sm font-black text-gray-500">
                  {t("hisobotModal.article")}
                  <div className="relative mt-2">
                    <input value={artikul} onChange={(e) => { setArtikul(e.target.value); fx.tozala("article"); }} className="input pr-16" placeholder={t("hisobotModal.articlePlaceholder")} />
                    <button
                      type="button"
                      onClick={() => { setArtikul(`${nomi.slice(0, 3).toUpperCase()}-${tasodifiyRaqam(6)}`); fx.tozala("article"); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-2 py-1.5 text-xs font-black text-orange-600 hover:bg-orange-50"
                    >
                      {t("hisobotModal.generate")}
                    </button>
                  </div>
                </label>
                </XatoliMaydon>
              </div>

              <div className="space-y-4">
                <XatoliMaydon xato={fx.xato("barcode")}>
                <label className="block text-sm font-black text-gray-500">
                  {t("hisobotModal.barcode")}
                  <div className="relative mt-2">
                    <input value={barkod} onChange={(e) => { setBarkod(e.target.value); fx.tozala("barcode"); }} className="input pr-16" placeholder={t("hisobotModal.barcode")} />
                    <button
                      type="button"
                      onClick={() => { setBarkod(tasodifiyRaqam(13)); fx.tozala("barcode"); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-2 py-1.5 text-xs font-black text-orange-600 hover:bg-orange-50"
                    >
                      {t("hisobotModal.generate")}
                    </button>
                  </div>
                </label>
                </XatoliMaydon>
                <XatoliMaydon xato={fx.xato("categoryId")}>
                <label className="block text-sm font-black text-gray-500">
                  {t("hisobotModal.category")}
                  <AppSelect value={kategoriya} onChange={(e) => { setKategoriya(e.target.value); fx.tozala("categoryId"); }} className="input mt-2">
                    <option value="">{t("hisobotModal.categoryOption")}</option>
              {kategoriyalar.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nomi}
                      </option>
                    ))}
                  </AppSelect>
                </label>
                </XatoliMaydon>
              </div>

              <div className="space-y-4">
                <XatoliMaydon xato={fx.xato("unitId")}>
                <div className="block text-sm font-black text-gray-500">
                  <p>{t("hisobotModal.unit")}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <AppSelect value={birlik} onChange={(e) => { setBirlik(e.target.value); fx.tozala("unitId"); }} className="input min-w-0 flex-1">
                      {birliklar.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </AppSelect>
                    <button
                      type="button"
                      onClick={() => setFaol(!faol)}
                      aria-label={t("hisobotModal.toggleActive")}
                      className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition ${
                        faol ? "bg-orange-500 shadow-sm shadow-orange-100" : "bg-gray-200"
                      }`}
                    >
                      <span className={`h-6 w-6 rounded-full bg-white shadow transition ${faol ? "translate-x-6" : "translate-x-0"}`} />
                    </button>
                  </div>
                </div>
                </XatoliMaydon>

                <div className="space-y-2">
                  <p className="text-sm font-black text-gray-500">{t("hisobotModal.photo")}</p>
                  <input ref={rasmInput} type="file" accept="image/*" onChange={(e) => rasmTanlash(e.target.files?.[0])} className="hidden" />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => rasmInput.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") rasmInput.current?.click();
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={rasmTashlandi}
                    className="flex min-h-[108px] cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-gray-200 bg-gray-100 px-4 py-4 text-center transition hover:border-orange-200 hover:bg-orange-50/40"
                  >
                    {rasm ? (
                      <div className="relative">
                        <img src={rasm} alt={t("hisobotModal.imageAlt")} className="max-h-24 rounded-2xl object-contain" />
                        <button aria-label={t("common:actions.remove")}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRasm("");
                          }}
                          className="absolute -right-3 -top-3 flex h-7 w-7 items-center justify-center rounded-full bg-white text-red-500 shadow-lg ring-1 ring-red-100 hover:bg-red-500 hover:text-white"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-orange-500 shadow-sm">
                          <ImagePlus size={20} />
                        </div>
                        <p className="text-sm font-black text-gray-600">{t("hisobotModal.dropImage")}</p>
                        <p className="text-sm font-black text-orange-600">{t("hisobotModal.clickToChoose")}</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-4">
                <h3 className="text-xl font-black">{t("hisobotModal.variations")}</h3>
                <div className="h-px flex-1 bg-gray-100" />
              </div>
              <div>
                <p className="text-sm font-black text-gray-500">{t("hisobotModal.chooseAttribute")}</p>
                <p className="mt-1 text-xs font-bold text-gray-400">{t("hisobotModal.attributeExample")}</p>
                <div className="mt-3 max-w-md space-y-2">
                  <div className="relative">
                    <input value={atribut} onChange={(e) => setAtribut(e.target.value)} className="input pr-12" placeholder={t("hisobotModal.attributePlaceholder")} />
                    <ChevronDown size={17} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>
                  {atribut.trim() ? (
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-2xl bg-gray-100 px-4 py-3 text-left text-sm font-black text-gray-600 hover:bg-orange-50 hover:text-orange-600"
                    >
                      <Plus size={16} />
                      {t("hisobotModal.addAttribute", { name: atribut.trim() })}
                    </button>
                  ) : (
                    <div className="rounded-2xl bg-gray-50 px-4 py-3 text-center text-sm font-bold text-gray-400">
                      {t("hisobotModal.noVariants")}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-[24px] border border-orange-100 bg-orange-50/30 p-4">
                <div className="mb-4">
                  <p className="text-base font-black text-gray-700">{t("hisobotModal.mainVariantPrices")}</p>
                  <p className="mt-1 text-sm font-bold text-gray-400">
                    {t("hisobotModal.mainVariantHint")}
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <XatoliMaydon xato={fx.xato("costPrice")}><Narx label={t("hisobotModal.costPrice")} valyuta={narxValyutalari.costCurrency} value={tanNarx} kasr={TANNARX_KASRI} onChange={(v) => { setTanNarx(v); fx.tozala("costPrice"); }} /></XatoliMaydon>
                  <label className="block text-xs font-black uppercase tracking-[0.06em] text-gray-500">
                    {t("hisobotModal.markup")}
                    <div className="relative mt-2">
                      <input value={ustama} readOnly className="input pr-10 bg-gray-50" />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">%</span>
                    </div>
                  </label>
                  <XatoliMaydon xato={fx.xato("retailPrice")}><Narx label={t("hisobotModal.salePrice")} valyuta={narxValyutalari.retailCurrency} value={sotuvNarx} onChange={(v) => { setSotuvNarx(v); fx.tozala("retailPrice"); }} /></XatoliMaydon>
                  <XatoliMaydon xato={fx.xato("wholesalePrice")}><Narx label={t("hisobotModal.wholesalePrice")} valyuta={narxValyutalari.wholesaleCurrency} value={ulgurji} onChange={(v) => { setUlgurji(v); fx.tozala("wholesalePrice"); }} /></XatoliMaydon>
                </div>
                {valyutaOzgardi && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700">{t("currencyMode.priceConverted", { currency: yagona })}</p>}
              </div>
            </div>
          </section>

          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="h-11 rounded-2xl bg-gray-100 px-5 font-bold">
              {t("actions.cancel")}
            </button>
            <button disabled={saqlanmoqda || !asosiyMahsulot} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-orange-500 px-6 font-black text-white disabled:opacity-50">
              {saqlanmoqda ? t("hisobotModal.saving") : t("actions.save")}
            </button>
          </div>
        </div>
      </form>
    </AppModal>
  );
}

// valyuta — narxning valyutasi: bir valyutali rejimda rejim valyutasi, ikki valyutada shu narxning saqlangan valyutasi.
// kasr — tan narx 4 xona ($0.5625), sotuv/ulgurji 2 xona (SummaMaydoni odati).
function Narx({ label, valyuta, value, onChange, kasr }: { label: string; valyuta: NarxValyutasi; value: string; onChange: (v: string) => void; kasr?: number }) {
  const { t } = useTranslation("mahsulotlar");
  return (
    <label className="block text-xs font-black uppercase tracking-[0.06em] text-gray-500">
      {label}
      <div className="relative mt-2">
        <SummaMaydoni value={value} onChange={onChange} kasr={kasr} className="input pr-14" placeholder="0" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">{valyuta === "USD" ? "$" : t("hisobotModal.som")}</span>
      </div>
    </label>
  );
}

