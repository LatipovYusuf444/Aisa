import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, ExternalLink, LoaderCircle, Send, Unlink } from "lucide-react";
import QrKod from "@/Components/common/QrKod";
import { profilApi } from "@/api/authProfileApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import { muvaffaqiyatXabari } from "@/lib/toast";
import { useAuthProfileStore } from "@/store/authProfileStore";

type Havola = { code: string; expiresAt: string | null; deepLink: string | null };

// TZ 0.1: Profil → "Telegramni ulash". Tugma → POST /auth/me/telegram-link → QR + "Telegramda ochish"; xodim botga /start <kod>
// yuboradi. Ulanguncha har 3 soniyada /auth/me tekshiriladi (telegramLinkedAt), ulangach avtomatik "Ulangan".
// "Uzish" — PATCH /auth/me { telegramId: "" } (backend telegramLinkedAt ni tozalaydi; bot endi bu akkauntga ishonmaydi).
export default function TelegramUlash() {
  const { t } = useTranslation("sozlamalar_uchot");
  const profil = useAuthProfileStore((s) => s.profil);
  const profilniYuklash = useAuthProfileStore((s) => s.profilniYuklash);
  const [havola, setHavola] = useState<Havola | null>(null);
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");
  const ulangan = Boolean(profil?.telegramLinkedAt);

  // Havola ochiq va hali ulanmagan: 3 soniyada bir holat tekshiriladi (profil sahifasi qayta yuklanmasligi uchun to'g'ridan-to'g'ri).
  useEffect(() => {
    if (!havola || ulangan) return;
    let faol = true;
    const taymer = window.setInterval(async () => {
      try {
        const joriy = await profilApi.olish();
        if (faol && joriy?.telegramLinkedAt) {
          window.clearInterval(taymer);
          setHavola(null);
          muvaffaqiyatXabari(t("telegramUlash.ulandi"));
          await profilniYuklash();
        }
      } catch { /* keyingi urinishda */ }
    }, 3000);
    return () => { faol = false; window.clearInterval(taymer); };
  }, [havola, ulangan, profilniYuklash, t]);

  async function ulash() {
    setBand(true);
    setXato("");
    try { setHavola(await profilApi.telegramHavola()); }
    catch (error) { setXato(getApiErrorMessage(error)); }
    finally { setBand(false); }
  }

  async function uzish() {
    if (!(await tasdiqSorash(t("telegramUlash.uzishSorov"))).rozi) return;
    setBand(true);
    setXato("");
    try {
      await profilApi.yangilash({ telegramId: "" }, { muvaffaqiyatniYashirish: true });
      muvaffaqiyatXabari(t("telegramUlash.uzildi"));
      await profilniYuklash();
    } catch (error) {
      setXato(getApiErrorMessage(error));
    } finally {
      setBand(false);
    }
  }

  return (
    <section data-telegram-ulash className="rounded-2xl border border-sky-100 bg-sky-50/50 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white"><Send size={18} aria-hidden /></span>
          <div className="min-w-0">
            <p className="font-black text-slate-800">{t("telegramUlash.sarlavha")}</p>
            {ulangan
              ? <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700"><CheckCircle2 size={15} />{t("telegramUlash.ulangan")}{profil?.telegramId ? ` · ID ${profil.telegramId}` : ""}</p>
              : <p className="mt-0.5 text-sm text-slate-500">{t("telegramUlash.tavsif")}</p>}
          </div>
        </div>
        {ulangan ? (
          <button type="button" disabled={band} onClick={() => void uzish()} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50 disabled:opacity-50">{band ? <LoaderCircle size={15} className="animate-spin" /> : <Unlink size={15} />}{t("telegramUlash.uzish")}</button>
        ) : !havola && (
          <button type="button" disabled={band} onClick={() => void ulash()} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-black text-white hover:bg-sky-700 disabled:opacity-50">{band && <LoaderCircle size={15} className="animate-spin" />}{t("telegramUlash.ulash")}</button>
        )}
      </div>

      {havola && !ulangan && (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl bg-white p-4 sm:flex-row sm:items-start">
          {havola.deepLink && <QrKod qiymat={havola.deepLink} olcham={168} aria-label={t("telegramUlash.qr")} />}
          <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
            {havola.deepLink ? (
              <>
                <p className="text-sm text-slate-600">{t("telegramUlash.qrIzoh")}</p>
                <a href={havola.deepLink} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-sky-600 px-5 font-black text-white hover:bg-sky-700"><ExternalLink size={16} />{t("telegramUlash.ochish")}</a>
              </>
            ) : (
              <p className="text-sm text-slate-600">{t("telegramUlash.botYoq", { kod: havola.code })}</p>
            )}
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400"><LoaderCircle size={13} className="animate-spin" />{t("telegramUlash.kutilmoqda")}</p>
          </div>
        </div>
      )}
      {xato && <p role="alert" className="mt-3 text-sm font-bold text-rose-600">{xato}</p>}
    </section>
  );
}
