import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, LoaderCircle, Pencil, X } from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import { valyutaApi } from "@/api/valyutaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { ENG_KAM_KURS } from "@/lib/kursChegarasi";
import { foydalanuvchiAdminmi } from "@/lib/roles";
import { muvaffaqiyatXabari } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useValyutaStore } from "@/lib/valyuta";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { bugungiToshkentKuni } from "@/lib/hujjatSanasi";

type Valyuta = "UZS" | "USD";

const kursMatni = (kurs: number) => kurs.toLocaleString("uz-UZ", { maximumFractionDigits: 2 });
const sanaMatni = (iso: string) => iso.split("-").reverse().join(".");

/**
 * Yangi savdo: valyuta segmenti [UZS so'm] [USD $] (mijoz maydoni ostida) va kurs. Backend: valyutalar faqat UZS va USD; savdoga qo'lda kurs
 * yo'q — kurs savdo tasdiqlangan kunning kunlik kursidan olinadi (GET /settings/exchange-rates/effective). Kurs kiritilmagan bo'lsa
 * ogohlantirish + ADMIN/DIREKTOR uchun "Kurs kiritish" (PUT /settings/exchange-rates/:date). Bir valyutali rejimda ko'rsatilmaydi.
 */
export default function SotuvValyutaTanlovi({ valyuta, onChange, usdMumkin, asosiy, xato, onKursSaqlandi }: {
  valyuta: Valyuta;
  onChange: (valyuta: Valyuta) => void;
  usdMumkin: boolean;
  asosiy: Valyuta;
  xato?: string;
  /** Yangi kurs saqlangach (savatdagi katalog narxlari shu kurs bilan qayta hisoblanishi uchun). */
  onKursSaqlandi?: (kurs: number) => void;
}) {
  const { t } = useTranslation("savdo_yangi");
  const kurs = useValyutaStore((s) => s.kurs);
  const kursBor = useValyutaStore((s) => s.kursBor && s.kurs > 0);
  const kursSanasi = useValyutaStore((s) => s.kursSanasi);
  const bugunStore = useValyutaStore((s) => s.bugun);
  const profil = useAuthProfileStore((s) => s.profil);
  const kirita = foydalanuvchiAdminmi(profil);
  const [oyna, setOyna] = useState(false);
  const bugun = bugunStore ?? bugungiToshkentKuni();
  const eskiKurs = kursBor && Boolean(kursSanasi) && kursSanasi !== bugun;
  const boshqaValyuta = valyuta !== asosiy;

  return (
    <div className="grid gap-2" data-sotuv-valyutasi>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="radiogroup" aria-label={t("note.currencyLabel")} className="inline-flex shrink-0 rounded-2xl bg-slate-100 p-1">
          {(["UZS", "USD"] as const).map((kod) => {
            const yopiq = kod === "USD" && !usdMumkin && valyuta !== "USD";
            return (
              <button
                key={kod}
                type="button"
                role="radio"
                aria-checked={valyuta === kod}
                data-valyuta-tugmasi={kod}
                disabled={yopiq}
                title={yopiq ? t("valyutaTanlovi.kursYoq") : undefined}
                onClick={() => onChange(kod)}
                className={cn(
                  "h-9 rounded-xl px-4 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-45",
                  valyuta === kod ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800",
                )}
              >
                {t(kod === "UZS" ? "valyutaTanlovi.uzs" : "valyutaTanlovi.usd")}
              </button>
            );
          })}
        </div>
        {boshqaValyuta && kursBor && (
          <span data-sotuv-kursi className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600">
            {t("valyutaTanlovi.kurs", { kurs: kursMatni(kurs) })}
            {kirita && (
              <button type="button" onClick={() => setOyna(true)} aria-label={t("valyutaTanlovi.kursKiritish")} title={t("valyutaTanlovi.kursKiritish")} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#2563EB]">
                <Pencil size={14} />
              </button>
            )}
          </span>
        )}
      </div>

      {/* Kurs umuman yo'q: dollarda sotib bo'lmaydi. Kurs eski (bugungisi kiritilmagan): ogohlantirish, savdo baribir mumkin. */}
      {(!kursBor || (boshqaValyuta && eskiKurs)) && (
        <div role="status" className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2 text-xs font-semibold leading-5 ring-2", !kursBor ? "bg-rose-50 text-rose-700 ring-rose-100" : "bg-amber-50 text-amber-800 ring-amber-100")}>
          <span className="inline-flex min-w-0 flex-1 items-start gap-1.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
            <span>{!kursBor ? (kirita ? t("valyutaTanlovi.kursYoq") : t("valyutaTanlovi.kursYoqKassir")) : t("valyutaTanlovi.eskiKurs", { sana: sanaMatni(kursSanasi ?? "") })}</span>
          </span>
          {kirita && <button type="button" data-kurs-kiritish onClick={() => setOyna(true)} className="h-8 shrink-0 rounded-lg bg-white px-3 text-xs font-black text-[#2563EB] ring-1 ring-slate-200 hover:bg-slate-50">{t("valyutaTanlovi.kursKiritish")}</button>}
        </div>
      )}
      {boshqaValyuta && kursBor && !eskiKurs && <p className="text-xs font-medium text-slate-500">{t("valyutaTanlovi.tasdiqIzoh")}</p>}
      {xato && <p role="alert" className="text-xs font-semibold text-rose-600">{xato}</p>}

      {oyna && <KursKiritishOynasi sana={bugun} joriy={kursBor && !eskiKurs ? kurs : 0} onYopish={() => setOyna(false)} onSaqlandi={onKursSaqlandi} />}
    </div>
  );
}

