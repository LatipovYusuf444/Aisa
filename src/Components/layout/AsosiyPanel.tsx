import { Fragment, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import YonPanel from "./YonPanel";
import { useYonPanelHolati } from "./yonPanelHolati";
import YuqoriPanel from "./YuqoriPanel";
import QollabQuvvatlashVidjeti from "@/Components/common/QollabQuvvatlashVidjeti";
import { useValyutaRejiminiKuzatish, useValyutaStore } from "@/lib/valyuta";
import { useInventorySettingsStore } from "@/store/inventorySettingsStore";
import { useIshlabChiqarishStore } from "@/store/ishlabChiqarishStore";
import { useShishaSahifa } from "@/hooks/useShishaSahifa";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { savdoVakilimi } from "@/lib/roles";
import SfaAgentLayout from "@/Pages/Sfa/SfaAgentLayout";
import ModulDarvozasi from "@/Components/common/ModulDarvozasi";
import { modulYoqilganmi } from "@/lib/modullar";
import { SfaSettingsProvider } from "@/Pages/Sfa/SfaSettingsContext";

// Faqat kirish animatsiyasi. Chiqish animatsiyasi (AnimatePresence) olib tashlangan: chiqayotgan blok ichidagi <Outlet /> darhol YANGI
// sahifani chizardi, so'ng 320 ms dan keyin yangi blokda u yana mount bo'lardi — har o'tishda sahifa ikki marta ochilib,
// barcha so'rovlari (katalog 1 MB+ ham) ikki marta ketardi va o'tish 320 ms kechikardi.
const sahifaVariantlari = {
  initial: { opacity: 0, y: 16, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
};

export default function AsosiyLayout() {
  const profile = useAuthProfileStore((state) => state.profil);
  if (savdoVakilimi(profile)) return <SfaAgentLayout key={profile?.id} />;
  return <SfaSettingsProvider><OfisLayout /></SfaSettingsProvider>;
}

function OfisLayout() {
  const location = useLocation();
  // "Shisha" rejimi (data-theme="shisha") yon paneldagi barcha sahifalarda — modal va ochiladigan ro'yxatlar ham (html atributi).
  useShishaSahifa("ilova");
  const loadInventorySettings = useInventorySettingsStore((state) => state.load);
  useEffect(() => { void loadInventorySettings(); }, [loadInventorySettings, location.pathname]);
  // Menyu modul holatiga bog'liq; 5 daqiqada bir yangilanadi, har sahifaga so'rov ketmaydi.
  // ERP moduli tarifga kirmasa sozlama so'ralmaydi (har 5 daqiqada 403 olmasin) — menyu baribir modul bo'yicha yashiriladi.
  const loadIshlabChiqarish = useIshlabChiqarishStore((state) => state.load);
  const erpYoqilgan = useAuthProfileStore((state) => modulYoqilganmi(state.profil, "ERP"));
  useEffect(() => { if (erpYoqilgan) void loadIshlabChiqarish(); }, [erpYoqilgan, loadIshlabChiqarish, location.pathname]);
  // Valyuta rejimi (ikki valyuta / faqat so'm / faqat dollar), hisobot valyutasi yoki kurs o'zgarganda sahifa qayta yig'iladi — barcha
  // narxlar va valyuta maydonlari yangi rejimda qayta hisoblanadi.
  useValyutaRejiminiKuzatish();
  const valyutaKaliti = useValyutaStore((holat) => `${holat.rejim}:${holat.hisobotValyutasi}:${holat.kursBor ? holat.kurs : 0}`);
  // Yon panel faqat navbar tugmasi bilan ochiladi/yopiladi (hover emas); holat shu yerda bitta joyda.
  // Keng ekranda (>= 1280px) tanlov localStorage'da saqlanadi; planshetda panel kontent ustiga chiqadi.
  const { acik: sidebarAcik, rejim: sidebarRejimi, almashtirish: sidebarniAlmashtirish, yopish: sidebarniYopish } = useYonPanelHolati();

  return (
    <div className="app-shell mobile-app-shell min-h-screen bg-gradient-to-br from-cream-50 via-cream-200 to-gold-150">
      <YonPanel acik={sidebarAcik} rejim={sidebarRejimi} onYopish={sidebarniYopish} />

      {/* Telefonda chetlar torroq, katta ekranda kontent markazlashgan holda keng tarqalib ketmaydi.
          Yon panel (12px chet + 76/288px) faqat keng ekranda (xl+) kontentni suradi; planshetda uning ustiga chiqadi. */}
      <main
        className={`min-h-screen w-full min-w-0 max-w-full overflow-x-clip px-2.5 pt-3 sm:px-3 transition-[padding-left] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none sm:pl-4 sm:pr-5 md:pl-[104px] lg:pr-6 ${
          sidebarAcik ? "xl:pl-[316px]" : ""
        }`}
      >
        <div className="mx-auto w-full max-w-[1880px]">
          <YuqoriPanel sidebarAcik={sidebarAcik} onSidebarToggle={sidebarniAlmashtirish} />
          {/* Asosiy rejimda backdrop-blur yo'q: ortida faqat bir tekis gradient fon — xiralik ko'rinmaydi, lekin GPU'siz kompyuterda har
              scroll/harfda butun ekranni qayta chizdirardi (04.12: i5-2400, Rendering 41,6 s). `shisha-xira-xl` — Shisha rejimida avvalgi
              24px xiralik (shablondagi .app-main-surface qoidasi build'da faqat -webkit- bo'lib chiqadi, Chrome uni bilmaydi). */}
          <div className="app-main-surface @container min-h-[calc(100dvh-48px)] min-w-0 max-w-full rounded-[20px] border border-gold-200/60 bg-white/80 p-3 shadow-gold-medium shisha-xira-xl sm:rounded-[28px] sm:p-5 lg:rounded-[34px] lg:p-7">
            <motion.div
              key={location.pathname}
              initial="initial"
              animate="animate"
              variants={sahifaVariantlari}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            >
              <Fragment key={valyutaKaliti}>
                <ModulDarvozasi>
                  <Outlet />
                </ModulDarvozasi>
              </Fragment>
            </motion.div>
          </div>
        </div>
      </main>

      <QollabQuvvatlashVidjeti />
    </div>
  );
}
