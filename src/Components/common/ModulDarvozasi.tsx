import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Headset, LockKeyhole } from "lucide-react";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { modulYoqilganmi, yolModuli, type Modul } from "@/lib/modullar";
import { sahifagaRuxsatBormi } from "@/lib/roles";
import type { JoriyFoydalanuvchi } from "@/types/tenant";

// Bosh sahifa (sotuv oynasi) Kassa moduliga kiradi: Kassa o'chiq do'konda foydalanuvchi shu ro'yxatdagi birinchi ochiq bo'limga o'tadi.
const ZAXIRA_YOLLAR = ["/monitoring", "/mijozlar", "/kassa", "/mahsulotlar", "/ombor/qoldiq", "/hisobotlar/tovar-harakati", "/sozlamalar"];

function ochiqBolim(profil: JoriyFoydalanuvchi | null): string {
  return ZAXIRA_YOLLAR.find((yol) => modulYoqilganmi(profil, yolModuli(yol)) && (!profil || sahifagaRuxsatBormi(profil, yol))) ?? "/sozlamalar";
}

/** "Tarifingizga kirmaydi": modul o'chiq yoki muddati o'tgan (GET /auth/me → workspace.modules, 403 errors.tenant.module_disabled). */
export function ModulYoqilmagan({ modul, qaytishYoli }: { modul: Modul | null; qaytishYoli?: string }) {
  const { t } = useTranslation("nav");
  const profil = useAuthProfileStore((state) => state.profil);
  const qollabYoli = !profil || sahifagaRuxsatBormi(profil, "/qollab-quvvatlash");
  return (
    <section data-modul-yoqilmagan={modul ?? ""} className="flex min-h-[55dvh] items-center justify-center px-2 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 text-center shadow-[0_10px_40px_rgba(15,23,42,.08)] sm:p-9">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-8 ring-amber-50/60">
          <LockKeyhole size={28} aria-hidden="true" />
        </span>
        <p className="mt-6 text-[11px] font-black uppercase tracking-[.2em] text-amber-600">{t("moduleDisabled.eyebrow")}</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">{t("moduleDisabled.title")}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {modul ? t("moduleDisabled.text", { module: t(`modules.${modul}`) }) : t("moduleDisabled.textUnknown")}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          {qollabYoli && (
            <Link to="/qollab-quvvatlash" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              <Headset size={17} aria-hidden="true" /> {t("moduleDisabled.connect")}
            </Link>
          )}
          <Link to={qaytishYoli ?? ochiqBolim(profil)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
            {t("moduleDisabled.home")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Sahifa tegishli modul o'chiq bo'lsa sahifa o'rniga "Tarifingizga kirmaydi" (URL qo'lda ochilganda ham); bosh sahifa ochiq bo'limga o'tadi. */
export default function ModulDarvozasi({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const profil = useAuthProfileStore((state) => state.profil);
  const modul = yolModuli(pathname);
  if (modulYoqilganmi(profil, modul)) return children;
  if (pathname === "/") return <Navigate to={ochiqBolim(profil)} replace />;
  return <ModulYoqilmagan modul={modul} />;
}
