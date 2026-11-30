import type { SfaSettings } from "@/types/sfa";

export function sfaSettingsChanges(previous: SfaSettings, next: SfaSettings): Partial<SfaSettings> {
  return Object.fromEntries(Object.entries(next).filter(([key, value]) =>
    JSON.stringify(previous[key as keyof SfaSettings]) !== JSON.stringify(value)));
}

export function sfaReasons(text: string) {
  const reasons = text.split(/\r?\n/).map((reason) => reason.trim()).filter(Boolean);
  return reasons.length >= 1 && reasons.length <= 20 && reasons.every((reason) => reason.length <= 60)
    && new Set(reasons).size === reasons.length ? reasons : null;
}

export function sfaCoordinates(latitude: string, longitude: string) {
  if (!latitude.trim() && !longitude.trim()) return { lat: null, lng: null };
  if (!latitude.trim() || !longitude.trim()) return null;
  const lat = Number(latitude.replace(",", "."));
  const lng = Number(longitude.replace(",", "."));
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export function sfaMoveStop(ids: string[], id: string, position: number) {
  const oldPosition = ids.indexOf(id);
  if (oldPosition < 0 || position < 0 || position >= ids.length || oldPosition === position) return ids;
  const next = [...ids];
  next.splice(oldPosition, 1);
  next.splice(position, 0, id);
  return next;
}

export function sfaVisitResultLabel(result: unknown) {
  switch (result) {
    case "ORDER": return "Buyurtma olindi";
    case "NO_ORDER": return "Buyurtmasiz yakunlandi";
    case "CLOSED": return "Yopiq edi";
    default: return "Natijasiz yopilgan";
  }
}
