import { Capacitor } from "@capacitor/core";
import { Camera } from "@capacitor/camera";
import { Geolocation } from "@capacitor/geolocation";
import type { SfaCheckIn } from "@/types/sfa";

export async function sfaGetPosition(outletId: string): Promise<SfaCheckIn> {
  if (Capacitor.isNativePlatform() && !Capacitor.isPluginAvailable("Geolocation")) {
    throw new Error("GPS bilan tashrif yozish uchun Aisa ilovasining yangi Android versiyasini o‘rnating.");
  }
  try {
    const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    return {
      outletId, lat: coords.latitude, lng: coords.longitude,
      accuracyM: Math.min(100000, Math.max(0, Math.round(coords.accuracy))),
      capturedAt: new Date().toISOString(), clientRef: crypto.randomUUID(),
    };
  } catch (error) {
    const code = (error as { code?: string | number } | null)?.code;
    if (code === 3 || code === "OS-PLUG-GLOC-0010") throw new Error("Joylashuv olish vaqti tugadi. GPS yoqilganini tekshirib, qayta urining.");
    throw new Error("Joylashuv olinmadi. Telefon sozlamalarida GPS’ni yoqing va Aisa yoki brauzerga aniq joylashuv ruxsatini bering.");
  }
}

export const nativeSfaCamera = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Camera");

export async function sfaTakeNativePhoto() {
  try {
    const photo = await Camera.takePhoto({ quality: 90, saveToGallery: false, targetWidth: 1600, targetHeight: 1600 });
    const capturedAt = new Date().toISOString();
    if (!photo.webPath) throw new Error("No image");
    const response = await fetch(photo.webPath);
    if (!response.ok) throw new Error("No image");
    const blob = await response.blob();
    return { file: new File([blob], "tashrif.jpg", { type: blob.type.startsWith("image/") ? blob.type : "image/jpeg" }), capturedAt };
  } catch {
    throw new Error("Rasm olinmadi. Aisa uchun kamera ruxsatini telefon sozlamalaridan yoqing va kamerani qayta oching.");
  }
}

export function readSfaCheckIn(key: string): SfaCheckIn | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null") as SfaCheckIn | null;
    return draft?.clientRef && draft.outletId && Date.now() - Date.parse(draft.capturedAt) < 86400000 ? draft : null;
  } catch { return null; }
}

export function saveSfaCheckIn(key: string, data: SfaCheckIn | null) {
  try {
    if (data) sessionStorage.setItem(key, JSON.stringify(data));
    else sessionStorage.removeItem(key);
  } catch { /* The in-memory attempt remains available. */ }
}
