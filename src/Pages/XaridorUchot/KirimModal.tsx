import { useState } from "react";
import { Bell, ChevronDown, MessageSquare, Package } from "lucide-react";
import { useTranslation } from "react-i18next";
import AppModal from "@/Components/common/AppModal";
import FaoliyatPaneli from "./FaoliyatPaneli";
import TezkorPanel from "./TezkorPanel";
import type { Kirim } from "./types";
import { kirimHolatRangi, qisqaVaqt, sanaFormat, summaFormat } from "./yordamchilar";

import ModalTablari from "@/Components/common/ModalTablari";
type Props = {
  kirim: Kirim;
  beruvchiNomi: string;
  onYopish: () => void;
};

type Tab = "umumiy" | "tovarlar" | "hujjatlar" | "tarix";
const tabKalitlari: Tab[] = ["umumiy", "tovarlar", "hujjatlar", "tarix"];

// Kirim jadvalidagi qatorni bosganda ochiladigan kirim tafsilotlari oynasi (mock).
export default function KirimModal({ kirim, beruvchiNomi, onYopish }: Props) {
  const { t } = useTranslation("xaridor_uchot");
  const tablar = tabKalitlari.map((kalit) => ({ kalit, nom: t(`kirimModal.tabs.${kalit}`) }));
  const [faolTab, setFaolTab] = useState<Tab>("umumiy");

  return (
    <AppModal className="items-start justify-start bg-[rgba(15,23,42,.50)] p-0 py-4 pl-4 pr-4 md:pl-[88px] backdrop-blur-[3px]">
      <div className="relative h-[calc(100dvh-32px)] w-full">
        <TezkorPanel
          havolaId={kirim.id}
          faylNomi={`kirim-${kirim.raqam}`}
          malumot={kirim}
          onYopish={onYopish}
        />

        <section className="relative h-full w-full overflow-hidden rounded-l-[46px] rounded-r-[36px] bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#E8EEF7] text-[#253044] shadow-[0_34px_120px_rgba(15,23,42,.42)] ring-1 ring-white/80">
          <div className="scrollbar-orange h-full overflow-y-auto">
            <header className="sticky top-0 z-30 border-b border-orange-100/80 bg-[#F8FAFC]/90 px-9 py-6 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-4">
                <h1 className="truncate text-2xl font-bold text-slate-900">{kirim.raqam}</h1>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-white px-3 text-sm text-slate-600 shadow-sm transition hover:text-orange-600"
                  >
                    {t("shared.documentButton")} <ChevronDown size={15} />
                  </button>
                </div>
              </div>

              <ModalTablari
                className="mt-6"
                tablar={tablar.map((tab) => ({ id: tab.kalit, nom: tab.nom }))}
                faol={faolTab}
                onChange={(id) => setFaolTab(id as typeof faolTab)}
              />
            </header>

            {faolTab === "umumiy" ? (
              <div className="grid gap-8 px-9 py-9 xl:grid-cols-[43%_36px_minmax(0,1fr)]">
                <aside className="space-y-6">
                  <section className="rounded-[24px] border border-orange-100/80 bg-white/92 p-5 shadow-[0_18px_46px_rgba(37,99,235,.08)] relative isolate shisha-xira">
                    <CardTitle title={t("kirimModal.aboutTitle")} />
                    <Info label={t("tablari.nomi")} value={kirim.nomi} />

                    <div className="mt-4 flex items-end justify-between gap-4">
                      <div>
                        <p className="text-sm text-slate-400">{t("savdoModal.amountCurrencyLabel")}</p>
                        <h2 className="mt-1 text-4xl font-light tracking-wide text-slate-700">
                          {summaFormat(kirim.summa)}
                        </h2>
                      </div>
                      <span
                        className={`rounded-xl px-3 py-2 text-xs font-bold ${kirimHolatRangi[kirim.holat]}`}
                      >
                        {t(`statuses.kirimHolat.${kirim.holat}`)}
                      </span>
                    </div>
                  </section>

                  <section className="rounded-[24px] border border-orange-100/80 bg-white/92 p-5 shadow-[0_18px_46px_rgba(37,99,235,.08)] relative isolate shisha-xira">
                    <CardTitle title={t("savdoModal.additionalInfoTitle")} />
                    <Info label={t("kirimModal.supplierLabel")} value={beruvchiNomi} />
                    <Info label={t("tablari.masul")} value={kirim.masul} />
                    <Info label={t("tablari.ombor")} value={kirim.ombor} />
                    <Info label={t("tablari.sana")} value={sanaFormat(kirim.sana)} />
                  </section>
                </aside>

                <TimelineRail />

                <main className="space-y-6">
                  <FaoliyatPaneli />
                  <Divider label={t("savdoModal.todayLabel")} />
                  <FeedCard
                    title={t("kirimModal.kirimCreated")}
                    time={qisqaVaqt(kirim.sana)}
                    text={t("kirimModal.kirimCreatedText", { supplier: beruvchiNomi, number: kirim.raqam })}
                  />
                </main>
              </div>
            ) : (
              <div className="px-9 py-9">
                <p className="rounded-[24px] border border-dashed border-orange-200 bg-white/60 p-16 text-center font-bold text-slate-400">
                  {t("savdoModal.emptySection", { tab: tablar.find((tab) => tab.kalit === faolTab)?.nom })}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppModal>
  );
}

function TimelineRail() {
  return (
    <div className="hidden flex-col items-center xl:flex">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-[0_12px_28px_rgba(37,99,235,.28)]">
        <MessageSquare size={18} />
      </div>
      <div className="h-32 w-px bg-orange-200" />
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_12px_28px_rgba(16,185,129,.22)]">
        <Bell size={18} />
      </div>
      <div className="h-28 w-px bg-orange-200" />
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#2563EB] shadow-sm ring-1 ring-orange-100">
        <Package size={17} />
      </div>
    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-4">
      <div className="h-px flex-1 bg-orange-200" />
      <span className="rounded-full bg-orange-100 px-6 py-1 text-sm font-semibold text-[#2563EB] ring-1 ring-orange-200">
        {label}
      </span>
      <div className="h-px flex-1 bg-orange-200" />
    </div>
  );
}

function CardTitle({ title }: { title: string }) {
  return (
    <div className="border-b border-orange-100 pb-3">
      <h2 className="text-xs font-black uppercase tracking-wide text-slate-600">{title}</h2>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-4">
      <p className="text-sm text-slate-400">{label}</p>
      <div className="mt-1 text-sm text-slate-700">{value || "—"}</div>
    </div>
  );
}

function FeedCard({ title, time, text }: { title: string; time: string; text: string }) {
  return (
    <article className="group relative overflow-hidden rounded-[24px] border border-orange-100/80 bg-white/92 p-5 shadow-[0_14px_38px_rgba(37,99,235,.08)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_55px_rgba(37,99,235,.12)]">
      <span className="absolute inset-y-5 left-0 w-1 rounded-r-full bg-gradient-to-b from-orange-400 to-orange-600 opacity-80" />
      <div className="flex items-start justify-between gap-4">
        <div className="pl-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-black text-slate-700">{title}</h3>
            <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-slate-400 ring-1 ring-orange-100">
              {time}
            </span>
          </div>
          <p className="mt-3 text-sm font-medium leading-6 text-slate-600">{text}</p>
        </div>
        <div className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-br from-orange-50 to-[#F8FAFC] ring-1 ring-orange-100" />
      </div>
    </article>
  );
}
