import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImageOff } from "lucide-react";
import { API_BASE_URL } from "@/api/apiConfig";
import { sfaApi, sfaOrderError } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import type { SfaOrder, SfaPaymentIntent, SfaProduct } from "@/types/sfa";
import { pendingSfaOrder, storeSfaOrderAttempt } from "./sfaOrderAttempt";
import { SfaAmounts, SfaError, SfaField, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";

type CartLine = { product: SfaProduct; quantity: string };
type Cart = Record<string, CartLine>;
const maxQuantity = 1_000_000_000;
const maxLines = 200;

function quantityValue(value: string) {
  return /^(?:\d+|\d*[.,]\d{1,3})$/.test(value) ? Number(value.replace(",", ".")) : 0;
}

function ProductImage({ product }: { product: SfaProduct }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = product.imageUrl?.startsWith("/api/v1/catalog/media/")
    ? `${API_BASE_URL.replace(/\/+$/, "")}${product.imageUrl.slice("/api/v1".length)}`
    : undefined;
  return url && failedUrl !== url
    ? <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} className="size-12 shrink-0 rounded-lg object-cover" />
    : <span aria-hidden="true" className="grid size-12 shrink-0 place-content-center rounded-lg bg-slate-100 text-slate-400"><ImageOff size={18} /></span>;
}

