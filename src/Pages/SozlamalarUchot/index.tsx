import { useSearchParams } from "react-router-dom";
import {
  Bell,
  Box,
  Building2,
  Factory,
  CircleDollarSign,
  Lock,
  MapPin,
  PlugZap,
  Receipt,
  Ruler,
  Send,
  ShieldCheck,
  Tags,
  UserRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { foydalanuvchiAdminmi, foydalanuvchiDirektormi } from "@/lib/roles";
import BildirishnomaBolimi from "./BildirishnomaBolimi";
import ChekBolimi from "./ChekBolimi";
import DavrniYopishBolimi from "./DavrniYopishBolimi";
import FiliallarBolimi from "./FiliallarBolimi";
import IntegratsiyaBolimi from "./IntegratsiyaBolimi";
import KompaniyaBolimi from "./KompaniyaBolimi";
import NarxTurlariBolimi from "./NarxTurlariBolimi";
import OlchovBirligiBolimi from "./OlchovBirligiBolimi";
import ProfilBolimi from "./ProfilBolimi";
import TelegramBotKarti from "./TelegramBotKarti";
import VakolatlarBolimi from "./VakolatlarBolimi";
import ValyutaBolimi from "./ValyutaBolimi";
import InventoryBolimi from "./InventoryBolimi";
import IshlabChiqarishBolimi from "./IshlabChiqarishBolimi";
import Demo3dBolimi from "./Demo3dBolimi";
import SfaSettingsPage from "@/Pages/Sfa/SfaSettingsPage";
import type { SozlamaBolim } from "./types";

// faqatDirektor: true — bo'lim faqat superadmin/direktor uchun ochiladi; faqatAdmin: true — ADMIN va DIREKTOR uchun.
const bolimlar: { id: SozlamaBolim; icon: typeof UserRound; faqatDirektor?: boolean; faqatAdmin?: boolean }[] = [
  { id: "profil", icon: UserRound },
  { id: "kompaniya", icon: Building2 },
  { id: "filiallar", icon: MapPin },
  { id: "birliklar", icon: Ruler },
  { id: "vakolatlar", icon: ShieldCheck },
  { id: "valyuta", icon: CircleDollarSign },
  { id: "inventory", icon: Building2 },
  { id: "ishlabChiqarish", icon: Factory, faqatDirektor: true },
  { id: "sfa", icon: MapPin, faqatAdmin: true },
  { id: "narxTurlari", icon: Tags },
  { id: "davrniYopish", icon: Lock },
  { id: "integratsiya", icon: PlugZap, faqatDirektor: true },
  { id: "telegram", icon: Send, faqatDirektor: true },
  { id: "chek", icon: Receipt },
  { id: "bildirishnoma", icon: Bell },
  { id: "demo3d", icon: Box, faqatAdmin: true },
];

// Sozlamalar uchoti: mavjud bo'limlar real backend API'lariga ulangan.
export default function SozlamalarUchot() {
  const { t } = useTranslation("sozlamalar_uchot");
  // Boshqa sahifadan to'g'ridan-to'g'ri bo'limga o'tish: /sozlamalar?bolim=valyuta
  // Tanlangan bo'lim URL'da saqlanadi: valyuta rejimi yoki kurs o'zgarganda sahifa qayta yig'iladi (AsosiyPanel), bo'lim esa saqlanib qoladi.
  const [qidiruvParametrlari, setQidiruvParametrlari] = useSearchParams();
  const bolim: SozlamaBolim = bolimlar.find((b) => b.id === qidiruvParametrlari.get("bolim"))?.id ?? "profil";
  const setBolim = (yangi: SozlamaBolim) => setQidiruvParametrlari({ bolim: yangi }, { replace: true });

  // Rol: SUPERADMIN/OWNER ham DIREKTOR sifatida normallashadi (lib/roles).
  const profil = useAuthProfileStore((s) => s.profil);
  const direktor = foydalanuvchiDirektormi(profil);
  const admin = foydalanuvchiAdminmi(profil);
  const korinadiganBolimlar = bolimlar.filter((b) => (!b.faqatDirektor || direktor) && (!b.faqatAdmin || admin));

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-500">
          {t("eyebrow")}
        </p>
        <h1 className="mt-1 text-3xl font-black text-gray-950">{t("title")}</h1>
        <p className="mt-1 text-sm text-gray-500">{t("subtitle")}</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Chap navigatsiya */}
        <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-orange-100 bg-white p-2 shadow-sm lg:flex-col lg:overflow-visible">
          {korinadiganBolimlar.map((b) => {
            const Ikonka = b.icon;
            const faol = bolim === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBolim(b.id)}
                className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-bold transition lg:w-full ${
                  faol
                    ? "bg-orange-500 text-white"
                    : "text-gray-500 hover:bg-orange-50 hover:text-orange-600"
                }`}
              >
                <Ikonka size={17} />
                {t(`nav.${b.id}`)}
              </button>
            );
          })}
        </nav>

        {/* O'ng: tanlangan bo'lim */}
        <div className="min-w-0">
          {bolim === "profil" && <ProfilBolimi />}
          {bolim === "kompaniya" && <KompaniyaBolimi />}
          {bolim === "filiallar" && <FiliallarBolimi />}
          {bolim === "birliklar" && <OlchovBirligiBolimi />}
          {bolim === "valyuta" && <ValyutaBolimi />}
          {bolim === "inventory" && <InventoryBolimi />}
          {bolim === "ishlabChiqarish" && direktor && <IshlabChiqarishBolimi />}
          {bolim === "sfa" && admin && <SfaSettingsPage />}
          {bolim === "narxTurlari" && <NarxTurlariBolimi />}
          {bolim === "davrniYopish" && <DavrniYopishBolimi />}
          {bolim === "vakolatlar" && <VakolatlarBolimi />}
          {bolim === "integratsiya" && direktor && <IntegratsiyaBolimi />}
          {bolim === "telegram" && direktor && <TelegramBotKarti />}
          {bolim === "chek" && <ChekBolimi />}
          {bolim === "bildirishnoma" && <BildirishnomaBolimi />}
          {bolim === "demo3d" && admin && <Demo3dBolimi />}
        </div>
      </div>
    </div>
  );
}
