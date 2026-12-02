import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Factory, LayoutGrid, ShoppingCart, Users, Warehouse, X, type LucideIcon } from "lucide-react";
import LoadingState from "@/Components/common/LoadingState";
import { platformApi } from "@/api/platformApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { cn } from "@/lib/utils";
import { ozgarganModullar } from "@/lib/modullar";
import type { PlatformKompaniya, PlatformModul, PlatformModulKodi, PlatformModulSaqlash } from "@/types/platform";
import { AdminModal, Belgi, ShakldaTugmalar, XatoXabari, inputKlass } from "./AdminUI";

const IKONKALAR: Record<PlatformModulKodi, LucideIcon> = { POS: ShoppingCart, WMS: Warehouse, ERP: Factory, CRM: Users };

function bugungiSana() {
  const hozir = new Date();
  return `${hozir.getFullYear()}-${String(hozir.getMonth() + 1).padStart(2, "0")}-${String(hozir.getDate()).padStart(2, "0")}`;
}

/** Platforma xodimi: kompaniyaning Kassa / Ombor / ERP / CRM modullarini yoqish-o'chirish va amal qilish muddati. */
export default function KompaniyaModullari({ kompaniya, onYopish }: { kompaniya: PlatformKompaniya; onYopish: () => void }) {
  const { t } = useTranslation("admin");
  const [asl, setAsl] = useState<PlatformModul[] | null>(null);
  const [joriy, setJoriy] = useState<PlatformModul[]>([]);
  const [yuklashXatosi, setYuklashXatosi] = useState("");
  const [xato, setXato] = useState("");
  const [bajarilmoqda, setBajarilmoqda] = useState(false);
  const [urinish, setUrinish] = useState(0);

  useEffect(() => {
    let bekor = false;
    setYuklashXatosi("");
    platformApi.kompaniyalar
      .modullar(kompaniya.id)
      .then((modullar) => {
        if (bekor) return;
        setAsl(modullar);
        setJoriy(modullar);
      })
      .catch((error: unknown) => {
        if (!bekor) setYuklashXatosi(getApiErrorMessage(error));
      });
    return () => {
      bekor = true;
    };
  }, [kompaniya.id, urinish]);

  function ozgartirish(kod: PlatformModulKodi, qism: Partial<PlatformModul>) {
    setXato("");
    setJoriy((royxat) => royxat.map((modul) => (modul.module === kod ? { ...modul, ...qism } : modul)));
  }

  async function saqlash(event: FormEvent) {
    event.preventDefault();
    if (!asl || bajarilmoqda) return;
    const ozgarganlar: PlatformModulSaqlash[] = ozgarganModullar(asl, joriy);
    if (!ozgarganlar.length) return onYopish();
    setBajarilmoqda(true);
    setXato("");
    try {
      await platformApi.kompaniyalar.modullarniSaqlash(kompaniya.id, ozgarganlar);
      onYopish();
    } catch (error) {
      setXato(getApiErrorMessage(error));
    } finally {
      setBajarilmoqda(false);
    }
  }

  const bugun = bugungiSana();

  return (
    <AdminModal sarlavha={t("kompaniyalar.modullar.sarlavha")} tavsif={kompaniya.name} onYopish={onYopish} kenglik="max-w-2xl" ikonka={<LayoutGrid size={20} />}>
      {!asl ? (
        yuklashXatosi ? (
          <div className="space-y-4">
            <XatoXabari matn={yuklashXatosi} />
            <button type="button" onClick={() => setUrinish((n) => n + 1)} className="text-sm font-bold text-orange-600 hover:text-orange-700">
              {t("common.yangilash")}
            </button>
          </div>
        ) : (
          <LoadingState matn={t("common.yuklanmoqda")} ikonka={<LayoutGrid size={24} />} />
        )
      ) : (
        <form onSubmit={(event) => void saqlash(event)} className="space-y-3">
          <p className="text-sm leading-6 text-slate-500">{t("kompaniyalar.modullar.izoh")}</p>
          {joriy.map((modul) => {
            const Ikonka = IKONKALAR[modul.module];
            const oldingi = asl.find((item) => item.module === modul.module);
            const ozgardi = oldingi?.enabled !== modul.enabled || (oldingi?.validUntil ?? null) !== modul.validUntil;
            // O'zgarmagan qatorda serverning `active` qiymati (do'kon vaqt zonasida hisoblangan), o'zgarganida — taxminiy holat.
            const faol = ozgardi ? modul.enabled && (!modul.validUntil || modul.validUntil >= bugun) : modul.active;
            const muddatiOtgan = modul.enabled && !faol;
            const sanaId = `modul-muddat-${modul.module}`;
            return (
              <div key={modul.module} data-modul={modul.module} className={cn("rounded-2xl border p-4 transition", modul.enabled ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50/70")}>
                <div className="flex items-start gap-3">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", modul.enabled ? "bg-orange-50 text-orange-600" : "bg-slate-100 text-slate-400")}>
                    <Ikonka size={19} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-slate-900">{t(`kompaniyalar.modullar.nomlar.${modul.module}`)}</p>
                      {faol ? (
                        <Belgi rang="yashil">{t("kompaniyalar.modullar.holat.faol")}</Belgi>
                      ) : muddatiOtgan ? (
                        <Belgi rang="sariq">{t("kompaniyalar.modullar.holat.muddatiOtgan")}</Belgi>
                      ) : (
                        <Belgi rang="kulrang">{t("kompaniyalar.modullar.holat.ochiq")}</Belgi>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">{t(`kompaniyalar.modullar.tavsif.${modul.module}`)}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={modul.enabled}
                    aria-label={t(`kompaniyalar.modullar.nomlar.${modul.module}`)}
                    onClick={() => ozgartirish(modul.module, { enabled: !modul.enabled })}
                    className={cn(
                      "relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500",
                      modul.enabled ? "bg-emerald-500" : "bg-slate-300"
                    )}
                  >
                    <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", modul.enabled ? "translate-x-5.5" : "translate-x-0.5")} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 pl-13">
                  <label htmlFor={sanaId} className="text-xs font-bold text-slate-600">
                    {t("kompaniyalar.modullar.muddat")}
                  </label>
                  <input
                    id={sanaId}
                    type="date"
                    value={modul.validUntil ?? ""}
                    disabled={!modul.enabled}
                    onChange={(event) => ozgartirish(modul.module, { validUntil: event.target.value || null })}
                    className={cn(inputKlass, "h-9 w-auto px-2.5")}
                  />
                  {modul.validUntil ? (
                    <button
                      type="button"
                      disabled={!modul.enabled}
                      onClick={() => ozgartirish(modul.module, { validUntil: null })}
                      className="inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                    >
                      <X size={14} aria-hidden="true" /> {t("kompaniyalar.modullar.muddatsiz")}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">{t("kompaniyalar.modullar.muddatsizIzoh")}</span>
                  )}
                </div>
              </div>
            );
          })}
          {xato && <XatoXabari matn={xato} />}
          <ShakldaTugmalar ortga={{ matn: t("common.bekor"), onClick: onYopish }} bajarilmoqda={bajarilmoqda} saqlashMatni={t("common.saqlash")} />
        </form>
      )}
    </AdminModal>
  );
}
