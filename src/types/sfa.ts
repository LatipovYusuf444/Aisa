export type SfaSettings = {
  enabled: boolean;
  warehouseId: string | null;
  orderManagerId: string | null;
  priceType: "WHOLESALE" | "RETAIL";
  checkInRadiusM: number;
  photoRequired: boolean;
  noOrderReasons: string[];
};

export type OutletStatus = "PENDING" | "ACTIVE";
export type SfaAmount = { currency: string; amount: string };
export type SfaAgent = { id: string; name: string; isActive: boolean; outlets: number; pending: number };

export type SfaOutlet = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  outletStatus: OutletStatus | null;
  agent: { id: string; name: string } | null;
  photoId: string | null;
  debt: SfaAmount[];
  overdue: boolean;
};

export type SfaOutletDetail = SfaOutlet & {
  lastOrders: { saleId: string; docNumber: string | null; date: string; status: string; sums: SfaAmount[] }[];
};
export type SfaOutletPage = { items: SfaOutlet[]; nextCursor: string | null };
export type SfaOutletFilter = { agentId?: string; status?: OutletStatus; search?: string; cursor?: string; limit?: number };
export type SfaOutletChanges = { agentId?: string | null; lat?: number | null; lng?: number | null; contactName?: string; photoId?: string };
export type SfaOutletInput = SfaOutletChanges & { name: string; phone: string; address?: string };
export type SfaRouteDay = { weekday: number; stops: { position: number; outlet: SfaOutlet }[] };

type SfaNamed = { id: string; name: string };
export type SfaVisitResult = "ORDER" | "NO_ORDER" | "CLOSED";
export type SfaVisit = {
  id: string;
  agent: SfaNamed;
  outlet: SfaNamed;
  planned: boolean;
  checkInAt: string;
  capturedAt: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
  distanceM: number | null;
  distanceWarning: boolean;
  radiusM: number;
  locationSet: boolean;
  photoId: string | null;
  checkOutAt: string | null;
  result: SfaVisitResult | null;
  noOrderReason: string | null;
  comment: string;
  autoClosed: boolean;
  orders: { saleId: string; docNumber: string | null; sums: SfaAmount[] }[];
};

export type SfaCheckIn = { outletId: string; lat: number; lng: number; accuracyM: number; photoId?: string; capturedAt: string; clientRef: string };
export type SfaCheckOut =
  | { result: "ORDER" }
  | { result: "NO_ORDER"; noOrderReason: string; comment?: string }
  | { result: "CLOSED"; comment?: string };
export type SfaPaymentIntent = "CASH" | "CREDIT" | "TRANSFER";
export type SfaProduct = {
  modificationId: string; name: string; unit: string; imageUrl: string | null; price: string; currency: string; freeStock: string;
};
export type SfaProductPage = { items: SfaProduct[]; nextCursor: string | null };
export type SfaOrderInput = {
  visitId: string; lines: { modificationId: string; quantity: number }[]; paymentIntent?: SfaPaymentIntent;
  note?: string; clientRef: string; capturedAt: string;
};
export type SfaOrder = {
  saleId: string; docNumber: string | null; sums: SfaAmount[];
  lines: { modificationId: string; name: string; quantity: string; price: string; currency: string; discount: string; amount: string }[];
};
export type SfaToday = {
  date: string;
  weekday: number;
  settings: { radiusM: number; photoRequired: boolean; reasons: string[] };
  summary: { planned: number; visited: number; orders: number; sums: SfaAmount[] };
  stops: { position: number; outlet: SfaOutlet; visit: SfaVisit | null }[];
  unplanned: SfaVisit[];
};
export type SfaVisitPage = { items: SfaVisit[]; nextCursor: string | null };
export type SfaDayRow = {
  agent: SfaNamed;
  planned: number;
  visitedPlanned: number;
  unplanned: number;
  orders: number;
  sums: SfaAmount[];
  distanceWarnings: number;
  openVisit: SfaVisit | null;
  lastCheckIn: { lat: number; lng: number; at: string; outlet: SfaNamed } | null;
};
export type SfaMapData = {
  outlets: (SfaNamed & { lat: number; lng: number; agentId: string; outletStatus: OutletStatus; planned: boolean; visited: boolean; distanceWarning: boolean })[];
  visits: { id: string; agentId: string; outletId: string; lat: number; lng: number; checkInAt: string; distanceWarning: boolean; result: SfaVisitResult | null }[];
};

export type CustomerOutlet = {
  agentId?: string | null;
  outletStatus?: OutletStatus | null;
  lat?: string | null;
  lng?: string | null;
  contactName?: string | null;
  photoId?: string | null;
  outletCreatedById?: string | null;
  outletApprovedAt?: string | null;
  outletApprovedById?: string | null;
};
