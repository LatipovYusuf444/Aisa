export type AccountRoli = "CASHIER" | "STOREKEEPER" | "ADMIN" | "DIRECTOR" | "FIELD_AGENT";

export type VakolatKodi =
  | "DELETE"
  | "REPORTS"
  | "EXPENSE"
  | "CASH_IN"
  | "NEGATIVE_STOCK_SALE"
  | "RETURN_CANCEL"
  | "PRODUCTION_RECIPE"
  | "COSTING"
  | "PRODUCTION_ISSUE"
  | "PRODUCTION_REPORT"
  | "PRODUCTION_ACCEPT";

export type AccountFoydalanuvchi = {
  id: string;
  workspaceId: string;
  branchId?: string | null;
  username: string;
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
  position?: string | null;
  departmentId?: string | null;
  positionId?: string | null;
  salary?: string | null;
  avatarUrl?: string | null;
  photoUrl?: string | null;
  imageUrl?: string | null;
  role: AccountRoli | string;
  telegramId?: string | null;
  isActive: boolean;
  isStaff?: boolean;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  grants?: AccountVakolati[];
  branch?: {
    id: string;
    name?: string;
  } | null;
};

export type FoydalanuvchiYaratishMalumoti = {
  username: string;
  password: string;
  fullName?: string;
  phone?: string;
  email?: string;
  position?: string;
  departmentId?: string;
  positionId?: string;
  salary?: number;
  role?: AccountRoli;
  branchId?: string;
  telegramId?: string;
  isActive?: boolean;
};

export type FoydalanuvchiYangilashMalumoti = Partial<
  FoydalanuvchiYaratishMalumoti
>;

export type AccountVakolati = {
  id: string;
  workspaceId?: string;
  userId: string;
  code: VakolatKodi | string;
  isActive: boolean;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  user?: AccountFoydalanuvchi;
};

export type VakolatYaratishMalumoti = {
  userId: string;
  code: VakolatKodi;
  isActive?: boolean;
};

export type VakolatYangilashMalumoti = {
  isActive?: boolean;
};
