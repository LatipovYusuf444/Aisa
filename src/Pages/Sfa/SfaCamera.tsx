import { useEffect, useRef, useState } from "react";
import AppModal from "@/Components/common/AppModal";
import { RASM_MAX_HAJM } from "@/lib/rasmYordamchilari";
import { SfaError, sfaButton, sfaPrimary } from "./SfaUi";

export default function SfaCamera({ onPhoto, onClose }: { onPhoto: (file: File, capturedAt: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
      } catch {
        if (active) setError("Kamera ochilmadi. Brauzerda shu sayt uchun kamera ruxsatini yoqing va qayta urining.");
      }
    })();
    return () => { active = false; stream?.getTracks().forEach((track) => track.stop()); };
  }, []);

  function capture() {
    const frame = video.current;
    if (capturing || !frame?.videoWidth || !frame.videoHeight) return;
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 1600 / Math.max(frame.videoWidth, frame.videoHeight));
    canvas.width = Math.max(1, Math.round(frame.videoWidth * ratio));
    canvas.height = Math.max(1, Math.round(frame.videoHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) { setError("Kameradan rasm olib bo‘lmadi."); return; }
    const capturedAt = new Date().toISOString();
    setCapturing(true);
    context.drawImage(frame, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob?.size && blob.size <= RASM_MAX_HAJM) onPhoto(new File([blob], "tashrif.jpg", { type: "image/jpeg" }), capturedAt);
      else { setCapturing(false); setError("Rasmni JPEG formatida saqlab bo‘lmadi."); }
    }, "image/jpeg", 0.8);
  }

  return <AppModal onClose={() => { if (!capturing) onClose(); }} actionRail={false}>
    <section role="dialog" aria-modal="true" aria-label="Tashrif rasmi" className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-4">
      <h2 className="text-lg font-black">Tashrif rasmi</h2>
      <SfaError message={error} />
      <video ref={video} autoPlay muted playsInline onLoadedData={() => setReady(true)} className="max-h-[60dvh] w-full rounded-xl bg-slate-900 object-contain" />
      <div className="flex gap-2">
        <button type="button" className={sfaPrimary} disabled={!ready || capturing || Boolean(error)} onClick={capture}>Rasmga olish</button>
        <button type="button" className={sfaButton} disabled={capturing} onClick={onClose}>Yopish</button>
      </div>
    </section>
  </AppModal>;
}
