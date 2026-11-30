import axios from "axios";
import apiClient from "./axios";
import { apiData, apiList, type ApiEnvelope, type ApiListEnvelope } from "./response";
import { idempotentPost } from "./idempotentSorov";
import type { SfaAgent, SfaOutlet, SfaOutletChanges, SfaOutletDetail, SfaOutletFilter, SfaOutletInput, SfaOutletPage, SfaRouteDay, SfaSettings } from "@/types/sfa";
import type { SfaCheckIn, SfaCheckOut, SfaDayRow, SfaMapData, SfaOrder, SfaOrderInput, SfaProductPage, SfaToday, SfaVisit, SfaVisitPage } from "@/types/sfa";

const sozlama = { xatoniYashirish: true };

export function sfaOchirilganmi(error: unknown) {
  return axios.isAxiosError(error) && error.response?.data?.code === "errors.sfa.disabled";
}

export function sfaVisitError(error: unknown) {
  const body = axios.isAxiosError(error) ? error.response?.data : undefined;
  const id = body?.visitId ?? body?.openVisitId ?? body?.id ?? body?.data?.visitId ?? body?.data?.openVisitId ?? body?.data?.id ?? body?.details?.visitId ?? body?.details?.id;
  return { code: typeof body?.code === "string" ? body.code : "", id: typeof id === "string" ? id : undefined };
}

export function sfaOrderError(error: unknown) {
  const response = axios.isAxiosError(error) ? error.response : undefined;
  const body = response?.data;
  const id = body?.modificationId ?? body?.data?.modificationId ?? body?.details?.modificationId;
  return { code: typeof body?.code === "string" ? body.code : undefined, modificationId: typeof id === "string" ? id : undefined, status: response?.status };
}

