import apiClient from "./axios";
import { sahifaJavobi, type SahifaliRoyxat } from "./response";
import { ijrochiJavobi, vazifaOdamlari, type Vazifa, type VazifaHisoblagichlari, type VazifaHolati } from "@/lib/vazifalar";

// Vazifalar (backend /tasks, 1-qism: ro'yxat, yaratish, tahrir, holat, hisoblagichlar). Checklist/izoh qo'shish, statistika va
// bildirishnomalar backendning keyingi qismlarida.

export type VazifaSorovi = {
  status?: VazifaHolati;
  responsibleId?: string;
  creatorId?: string;
  overdue?: boolean;
  q?: string;
  page?: number;
  pageSize?: number;
};

const ENG_KOP = 100; // backend ListPaginationDto: pageSize ≤ 100

function obyekt(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

// Vazifa javoblaridagi ismlar (creator, responsible, participants[].user): izoh muallifi va tarix qatori ham shu odamlardan bo'lgani uchun
// ID → ism shu yerda yig'iladi. O'chirilgan/faolsiz xodim ham ismini saqlaydi (backend withDeleted bilan o'qiydi).
const odamIsmlari = new Map<string, string>();
export function vazifaOdamNomi(id: string | null | undefined): string | null {
  return id ? odamIsmlari.get(id) ?? null : null;
}

function vazifaJavobi(raw: unknown): Vazifa {
  const tashqi = obyekt(raw);
  const ichki = tashqi.data && typeof tashqi.data === "object" && !Array.isArray(tashqi.data) ? (tashqi.data as Vazifa) : (raw as Vazifa);
  const vazifa = { ...ichki, participants: Array.isArray(ichki.participants) ? ichki.participants : [] };
  for (const [id, nom] of vazifaOdamlari(vazifa)) odamIsmlari.set(id, nom);
  return vazifa;
}

export type VazifaIjrochisi = { id: string; nom: string; role?: string };
/** GET /tasks/assignees ko'pi bilan shuncha qaytaradi: to'lsa, tanlov oynasi qidiruvni serverda (`q`) qiladi. */
export const IJROCHI_CHEGARASI = 500;

export const vazifalarApi = {
  royxat: async (sorov: VazifaSorovi = {}): Promise<SahifaliRoyxat<Vazifa>> => {
    const params = Object.fromEntries(Object.entries({ ...sorov, overdue: sorov.overdue ? "true" : undefined }).filter(([, v]) => v !== undefined && v !== ""));
    const javob = sahifaJavobi<Vazifa>((await apiClient.get("/tasks", { params })).data, sorov.page ?? 1, sorov.pageSize ?? 20);
    return { ...javob, items: javob.items.map(vazifaJavobi) };
  },
  /** Kanban va kalendar uchun: bir necha sahifa (ko'pi bilan `sahifalar` × 100 ta). */
  hammasi: async (sorov: Omit<VazifaSorovi, "page" | "pageSize"> = {}, sahifalar = 5): Promise<{ items: Vazifa[]; total: number }> => {
    const items: Vazifa[] = [];
    let total = 0;
    for (let page = 1; page <= sahifalar; page++) {
      const javob = await vazifalarApi.royxat({ ...sorov, page, pageSize: ENG_KOP });
      items.push(...javob.items);
      total = javob.total;
      if (page >= javob.totalPages || javob.items.length === 0) break;
    }
    return { items, total };
  },
  olish: async (id: string): Promise<Vazifa> => vazifaJavobi((await apiClient.get(`/tasks/${id}`)).data),
  yaratish: async (tana: Record<string, unknown>): Promise<Vazifa> => vazifaJavobi((await apiClient.post("/tasks", tana, { muvaffaqiyatniYashirish: true })).data),
  yangilash: async (id: string, tana: Record<string, unknown>): Promise<Vazifa> => vazifaJavobi((await apiClient.patch(`/tasks/${id}`, tana, { muvaffaqiyatniYashirish: true })).data),
  ochirish: async (id: string): Promise<void> => {
    await apiClient.delete(`/tasks/${id}`, { muvaffaqiyatniYashirish: true });
  },
  holat: async (id: string, status: VazifaHolati, comment?: string): Promise<Vazifa> =>
    vazifaJavobi((await apiClient.post(`/tasks/${id}/status`, { status, ...(comment?.trim() ? { comment: comment.trim() } : {}) }, { muvaffaqiyatniYashirish: true })).data),
  /**
   * Mas'ul / ishtirokchi qilib tanlash mumkin bo'lganlar (GET /tasks/assignees): barcha vazifa rollariga ochiq (kassir, omborchi ham),
   * faol, FIELD_AGENT'siz, ism bo'yicha, ko'pi bilan IJROCHI_CHEGARASI (sahifalashsiz). `q` — ism/login ichida, ko'pi bilan 100 belgi.
   * Yaratish/tahrir tekshiruvi bilan bir xil ro'yxat.
   */
  ijrochilar: async (q?: string): Promise<VazifaIjrochisi[]> => {
    const qidiruv = (q ?? "").trim().slice(0, 100);
    const raw = (await apiClient.get("/tasks/assignees", { params: qidiruv ? { q: qidiruv } : undefined })).data as unknown;
    const tashqi = obyekt(raw);
    const royxat = Array.isArray(raw) ? raw : Array.isArray(tashqi.data) ? tashqi.data : Array.isArray(tashqi.items) ? tashqi.items : [];
    return royxat.map(ijrochiJavobi).filter((x): x is VazifaIjrochisi => x !== null);
  },
  hisoblagichlar: async (): Promise<VazifaHisoblagichlari> => {
    const raw = obyekt((await apiClient.get("/tasks/counters")).data);
    const d = obyekt(raw.data && typeof raw.data === "object" ? raw.data : raw);
    const son = (k: string) => (Number.isFinite(Number(d[k])) ? Number(d[k]) : 0);
    return { overdue: son("overdue"), today: son("today"), noDeadline: son("noDeadline"), waitingAcceptance: son("waitingAcceptance") };
  },
};
