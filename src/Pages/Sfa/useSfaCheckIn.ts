import { useEffect, useRef, useState } from "react";
import { sfaApi, sfaVisitError } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { savdoNuqtasiRasminiTayyorlash } from "@/lib/rasmYordamchilari";
import type { SfaCheckIn, SfaVisit } from "@/types/sfa";
import { nativeSfaCamera, readSfaCheckIn, saveSfaCheckIn, sfaGetPosition, sfaTakeNativePhoto } from "./sfaCapture";

type Attempt = { data: SfaCheckIn; name?: string; file?: File; photoKey?: string; ready?: boolean };

export function useSfaCheckIn({ storageKey, photoRequired, onVisit, onOpenVisit }: {
  storageKey: string;
  photoRequired: boolean;
  onVisit: (visit: SfaVisit) => void;
  onOpenVisit: (id?: string) => void;
}) {
  const [attempt, setAttempt] = useState<Attempt | null>(() => {
    const saved = readSfaCheckIn(storageKey);
    return saved ? { data: saved, ready: true } : null;
  });
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) { if (mounted.current) setError(getApiErrorMessage(failure)); }
    finally { running.current = false; if (mounted.current) setBusy(false); }
  }

  async function submit(pending: Attempt) {
    if (!mounted.current) return;
    setAttempt(pending);
    let data = pending.data;
    try {
      if (pending.file && !data.photoId) {
        const { id } = await sfaApi.uploadPhoto(pending.file, pending.photoKey);
        data = { ...data, photoId: id };
      }
      if (photoRequired && !data.photoId) throw new Error("Tashrif uchun rasm majburiy.");
      saveSfaCheckIn(storageKey, data);
      if (!mounted.current) return;
      setAttempt({ data, name: pending.name, ready: true });
      const result = await sfaApi.checkIn(data);
      saveSfaCheckIn(storageKey, null);
      if (mounted.current) { setAttempt(null); onVisit(result); }
    } catch (failure) {
      const { code, id } = sfaVisitError(failure);
      if (code === "errors.sfa.photo_invalid" || code === "errors.sfa.location_invalid" || code === "errors.sfa.photo_required") {
        saveSfaCheckIn(storageKey, null);
        if (mounted.current) setAttempt(null);
      }
      if (code === "errors.sfa.visit_open" && mounted.current) onOpenVisit(id);
      throw failure;
    }
  }

  async function openCamera(pending: Attempt) {
    if (!mounted.current) return;
    if (!nativeSfaCamera()) { setCamera(true); return; }
    const { file, capturedAt } = await sfaTakeNativePhoto();
    const jpeg = await savdoNuqtasiRasminiTayyorlash(file);
    await submit({ ...pending, data: { ...pending.data, capturedAt }, file: jpeg, photoKey: crypto.randomUUID() });
  }

  return {
    attempt, camera, busy, error,
    begin: (id: string, name: string) => run(async () => {
      if (attempt) return;
      const data = await sfaGetPosition(id);
      if (!mounted.current) return;
      const pending = { data, name };
      setAttempt(pending);
      await openCamera(pending);
    }),
    takePhoto: (file: File, capturedAt: string) => {
      setCamera(false);
      if (attempt) void run(() => submit({ ...attempt, data: { ...attempt.data, capturedAt }, file, photoKey: crypto.randomUUID() }));
    },
    closeCamera: () => setCamera(false),
    retry: () => attempt && run(() => attempt.ready || attempt.file ? submit(attempt) : openCamera(attempt)),
    skipPhoto: () => attempt && !photoRequired && run(() => submit(attempt)),
    cancel: () => {
      if (running.current) return;
      setCamera(false); setAttempt(null); setError(""); saveSfaCheckIn(storageKey, null);
    },
  };
}
