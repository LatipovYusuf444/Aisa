import { useState, type RefObject } from "react";
import { LoaderCircle, MapPin, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { obyektlarApi } from "@/api/obyektApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { rolniNormallashtirish } from "@/lib/roles";
import { avansBormi, type MijozObyekti, type ObyektQisqa } from "@/types/obyekt";
import SavdoSelect, { type SavdoSelectOption } from "./SavdoSelect";
import { pulniFormatlash } from "./savdoYordamchilari";

type ObyektTanloviProps = {
  /** Obyektlar shu mijozniki: "+ Obyekt qo'shish" shu mijozga yozadi. */
  customerId: string;
  /** Faol (arxivda bo'lmagan) obyektlar: sotuvga faqat shular yoziladi. */
  obyektlar: readonly MijozObyekti[];
  value: string;
  onChange: (obyektId: string) => void;
  /** Saqlangan obyekt (qoralamada): faol ro'yxatda bo'lmasa (arxivga olingan) nomi bilan ogohlantirish chiqadi. */
  saqlangan?: ObyektQisqa | null;
  xato?: string;
  /** Yorliq yonida "*" (tasdiqlash oldidan). */
  majburiy?: boolean;
  tozalashMumkinmi?: boolean;
  yuklanmoqda?: boolean;
  yuklashXatosi?: boolean;
  onQaytaYuklash?: () => void;
  /** Berilsa va rol ruxsat bersa (omborchi emas) — ro'yxat pastida "+ Obyekt qo'shish": yaratiladi va tanlanadi. */
  onQoshildi?: (obyekt: MijozObyekti) => void;
  /** Maydon ostidagi kulrang izoh (masalan, "Tasdiqlashdan oldin obyekt tanlanishi kerak"). */
  izoh?: string;
  yorliqKlassi?: string;
  buttonClassName?: string;
  className?: string;
  dropdownBoundaryRef?: RefObject<HTMLElement | null>;
  dropdownClassName?: string;
};

const standartYorliq = "text-sm font-semibold text-slate-600";
const standartTugma = "h-11 rounded-xl border-2 border-slate-300 px-3.5 text-sm shadow-none hover:shadow-none focus:border-[#2563EB]";

/** Obyekt qatori yorlig'i: nom · qarz · avans (har biri o'z valyutasida, o'girilmaydi). */
function obyektTafsiloti(obyekt: MijozObyekti, t: (kalit: string, qiymat?: Record<string, unknown>) => string) {
  const qarzlar = (obyekt.debt ?? []).filter((item) => Number(item.amount) > 0);
  const qismlar = qarzlar.map((item) => t("obyekt.debtShort", { summa: pulniFormatlash(item.amount, item.currency) }));
  if (avansBormi(obyekt.advance)) qismlar.push(t("obyekt.advanceShort", { summa: pulniFormatlash(obyekt.advance.amount, obyekt.advance.currency) }));
  return qismlar.join(" · ");
}

// Mijoz obyekti (qurilish joyi) tanlovi: sotuv formasi, POS (doimiy mijoz), tasdiqlash va to'lov oynalari. Faqat mijozning faol obyekti
// bo'lganda chiziladi (chaqiruvchi tekshiradi) — obyekti yo'q mijoz uchun forma avvalgidek qoladi.
export default function ObyektTanlovi({
  customerId,
  obyektlar,
  value,
  onChange,
  saqlangan,
  xato,
  majburiy = false,
  tozalashMumkinmi = false,
  yuklanmoqda = false,
  yuklashXatosi = false,
  onQaytaYuklash,
  onQoshildi,
  izoh,
  yorliqKlassi = standartYorliq,
  buttonClassName = standartTugma,
  className = "",
  dropdownBoundaryRef,
  dropdownClassName = "min-w-[280px]",
}: ObyektTanloviProps) {
  const { t } = useTranslation("savdo_yangi");
  const rol = useAuthProfileStore((state) => state.profil?.role);
  // Obyekt yaratish: kassir, admin, direktor (omborchi faqat ko'radi).
  const qoshaOladi = Boolean(onQoshildi) && ["KASSIR", "ADMIN", "DIREKTOR"].includes(rolniNormallashtirish(rol));
  const [yangiNom, setYangiNom] = useState<string | null>(null);
  const [yangiXato, setYangiXato] = useState("");
  const [saqlanmoqda, setSaqlanmoqda] = useState(false);
  // Hozirgina qo'shilgan obyekt: ro'yxat qayta yuklanguncha nomi ko'rinib tursin.
  const [qoshilgan, setQoshilgan] = useState<MijozObyekti | null>(null);

  const tf = (kalit: string, qiymat?: Record<string, unknown>) => String(t(kalit, qiymat));
  const options: SavdoSelectOption[] = obyektlar.map((obyekt) => {
    const tafsilot = obyektTafsiloti(obyekt, tf);
    return {
      value: obyekt.id,
      searchLabel: obyekt.name,
      nomlar: [obyekt.name],
      label: (
        <span className="flex min-w-0 flex-col items-start text-left">
          <span className="truncate font-semibold text-slate-800">{obyekt.name}</span>
          {(tafsilot || obyekt.address) && (
            <span className="truncate text-[11px] font-medium text-slate-500">{[tafsilot, obyekt.address].filter(Boolean).join(" · ")}</span>
          )}
        </span>
      ),
    };
  });
  const tanlangan = obyektlar.find((obyekt) => obyekt.id === value);
  // Saqlangan obyekt endi faol emas (arxivga olingan): tasdiqlashga yaramaydi — boshqasini tanlash so'raladi.
  const yangiQoshilgan = value && qoshilgan?.id === value ? qoshilgan : null;
  const arxivdagi = !tanlangan && !yangiQoshilgan && value && !yuklanmoqda && saqlangan?.id === value ? saqlangan : null;
  const tanlanganYorliq = tanlangan?.name ?? yangiQoshilgan?.name ?? (value && saqlangan?.id === value ? saqlangan.name : undefined);

  async function yaratish() {
    const nom = (yangiNom ?? "").trim();
    if (!nom) {
      setYangiXato(tf("obyekt.nameRequired"));
      return;
    }
    if (saqlanmoqda) return;
    setSaqlanmoqda(true);
    setYangiXato("");
    try {
      const yangi = await obyektlarApi.yaratish(customerId, { name: nom.slice(0, 120) });
      setYangiNom(null);
      setQoshilgan(yangi);
      onQoshildi?.(yangi);
    } catch (error) {
      setYangiXato(getApiErrorMessage(error));
    } finally {
      setSaqlanmoqda(false);
    }
  }

  return (
    <XatoliMaydon xato={xato} className={className}>
      <div className="grid gap-1.5" data-obyekt-tanlovi>
        <span className={yorliqKlassi}>
          {t("common:obyekt.label")}
          {majburiy && <span className="ml-0.5 text-red-500" aria-hidden>*</span>}
        </span>
        <div className="relative">
          <MapPin size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400" />
          <SavdoSelect
            value={value}
            onChange={(id) => { setYangiNom(null); onChange(id); }}
            klaviatura
            placeholder={yuklanmoqda ? t("common:obyekt.loading") : t("common:obyekt.choose")}
            className="w-full"
            buttonClassName={`${buttonClassName} pl-10 ${arxivdagi ? "!border-amber-400" : ""}`}
            options={options}
            selectedLabel={tanlanganYorliq}
            boshNatijaAmali={qoshaOladi ? { label: t("common:obyekt.add"), doim: true, onClick: (matn) => { setYangiXato(""); setYangiNom(matn); } } : undefined}
            dropdownClassName={dropdownClassName}
            dropdownBoundaryRef={dropdownBoundaryRef}
            portal
          />
        </div>
        {arxivdagi && (
          <p role="status" className="text-xs font-semibold leading-5 text-amber-700">
            {t("obyekt.archivedSaved", { nom: arxivdagi.name || t("common:obyekt.label") })}
          </p>
        )}
        {tozalashMumkinmi && value && (
          <button type="button" onClick={() => { setYangiNom(null); onChange(""); }} className="w-fit text-xs font-bold text-[#2563EB] hover:underline">
            {t("obyekt.clear")}
          </button>
        )}
        {yuklashXatosi && (
          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-red-600">
            {t("common:obyekt.loadFailed")}
            {onQaytaYuklash && (
              <button type="button" onClick={onQaytaYuklash} className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline">
                <RotateCcw size={12} aria-hidden />
                {t("common:obyekt.retry")}
              </button>
            )}
          </p>
        )}
        {izoh && !xato && !arxivdagi && <p className="text-xs font-semibold leading-5 text-amber-700">{izoh}</p>}
        {yangiNom !== null && (
          <div className="mt-1 grid gap-2 rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200 sm:grid-cols-[minmax(0,1fr)_auto]" data-obyekt-yaratish>
            <input
              value={yangiNom}
              maxLength={120}
              autoFocus
              placeholder={t("obyekt.newName")}
              aria-label={t("obyekt.newName")}
              onChange={(event) => { setYangiXato(""); setYangiNom(event.target.value); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); void yaratish(); }
                if (event.key === "Escape") { event.stopPropagation(); setYangiNom(null); }
              }}
              className="h-10 w-full min-w-0 rounded-lg border-2 border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-[#2563EB]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saqlanmoqda}
                onClick={() => void yaratish()}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-bold text-white disabled:opacity-60 sm:flex-none"
              >
                {saqlanmoqda && <LoaderCircle size={14} className="animate-spin" aria-hidden />}
                {t("obyekt.save")}
              </button>
              <button
                type="button"
                disabled={saqlanmoqda}
                onClick={() => setYangiNom(null)}
                className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-600 disabled:opacity-60 sm:flex-none"
              >
                {t("obyekt.cancel")}
              </button>
            </div>
            {yangiXato && <p role="alert" className="text-xs font-bold text-red-600 sm:col-span-2">{yangiXato}</p>}
          </div>
        )}
      </div>
    </XatoliMaydon>
  );
}