/** Bugungi dollar kursini kiritish (ADMIN/DIREKTOR): PUT /settings/exchange-rates/:date { rate }, keyin store kursi yangilanadi. */
function KursKiritishOynasi({ sana, joriy, onYopish, onSaqlandi }: { sana: string; joriy: number; onYopish: () => void; onSaqlandi?: (kurs: number) => void }) {
  const { t } = useTranslation("savdo_yangi");
  const kursniYuklash = useValyutaStore((s) => s.kursniYuklash);
  const [qiymat, setQiymat] = useState(joriy > 0 ? String(joriy) : "");
  const [xato, setXato] = useState("");
  const [band, setBand] = useState(false);

  async function saqlash(event: FormEvent) {
    event.preventDefault();
    // Oyna portal orqali chiziladi, lekin React daraxtida Yangi savdo formasining ichida: submit hodisasi tashqi formaga
    // chiqib, butun savdoni saqlab yubormasin.
    event.stopPropagation();
    const kurs = Number(qiymat.replace(/\s/g, "").replace(",", "."));
    if (!qiymat.trim() || !Number.isFinite(kurs) || kurs <= 0) { setXato(t("valyutaTanlovi.oyna.bosh")); return; }
    if (kurs < ENG_KAM_KURS) { setXato(t("valyutaTanlovi.oyna.kam", { min: ENG_KAM_KURS.toLocaleString("uz-UZ") })); return; }
    setBand(true);
    setXato("");
    try {
      await valyutaApi.kursniBelgilash(sana, kurs);
      await kursniYuklash();
      muvaffaqiyatXabari(t("valyutaTanlovi.oyna.saqlandi", { kurs: kursMatni(kurs) }));
      onSaqlandi?.(kurs);
      onYopish();
    } catch (error) {
      setXato(getApiErrorMessage(error));
    } finally {
      setBand(false);
    }
  }

  return (
    <AppModal onClose={onYopish} actionRail={false}>
      <form
        onSubmit={saqlash}
        // Esc faqat shu oynani yopadi (Yangi savdo oynasi ochiq qoladi).
        onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onYopish(); } }}
        noValidate
        data-kurs-oynasi
        className="w-full max-w-sm rounded-[24px] bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">{t("valyutaTanlovi.oyna.sarlavha")}</h2>
            <p className="text-xs font-semibold text-slate-500">{sanaMatni(sana)}</p>
          </div>
          <button type="button" onClick={onYopish} aria-label={t("valyutaTanlovi.oyna.bekor")} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200"><X size={16} /></button>
        </div>
        <label className="mt-4 grid gap-1.5">
          <span className="text-sm font-bold text-slate-700">{t("valyutaTanlovi.oyna.maydon")}</span>
          <div className="relative">
            <input autoFocus inputMode="decimal" value={qiymat} onChange={(e) => { setQiymat(e.target.value.replace(/[^\d.,\s]/g, "")); setXato(""); }} aria-invalid={Boolean(xato) || undefined} placeholder="12 850" className={cn("input h-12 w-full pr-14 text-lg font-black", xato && "border-rose-300 ring-2 ring-rose-100")} />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">{t("valyutaTanlovi.som")}</span>
          </div>
        </label>
        {xato && <p role="alert" className="mt-1.5 text-sm font-semibold text-rose-600">{xato}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onYopish} className="h-11 rounded-2xl bg-slate-100 px-5 font-bold text-slate-700">{t("valyutaTanlovi.oyna.bekor")}</button>
          <button type="submit" disabled={band} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#2563EB] px-5 font-black text-white hover:bg-[#1D4ED8] disabled:opacity-50">{band && <LoaderCircle size={16} className="animate-spin" />}{t("valyutaTanlovi.oyna.saqlash")}</button>
        </div>
      </form>
    </AppModal>
  );
}