export default function SfaOrderEditor({ visitId, storageKey, onAccepted, onBusy }: {
  visitId: string; storageKey: string; onAccepted: (order: SfaOrder) => void; onBusy: (busy: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [catalog, setCatalog] = useState<{ items: SfaProduct[]; cursor: string | null }>({ items: [], cursor: null });
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const [paymentIntent, setPaymentIntent] = useState<SfaPaymentIntent | "">("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [stockIssue, setStockIssue] = useState<string>();
  const [closed, setClosed] = useState(false);
  const [attempt, setAttempt] = useState(() => pendingSfaOrder(storageKey));
  const [receipt, setReceipt] = useState<SfaOrder>();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const request = useRef<AbortController | null>(null);
  const entries = Object.values(cart);

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => {
      void sfaApi.products({ search: search.trim() || undefined, limit: 50 }, controller.signal).then((page) => {
        if (!controller.signal.aborted) setCatalog({ items: page.items, cursor: page.nextCursor });
      }).catch((failure: unknown) => {
        if (!controller.signal.aborted) setCatalogError(getApiErrorMessage(failure));
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
    };
  }, [search, revision]);

  function resetCatalog(nextSearch?: string) {
    request.current?.abort();
    setCatalog({ items: [], cursor: null });
    setCatalogError("");
    setLoading(true);
    if (nextSearch !== undefined) setSearch(nextSearch);
    setRevision((current) => current + 1);
  }

  async function loadMore() {
    if (!catalog.cursor || loading) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setCatalogError("");
    try {
      const page = await sfaApi.products({ search: search.trim() || undefined, cursor: catalog.cursor, limit: 50 }, controller.signal);
      if (!controller.signal.aborted) {
        setCatalog((current) => {
          const seen = new Set(current.items.map(({ modificationId }) => modificationId));
          return { items: [...current.items, ...page.items.filter(({ modificationId }) => !seen.has(modificationId))], cursor: page.nextCursor };
        });
      }
    } catch (failure) {
      if (!controller.signal.aborted) setCatalogError(getApiErrorMessage(failure));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function changeQuantity(product: SfaProduct, value: string | number) {
    setCart((current) => {
      const { modificationId } = product;
      const previous = current[modificationId];
      const quantity = typeof value === "number"
        ? String(Math.min(maxQuantity, Math.max(0, Math.round((quantityValue(previous?.quantity ?? "") + value) * 1000) / 1000)))
        : value;
      if (quantity && !/^\d*(?:[.,]\d{0,3})?$/.test(quantity)) return current;
      if (Number(quantity.replace(",", ".")) > maxQuantity || (!previous && Object.keys(current).length >= maxLines)) return current;
      const next = { ...current };
      if (typeof value === "number" && quantity === "0") delete next[modificationId];
      else next[modificationId] = { product, quantity };
      return next;
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (running.current || closed) return;
    const lines = entries.map(({ product, quantity }) => ({ modificationId: product.modificationId, quantity: quantityValue(quantity) }));
    if (!attempt && (!lines.length || lines.some((line) => line.quantity <= 0 || line.quantity > maxQuantity))) {
      setError("Mahsulot tanlang va musbat miqdor kiriting. Kasr qismi 3 xonagacha bo‘lishi mumkin.");
      return;
    }
    const data = attempt ?? {
      visitId, lines, capturedAt: new Date().toISOString(), clientRef: crypto.randomUUID(),
      ...(paymentIntent ? { paymentIntent } : {}), ...(note.trim() ? { note: note.trim() } : {}),
    };
    running.current = true;
    setBusy(true);
    onBusy(true);
    setError("");
    setStockIssue(undefined);
    setAttempt(data);
    storeSfaOrderAttempt(storageKey, data);
    try {
      const order = await sfaApi.createOrder(data);
      storeSfaOrderAttempt(storageKey);
      setAttempt(undefined);
      setReceipt(order);
      onAccepted(order);
    } catch (failure) {
      const problem = sfaOrderError(failure);
      if (problem.code === "errors.sfa.out_of_stock") {
        setStockIssue(problem.modificationId);
        resetCatalog();
      }
      const retry = problem.status === undefined || problem.status >= 500 || problem.status === 408 || problem.status === 429
        || (problem.status === 409 && !problem.code?.startsWith("errors.sfa."));
      if (!retry) {
        // A retry from a reopened editor still needs editable quantities after a rejection.
        if (attempt && !entries.length) {
          setCart(Object.fromEntries(data.lines.map(({ modificationId, quantity }) => [modificationId, {
            product: catalog.items.find((item) => item.modificationId === modificationId)
              ?? { modificationId, name: modificationId, unit: "", imageUrl: null, price: "", currency: "", freeStock: "" },
            quantity: String(quantity),
          }])));
          setPaymentIntent(data.paymentIntent ?? "");
          setNote(data.note ?? "");
        }
        storeSfaOrderAttempt(storageKey);
        setAttempt(undefined);
      }
      if (problem.code === "errors.sfa.visit_closed" || problem.code === "errors.sfa.visit_not_found") setClosed(true);
      setError(problem.code === "errors.sfa.order_deleted"
        ? "Ofis bu buyurtmani o‘chirgan. Yangisini yaratish uchun savatni tekshirib, qayta yuboring."
        : getApiErrorMessage(failure));
    } finally {
      running.current = false;
      setBusy(false);
      onBusy(false);
    }
  }

  if (receipt) return <section className="space-y-3">
    <p role="status" className="rounded-xl bg-emerald-50 p-3 font-bold text-emerald-800">Qabul qilindi{receipt.docNumber ? ` · ${receipt.docNumber}` : ""}</p>
    <ul className="divide-y divide-slate-200">{receipt.lines.map((line) => <li key={line.modificationId} className="py-2 text-sm">
      <p className="font-bold">{line.name}</p>
      <p>{line.quantity} × {line.price} {line.currency} · {line.amount} {line.currency}</p>
      {Number(line.discount) > 0 && <p>Chegirma {line.discount} {line.currency}</p>}
    </li>)}</ul>
    <div className="font-bold">Jami <SfaAmounts amounts={receipt.sums} /></div>
  </section>;

  function quantityControls(product: SfaProduct) {
    const quantity = cart[product.modificationId]?.quantity;
    return <div className="flex shrink-0 items-center gap-1">
      <button type="button" className={sfaButton} aria-label={`${product.name} miqdorini kamaytirish`} disabled={!quantity} onClick={() => changeQuantity(product, -1)}>−</button>
      <input className={`${sfaInput} w-20 px-1 text-center`} aria-label={`${product.name} miqdori`} inputMode="decimal" value={quantity ?? ""} placeholder="0" onChange={(event) => changeQuantity(product, event.target.value)} />
      <button type="button" className={sfaButton} aria-label={`${product.name} miqdorini oshirish`} disabled={(quantity === undefined && entries.length >= maxLines) || quantityValue(quantity ?? "") >= maxQuantity} onClick={() => changeQuantity(product, 1)}>+</button>
    </div>;
  }

  return <form onSubmit={(event) => void submit(event)} className="space-y-3">
    <SfaError message={error} />
    {attempt ? <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm">Buyurtmadagi mahsulotlar soni: {attempt.lines.length}. Qayta yuborishda shu buyurtmaning kaliti ishlatiladi.</p> :
      <fieldset disabled={busy || closed} className="min-w-0 space-y-3">
        <SfaField label="Mahsulot nomi, shtrix-kod yoki artikul"><input className={sfaInput} type="search" value={search} onChange={(event) => resetCatalog(event.target.value)} /></SfaField>
        <SfaError message={catalogError} />
        {catalog.items.length > 0 && <div className="max-h-72 space-y-2 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 p-2">
        <ul className="divide-y divide-slate-200">{catalog.items.map((product) => <li key={product.modificationId} className={`flex flex-wrap items-center gap-2 py-2 ${stockIssue === product.modificationId ? "bg-red-50" : ""}`}>
          <ProductImage product={product} />
          <div className="min-w-28 flex-1 break-words text-sm">
            <p className="font-bold">{product.name}</p>
            <p>{product.price} {product.currency} / {product.unit}</p>
            <p className="text-slate-600">Qoldiq {product.freeStock} {product.unit}</p>
          </div>
          {quantityControls(product)}
        </li>)}</ul>
        {catalog.cursor && <button type="button" className={sfaButton} disabled={loading} onClick={() => void loadMore()}>Yana yuklash</button>}
        </div>}
        {loading && <p role="status" className="text-sm">Mahsulotlar yuklanmoqda…</p>}
        {!loading && !catalogError && !catalog.items.length && <p className="text-sm text-slate-600">Mahsulot topilmadi.</p>}
        {!loading && catalogError && !catalog.cursor && <button type="button" className={sfaButton} onClick={() => resetCatalog()}>Yangilash</button>}
        {entries.length > 0 && <section className="rounded-xl border border-slate-200 p-3">
          <h3 className="font-bold">Savat ({entries.length}/{maxLines})</h3>
          <ul className="divide-y divide-slate-200">{entries.map(({ product }) => {
            const current = catalog.items.find(({ modificationId }) => modificationId === product.modificationId) ?? product;
            return <li key={product.modificationId} className={`flex flex-wrap items-center gap-2 py-2 text-sm ${stockIssue === product.modificationId ? "text-red-800" : ""}`}>
              <span className="min-w-28 flex-1 break-words">{current.name}{stockIssue === product.modificationId && " · Qoldiq yetarli emas"}</span>{quantityControls(current)}
              <button type="button" className={sfaButton} aria-label={`${current.name}ni savatdan olib tashlash`} onClick={() => changeQuantity(current, -maxQuantity)}>×</button>
            </li>;
          })}</ul>
        </section>}
        <SfaField label="To‘lov turi"><select className={sfaInput} value={paymentIntent} onChange={(event) => setPaymentIntent(event.target.value as SfaPaymentIntent | "")}>
          <option value="">Tanlanmagan</option><option value="CASH">Naqd</option><option value="CREDIT">Qarz</option><option value="TRANSFER">O‘tkazma</option>
        </select></SfaField>
        <SfaField label="Izoh"><textarea className={sfaInput} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={1000} /></SfaField>
      </fieldset>}
    <button className={sfaPrimary} disabled={busy || closed || (!attempt && !entries.length)}>{busy ? "Yuborilmoqda…" : attempt ? "Qayta yuborish" : "Buyurtmani yuborish"}</button>
  </form>;
}