async function checkoutKey(id: string, data: SfaCheckOut) {
  // Keep the same key even if the app reloads between identical checkout attempts.
  const material = JSON.stringify(["sfa-checkout", id, data.result, data.result === "NO_ORDER" ? data.noOrderReason : null, data.result !== "ORDER" ? data.comment ?? null : null]);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material)));
  digest[6] = (digest[6] & 0x0f) | 0x80;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = Array.from(digest.slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const sfaApi = {
  settings: async (signal?: AbortSignal) => apiData((await apiClient.get<SfaSettings | ApiEnvelope<SfaSettings>>("/sfa/settings", { ...sozlama, signal })).data),
  saveSettings: async (changes: Partial<SfaSettings>) => apiData((await apiClient.patch<SfaSettings | ApiEnvelope<SfaSettings>>("/sfa/settings", changes, sozlama)).data),
  agents: async (signal?: AbortSignal) => apiList((await apiClient.get<SfaAgent[] | ApiListEnvelope<SfaAgent>>("/sfa/agents", { ...sozlama, signal })).data),
  outlets: async (params: SfaOutletFilter, signal?: AbortSignal) => apiData((await apiClient.get<SfaOutletPage | ApiEnvelope<SfaOutletPage>>("/sfa/outlets", { ...sozlama, params, signal })).data),
  outlet: async (id: string, signal?: AbortSignal) => apiData((await apiClient.get<SfaOutletDetail | ApiEnvelope<SfaOutletDetail>>(`/sfa/outlets/${id}`, { ...sozlama, signal })).data),
  createOutlet: async (data: SfaOutletInput) => apiData((await idempotentPost<SfaOutlet | ApiEnvelope<SfaOutlet>>("/sfa/outlets", data, { ...sozlama, muvaffaqiyatniYashirish: true })).data),
  updateOutlet: async (id: string, data: SfaOutletChanges) => apiData((await apiClient.patch<SfaOutlet | ApiEnvelope<SfaOutlet>>(`/sfa/outlets/${id}`, data, sozlama)).data),
  approve: async (id: string) => apiData((await apiClient.post<SfaOutlet | ApiEnvelope<SfaOutlet>>(`/sfa/outlets/${id}/approve`, undefined, { ...sozlama, muvaffaqiyatniYashirish: true })).data),
  assign: async (customerIds: string[], agentId: string | null) => apiData((await apiClient.post<{ updated: number } | ApiEnvelope<{ updated: number }>>("/sfa/outlets/assign", { customerIds, agentId }, { ...sozlama, muvaffaqiyatniYashirish: true })).data),
  uploadPhoto: async (file: File, idempotencyKey?: string) => {
    const form = new FormData();
    form.append("file", file);
    return apiData((await apiClient.post<{ id: string } | ApiEnvelope<{ id: string }>>("/sfa/photos", form, {
      ...sozlama, muvaffaqiyatniYashirish: true,
      ...(idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : {}),
    })).data);
  },
  photo: async (id: string, signal?: AbortSignal) => (await apiClient.get<Blob>(`/sfa/photos/${id}`, { ...sozlama, responseType: "blob", signal })).data,
  routes: async (agentId: string, date: string, signal?: AbortSignal) => apiList((await apiClient.get<SfaRouteDay[] | ApiListEnvelope<SfaRouteDay>>("/sfa/routes", { ...sozlama, params: { agentId, date }, signal })).data),
  saveRoute: async (agentId: string, weekday: number, customerIds: string[]) => apiData((await apiClient.put<SfaRouteDay | ApiEnvelope<SfaRouteDay>>(`/sfa/routes/${agentId}/${weekday}`, { customerIds }, sozlama)).data),
  today: async (date?: string, signal?: AbortSignal) => apiData((await apiClient.get<SfaToday | ApiEnvelope<SfaToday>>("/sfa/agent/today", { ...sozlama, params: { date }, signal })).data),
  checkIn: async (data: SfaCheckIn) => apiData((await apiClient.post<SfaVisit | ApiEnvelope<SfaVisit>>("/sfa/visits/checkin", data, {
    ...sozlama, muvaffaqiyatniYashirish: true, headers: { "Idempotency-Key": data.clientRef },
  })).data),
  checkOut: async (id: string, data: SfaCheckOut) => apiData((await apiClient.post<SfaVisit | ApiEnvelope<SfaVisit>>(`/sfa/visits/${id}/checkout`, data, {
    ...sozlama, muvaffaqiyatniYashirish: true, headers: { "Idempotency-Key": await checkoutKey(id, data) },
  })).data),
  agentVisits: async (date?: string, signal?: AbortSignal) => apiList((await apiClient.get<SfaVisit[] | ApiListEnvelope<SfaVisit>>("/sfa/visits", { ...sozlama, params: { date }, signal })).data),
  officeVisits: async (params: { date?: string; agentId?: string; cursor?: string; limit?: number }, signal?: AbortSignal) => apiData((await apiClient.get<SfaVisitPage | ApiEnvelope<SfaVisitPage>>("/sfa/visits", { ...sozlama, params, signal })).data),
  visit: async (id: string, signal?: AbortSignal) => apiData((await apiClient.get<SfaVisit | ApiEnvelope<SfaVisit>>(`/sfa/visits/${id}`, { ...sozlama, signal })).data),
  day: async (date: string, signal?: AbortSignal) => apiList((await apiClient.get<SfaDayRow[] | ApiListEnvelope<SfaDayRow>>("/sfa/day", { ...sozlama, params: { date }, signal })).data),
  map: async (date: string, agentId?: string, signal?: AbortSignal) => apiData((await apiClient.get<SfaMapData | ApiEnvelope<SfaMapData>>("/sfa/map", { ...sozlama, params: { date, agentId }, signal })).data),
  products: async (params: { search?: string; cursor?: string; limit?: number }, signal?: AbortSignal) => apiData((await apiClient.get<SfaProductPage | ApiEnvelope<SfaProductPage>>("/sfa/products", { ...sozlama, params, signal })).data),
  createOrder: async (data: SfaOrderInput) => apiData((await apiClient.post<SfaOrder | ApiEnvelope<SfaOrder>>("/sfa/orders", data, {
    ...sozlama, muvaffaqiyatniYashirish: true, headers: { "Idempotency-Key": data.clientRef },
  })).data),
};
