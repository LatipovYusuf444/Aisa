export type FoydalanuvchiRoli = "KASSIR" | "OMBORCHI" | "ADMIN" | "DIREKTOR" | "FIELD_AGENT";

export type JoriyFoydalanuvchi = {
  id: string;
  // Super admin (isStaff: true) hech qanday kompaniyaga tegishli emas — workspaceId null.
  workspaceId: string | null;
  // /auth/me do'konni ham qaytaradi (platforma xodimi uchun null): `slug` — kirishda kiritiladigan "Do'kon kodi".
  // modules — yoqilgan mahsulot modullari (tarif), doim POS, WMS, ERP, CRM tartibida; muddati o'tgani ro'yxatga kirmaydi (lib/modullar).
  workspace?: { id: string; name: string; slug: string; sfaEnabled?: boolean; modules?: Array<"POS" | "WMS" | "ERP" | "CRM" | string> } | null;
  branchId?: string | null;
  username: string;
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
  position?: string | null;
  role: FoydalanuvchiRoli | string;
  isActive?: boolean;
  telegramId?: string | null;
  // Xodim bot orqali ulangan vaqt (POST /auth/me/telegram-link → /start <kod>); null — ulanmagan (staff-bot unga ishonmaydi).
  telegramLinkedAt?: string | null;
  isStaff?: boolean;
  // /auth/me faol grantlarni ham qaytaradi (masalan, RETURN_CANCEL).
  grants?: Array<{ id?: string; code: string; isActive?: boolean }>;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type ProfilYangilashMalumoti = {
  fullName?: string;
  phone?: string;
  email?: string;
  position?: string;
  telegramId?: string;
};

export type ParolAlmashtirishMalumoti = {
  oldPassword: string;
  newPassword: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type WorkspaceSaqlashMalumoti = {
  name: string;
  slug: string;
  isActive?: boolean;
};

export type TarifTuri = "FREE" | "BASIC" | "PRO" | "ENTERPRISE";

export type Tarif = {
  id: string;
  type: TarifTuri;
  name: string;
  maxBranches: number | null;
  maxUsers: number | null;
  monthlyPrice: number | string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type TarifSaqlashMalumoti = {
  type: TarifTuri;
  name: string;
  maxBranches?: number | null;
  maxUsers?: number | null;
  monthlyPrice?: number;
  isActive?: boolean;
};

export type ObunaDavri = "MONTHLY" | "QUARTERLY" | "ANNUAL";
export type ObunaHolati = "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED";

export type Obuna = {
  id: string;
  workspaceId: string;
  tariffId: string;
  period: ObunaDavri;
  status: ObunaHolati;
  startDate: string;
  endDate: string;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  tariff?: Tarif;
  workspace?: Workspace;
};

export type ObunaYaratishMalumoti = {
  tariffId: string;
  period: ObunaDavri;
  status?: ObunaHolati;
  startDate: string;
  endDate: string;
};
