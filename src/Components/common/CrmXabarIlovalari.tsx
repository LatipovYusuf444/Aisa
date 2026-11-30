import { useEffect, useState, type ReactNode } from "react";
import { Paperclip } from "lucide-react";
import { useTranslation } from "react-i18next";
import { crmApi } from "@/api/crmApi";
import { xatolikXabari } from "@/lib/toast";
import type { Attachment } from "@/types/crm";

const RASM_TURLARI = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function CrmXabarIlovalari({ attachments, chiquvchi = false, faqatRasmlar = false }: {
  attachments?: Attachment[];
  chiquvchi?: boolean;
  faqatRasmlar?: boolean;
}) {
  const { t } = useTranslation("savdo_agenti");
  const ilovalar = (attachments ?? []).filter((ilova) => ilova?.id && (!faqatRasmlar || RASM_TURLARI.has(ilova.mimeType?.toLowerCase() ?? "")));
  if (!ilovalar.length) return null;

  const tugmaSinf = `inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold transition ${
    chiquvchi ? "bg-white/15 text-white hover:bg-white/25" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
  }`;
  return (
    <div className="mt-1.5 flex flex-wrap items-start gap-1.5">
      {ilovalar.map((ilova) => {
        const nom = ilova.originalName || ilova.fileName || t("suhbat.attachment");
        const yuklashTugmasi = (
          <button type="button" onClick={() => void ilovaniYuklash(ilova.id, nom, t("suhbat.downloadFailed"))} className={tugmaSinf}>
            <Paperclip size={12} className="shrink-0" />
            <span className="max-w-[180px] truncate">{nom}</span>
          </button>
        );
        return (
          <div key={ilova.id} className="max-w-full">
            {RASM_TURLARI.has(ilova.mimeType?.toLowerCase() ?? "")
              ? <XabarRasmi id={ilova.id} nom={nom} yuklashTugmasi={yuklashTugmasi} />
              : yuklashTugmasi}
          </div>
        );
      })}
    </div>
  );
}

function XabarRasmi({ id, nom, yuklashTugmasi }: { id: string; nom: string; yuklashTugmasi: ReactNode }) {
  const { t } = useTranslation("savdo_agenti");
  const [url, setUrl] = useState<string | null>();

  useEffect(() => {
    const controller = new AbortController();
    let rasmUrl: string | undefined;
    void crmApi.faylYuklabOlish(id, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        rasmUrl = URL.createObjectURL(blob);
        setUrl(rasmUrl);
      })
      .catch(() => { if (!controller.signal.aborted) setUrl(null); });
    return () => {
      controller.abort();
      if (rasmUrl) URL.revokeObjectURL(rasmUrl);
    };
  }, [id]);

  if (url === null) return yuklashTugmasi;
  if (!url) return <span role="status" className="inline-block rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">{t("suhbat.imageLoading")}</span>;
  return (
    <a href={url} download={nom} className="block max-w-64 rounded-xl focus-visible:outline-2" aria-label={t("suhbat.imageDownload", { nom })}>
      <img src={url} alt={nom} onError={() => setUrl(null)} className="block max-h-64 max-w-full rounded-xl object-contain" />
    </a>
  );
}

async function ilovaniYuklash(id: string, nom: string, xatoMatni: string) {
  try {
    const blob = await crmApi.faylYuklabOlish(id);
    const url = URL.createObjectURL(blob);
    const havola = document.createElement("a");
    havola.href = url;
    havola.download = nom;
    document.body.appendChild(havola);
    havola.click();
    havola.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    xatolikXabari(xatoMatni);
  }
}
