import { useTranslation } from "react-i18next";
import { Sprout } from "lucide-react";

/** "Boshlang'ich qoldiq" belgisi (inventarizatsiya isOpening): ro'yxat qatori va hujjat oynasida. */
export default function BoshlangichQoldiqBelgisi() {
  const { t } = useTranslation("ombor_hujjat");
  return (
    <span data-boshlangich-belgi className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/70">
      <Sprout size={12} aria-hidden />
      {t("opening.badge")}
    </span>
  );
}
