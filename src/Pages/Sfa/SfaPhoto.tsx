import { useEffect, useState } from "react";
import { sfaApi } from "@/api/sfaApi";

export default function SfaPhoto({ id }: { id: string }) {
  const [image, setImage] = useState<{ id: string; url: string | null }>();
  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    void sfaApi.photo(id, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ id, url });
    }).catch(() => { if (!controller.signal.aborted) setImage({ id, url: null }); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [id]);

  if (image?.id !== id) return <p role="status" className="text-sm text-slate-500">Rasm yuklanmoqda…</p>;
  if (!image.url) return <p className="text-sm text-slate-500">Rasmni ochib bo‘lmadi.</p>;
  return <img src={image.url} alt="Savdo nuqtasi rasmi" onError={() => setImage({ id, url: null })} className="max-h-72 max-w-full rounded-xl object-contain" />;
}
