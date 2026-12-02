"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Minus,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  Weight,
  X,
} from "lucide-react";

const filters = [
  { value: "all", label: "Todos" },
  { value: "kg", label: "Por kilo" },
  { value: "bulk", label: "Bultos" },
  { value: "accessory", label: "Accesorios" },
  { value: "health", label: "Salud" },
  { value: "habitat", label: "Hábitat" },
];

const typeLabels = {
  kg: "Por kilogramo",
  bulk: "Bulto",
  accessory: "Accesorio",
  health: "Salud",
  habitat: "Hábitat",
  unit: "Pieza",
  service: "Servicio / otro",
};

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

function getPrice(product) {
  return product.sellType === "kg" ? product.pricePerKg : product.price;
}

export default function POSPage() {
  const user = useAuth();
  const searchParams = useSearchParams();
  const selectedStoreId = searchParams.get("storeId");
  const storeQuery = selectedStoreId ? `?storeId=${encodeURIComponent(selectedStoreId)}` : "";
  const activeProductsUrl = `/api/products?active=true${selectedStoreId ? `&storeId=${encodeURIComponent(selectedStoreId)}` : ""}`;
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [notice, setNotice] = useState(null);
  const [customEditor, setCustomEditor] = useState(null);
  const [cartFeedback, setCartFeedback] = useState(null);
  const [saleDate, setSaleDate] = useState("");
  const feedbackSequence = useRef(0);

  const loadProducts = async () => {
    const response = await fetch(activeProductsUrl);
    if (!response.ok) throw new Error("No pudimos cargar el inventario.");
    const data = await response.json();
    setProducts(data);
    return data;
  };

  useEffect(() => {
    let ignore = false;
    fetch(activeProductsUrl)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        if (!ignore) setProducts(data);
      })
      .catch(() => {
        if (!ignore) setNotice({ type: "error", text: "No pudimos cargar el inventario." });
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [activeProductsUrl]);

  useEffect(() => {
    if (!cartFeedback) return;
    const timeout = window.setTimeout(() => setCartFeedback(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [cartFeedback]);

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(search.trim().toLowerCase());
    return matchesSearch && (filter === "all" || product.sellType === filter);
  });

  const showCartFeedback = (productId, kind, text) => {
    feedbackSequence.current += 1;
    setCartFeedback({ id: `${productId}-${feedbackSequence.current}`, productId, kind, text });
  };

  const addToCart = (product) => {
    if (product.stock <= 0) return;
    setNotice(null);
    const existing = cart.find((item) => item.lineId === product.id);
    if (existing?.sellType === "kg") {
      showCartFeedback(product.id, "present", `${product.name} ya está en la canasta. Ajusta ahí los kilogramos.`);
      return;
    }
    if (existing && existing.quantity >= product.stock) {
      showCartFeedback(product.id, "limit", `${product.name} ya alcanzó el máximo disponible.`);
      return;
    }
    setCart((current) => {
      const currentItem = current.find((item) => item.lineId === product.id);
      if (currentItem) {
        if (product.sellType === "kg") return current;
        return current.map((item) =>
          item.lineId === product.id
            ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) }
            : item,
        );
      }
      return [
        ...current,
        {
          productId: product.id,
          lineId: product.id,
          name: product.name,
          sellType: product.sellType,
          price: getPrice(product),
          stock: product.stock,
          quantity: Math.min(product.sellType === "kg" ? 0.5 : 1, product.stock),
        },
      ];
    });
    showCartFeedback(product.id, "added", `${product.name} se agregó a la canasta.`);
  };

  const updateQuantity = (lineId, value) => {
    const quantity = Number(value);
    if (!Number.isFinite(quantity)) return;
    setCart((current) =>
      current.map((item) =>
        item.lineId === lineId ? { ...item, quantity: Math.max(0, quantity) } : item,
      ),
    );
  };

  const removeItem = (lineId) => {
    setCart((current) => current.filter((item) => item.lineId !== lineId));
  };

  const saveCustomItem = (item) => {
    const exists = cart.some((cartItem) => cartItem.lineId === item.lineId);
    setCart((current) => {
      return exists
        ? current.map((cartItem) => cartItem.lineId === item.lineId ? item : cartItem)
        : [...current, item];
    });
    setCustomEditor(null);
    setNotice(null);
    showCartFeedback(item.lineId, "added", exists ? `${item.name} se actualizó en la canasta.` : `${item.name} se agregó a la canasta.`);
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = cart.reduce((sum, item) => sum + (item.sellType === "kg" ? 1 : item.quantity), 0);
  const canCheckout = cart.length > 0 && cart.every((item) => item.quantity > 0 && (!Number.isFinite(item.stock) || item.quantity <= item.stock));

  const handleCheckout = async () => {
    if (!canCheckout || checkingOut) return;
    setCheckingOut(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/sales${storeQuery}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(user.role === "admin" && saleDate ? { saleDate: new Date(saleDate).toISOString() } : {}),
          items: cart.map((item) => item.productId
            ? { productId: item.productId, quantity: item.quantity }
            : {
                customName: item.name,
                description: item.description,
                sellType: item.sellType,
                quantity: item.quantity,
                price: item.price,
                cost: item.cost,
              }),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo completar la venta.");

      const freshProducts = await loadProducts();
      setCart([]);
      setSaleDate("");
      setNotice({ type: "success", text: `Venta registrada por ${money.format(result.total)}.` });
      setProducts(freshProducts);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="rise-in">
      <section className="mb-5 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#e76532]">Venta rápida</p>
          <h1 className="text-3xl font-black tracking-[-0.045em] text-[#17221d] sm:text-4xl">¿Qué llevamos hoy?</h1>
          <p className="mt-2 max-w-xl text-sm text-[#66736b] sm:text-base">Selecciona productos, ajusta cantidades y cobra en pocos pasos.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={() => setCustomEditor({})} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#bd4520] px-5 text-sm font-black text-white shadow-[0_10px_25px_rgb(189_69_32/22%)] transition hover:bg-[#963619]">
            <FilePlus2 size={18} /> Venta libre
          </button>
          <div className="flex items-center gap-3 rounded-2xl border border-[#ded9cc] bg-[#fffdf8] px-4 py-3 shadow-sm">
            <span className="grid size-9 place-items-center rounded-xl bg-[#356859]/10 text-[#356859]"><PackageOpen size={19} /></span>
            <span>
              <span className="block text-xs font-semibold text-[#66736b]">Productos disponibles</span>
              <span className="block text-lg font-black leading-tight">{products.filter((p) => p.stock > 0).length}</span>
            </span>
          </div>
        </div>
      </section>

      {cartFeedback && (
        <div key={cartFeedback.id} className={`cart-feedback fixed left-1/2 top-20 z-[60] flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 shadow-[0_16px_45px_rgb(23_34_29/22%)] ${cartFeedback.kind === "added" ? "border-emerald-200 bg-[#f3faf6] text-emerald-900" : cartFeedback.kind === "limit" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-[#ded9cc] bg-[#fffdf8] text-[#17221d]"}`} role="status" aria-live="polite">
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${cartFeedback.kind === "added" ? "bg-[#356859] text-white" : "bg-[#e76532]/10 text-[#bd4520]"}`}><CheckCircle2 size={19} /></span>
          <p className="text-sm font-black leading-snug">{cartFeedback.text}</p>
        </div>
      )}

      {notice && (
        <div className={`mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} role="status">
          {notice.type === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}
          {notice.text}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="min-w-0">
          <div className="mb-5 rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-3 shadow-[0_10px_30px_rgb(23_34_29/5%)] sm:p-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#66736b]" size={20} />
              <input
                name="product-search"
                type="search"
                placeholder="Buscar alimento, accesorio..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-12 w-full rounded-2xl border border-[#ded9cc] bg-white pl-12 pr-4 text-sm font-semibold outline-none transition placeholder:font-normal placeholder:text-[#9a9f9b] focus:border-[#e76532] focus:ring-4 focus:ring-[#e76532]/10"
              />
            </label>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black transition ${filter === item.value ? "bg-[#17221d] text-white" : "bg-[#f4f1e8] text-[#5f6b64] hover:text-[#17221d]"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-44 animate-pulse rounded-3xl bg-white/70" />)}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-3xl border border-dashed border-[#cfc8b8] bg-[#fffdf8]/50 p-8 text-center">
              <div><PackageOpen className="mx-auto mb-3 text-[#9a9f9b]" size={34} /><p className="font-black">No encontramos productos</p><p className="mt-1 text-sm text-[#66736b]">Prueba otra búsqueda o revisa el inventario.</p></div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filteredProducts.map((product) => {
                const soldOut = product.stock <= 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => addToCart(product)}
                    className="group relative min-h-44 overflow-hidden rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-4 text-left shadow-[0_8px_25px_rgb(23_34_29/5%)] transition hover:-translate-y-1 hover:border-[#e76532]/50 hover:shadow-[0_14px_32px_rgb(23_34_29/10%)] disabled:cursor-not-allowed disabled:opacity-55 sm:p-5"
                  >
                    <span className={`mb-5 grid size-10 place-items-center rounded-2xl ${product.sellType === "kg" ? "bg-[#356859]/10 text-[#356859]" : "bg-[#e76532]/10 text-[#e76532]"}`}>
                      {product.sellType === "kg" ? <Weight size={20} /> : <PackageOpen size={20} />}
                    </span>
                    <span className="block line-clamp-2 text-sm font-black leading-snug text-[#17221d] sm:text-base">{product.name}</span>
                    <span className="mt-1 block text-[11px] font-bold uppercase tracking-wide text-[#5f6b64]">{typeLabels[product.sellType] || "Producto"}</span>
                    <span className="mt-4 flex items-end justify-between gap-2">
                      <span className="text-lg font-black tracking-tight text-[#17221d]">{money.format(getPrice(product))}<small className="text-[10px] font-bold text-[#66736b]">{product.sellType === "kg" ? "/kg" : ""}</small></span>
                      <span className={`text-[10px] font-black ${soldOut ? "text-red-600" : "text-[#66736b]"}`}>{soldOut ? "Agotado" : `${product.stock} disp.`}</span>
                    </span>
                    {cartFeedback?.productId === product.id ? <span key={cartFeedback.id} className={`product-added-ping absolute right-4 top-4 grid size-8 place-items-center rounded-full text-white shadow-lg ${cartFeedback.kind === "limit" ? "bg-amber-500" : "bg-[#356859]"}`}><CheckCircle2 size={17} /></span> : <span className="absolute right-4 top-4 grid size-7 place-items-center rounded-full bg-[#17221d] text-white opacity-0 transition group-hover:opacity-100"><Plus size={15} /></span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="h-fit overflow-hidden rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] shadow-[0_18px_50px_rgb(23_34_29/10%)] xl:sticky xl:top-24">
          <div className="flex items-center justify-between border-b border-[#ded9cc] px-5 py-5">
            <div className="flex items-center gap-3"><span key={cartFeedback?.id || "idle-cart"} className={`grid size-10 place-items-center rounded-2xl bg-[#17221d] text-white ${cartFeedback?.kind === "added" ? "basket-pop" : ""}`}><ShoppingBasket size={20} /></span><div><h2 className="font-black">Venta actual</h2><p className="text-xs font-semibold text-[#66736b]">{itemCount} {itemCount === 1 ? "artículo" : "artículos"}</p></div></div>
            {cart.length > 0 && <button type="button" onClick={() => setCart([])} className="text-xs font-bold text-[#bd4520] hover:underline">Vaciar</button>}
          </div>

          <div className="max-h-[52vh] space-y-3 overflow-y-auto p-4 xl:max-h-[calc(100vh-390px)]">
            {cart.length === 0 ? (
              <div className="grid min-h-48 place-items-center text-center"><div><ShoppingBasket className="mx-auto mb-3 text-[#c5c3bb]" size={36} /><p className="text-sm font-black">Tu carrito está vacío</p><p className="mt-1 text-xs text-[#66736b]">Toca un producto para agregarlo.</p></div></div>
            ) : cart.map((item) => (
              <article key={item.lineId} className="rounded-2xl border border-[#e5e0d5] bg-white p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="flex items-center gap-2"><h3 className="truncate text-sm font-black">{item.name}</h3>{item.custom && <span className="shrink-0 rounded-md bg-[#e76532]/10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#bd4520]">Libre</span>}</div><p className="mt-0.5 text-xs font-semibold text-[#66736b]">{money.format(item.price)}{item.sellType === "kg" ? "/kg" : " c/u"}</p>{item.custom && <p className="mt-1 line-clamp-2 text-[11px] text-[#5f6b64]">{item.description}</p>}</div>
                  <div className="flex shrink-0 gap-1">{item.custom && <button type="button" onClick={() => setCustomEditor(item)} aria-label={`Editar ${item.name}`} className="grid size-8 place-items-center rounded-xl text-[#356859] hover:bg-emerald-50"><Pencil size={15} /></button>}<button type="button" onClick={() => removeItem(item.lineId)} aria-label={`Quitar ${item.name}`} className="grid size-8 place-items-center rounded-xl text-[#9b4b3b] hover:bg-red-50"><Trash2 size={16} /></button></div>
                </div>

                {item.sellType === "kg" ? (
                  <WeightInputs key={item.editVersion || item.lineId} item={item} onUpdate={updateQuantity} />
                ) : (
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center rounded-xl border border-[#ded9cc] bg-[#f8f6f0] p-1">
                      <button type="button" onClick={() => item.quantity <= 1 ? removeItem(item.lineId) : updateQuantity(item.lineId, item.quantity - 1)} aria-label="Restar uno" className="grid size-8 place-items-center rounded-lg hover:bg-white"><Minus size={15} /></button>
                      <span className="w-9 text-center text-sm font-black">{item.quantity}</span>
                      <button type="button" disabled={Number.isFinite(item.stock) && item.quantity >= item.stock} onClick={() => updateQuantity(item.lineId, item.quantity + 1)} aria-label="Sumar uno" className="grid size-8 place-items-center rounded-lg hover:bg-white disabled:opacity-30"><Plus size={15} /></button>
                    </div>
                    <span className="text-base font-black">{money.format(item.price * item.quantity)}</span>
                  </div>
                )}
                {item.sellType === "kg" && <p className="mt-3 text-right text-base font-black">{money.format(item.price * item.quantity)}</p>}
              </article>
            ))}
          </div>

          <div className="border-t border-[#ded9cc] bg-[#f8f6f0] p-5">
            {user.role === "admin" && (
              <label className="mb-4 block text-xs font-black uppercase tracking-wide text-[#66736b]">
                Fecha de la venta
                <input type="datetime-local" value={saleDate} onChange={(event) => setSaleDate(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[#ded9cc] bg-white px-3 text-sm font-bold normal-case outline-none focus:border-[#e76532] focus:ring-4 focus:ring-[#e76532]/10" />
                <span className="mt-1.5 block text-[10px] font-semibold normal-case tracking-normal">Opcional. Solo se permiten fechas pasadas; déjala vacía para usar este momento.</span>
              </label>
            )}
            <div className="mb-4 flex items-end justify-between"><span className="text-sm font-bold text-[#66736b]">Total a cobrar</span><span className="text-3xl font-black tracking-[-0.04em]">{money.format(total)}</span></div>
            <button type="button" disabled={!canCheckout || checkingOut} onClick={handleCheckout} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#e76532] text-sm font-black text-white shadow-[0_10px_25px_rgb(231_101_50/25%)] transition hover:bg-[#bd4520] disabled:cursor-not-allowed disabled:bg-[#b7b7b2] disabled:shadow-none">
              {checkingOut ? "Procesando venta..." : "Cobrar ahora"}
              {!checkingOut && <span aria-hidden="true">→</span>}
            </button>
          </div>
        </aside>
      </div>
      {customEditor && (
        <CustomSaleEditor
          key={customEditor.lineId || "new-custom-item"}
          initialItem={customEditor}
          onClose={() => setCustomEditor(null)}
          onSave={saveCustomItem}
        />
      )}
    </div>
  );
}

function WeightInputs({ item, onUpdate }) {
  const [kilograms, setKilograms] = useState(String(item.quantity));
  const [amount, setAmount] = useState((item.quantity * item.price).toFixed(2));
  const overStock = Number.isFinite(item.stock) && Number(item.quantity) > item.stock;

  const changeKilograms = (value) => {
    setKilograms(value);
    if (value === "") {
      setAmount("");
      onUpdate(item.lineId, 0);
      return;
    }
    const quantity = Number(value);
    if (Number.isFinite(quantity)) {
      setAmount((quantity * item.price).toFixed(2));
      onUpdate(item.lineId, quantity);
    }
  };

  const changeAmount = (value) => {
    setAmount(value);
    if (value === "") {
      setKilograms("");
      onUpdate(item.lineId, 0);
      return;
    }
    const enteredAmount = Number(value);
    if (Number.isFinite(enteredAmount)) {
      const quantity = enteredAmount / item.price;
      setKilograms(String(Number(quantity.toFixed(3))));
      onUpdate(item.lineId, quantity);
    }
  };

  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <label className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">
        Kilogramos
        <input name={`kg-${item.lineId}`} inputMode="decimal" type="number" min="0.01" step="0.01" value={kilograms} onChange={(event) => changeKilograms(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#ded9cc] px-3 text-sm font-bold outline-none focus:border-[#e76532]" />
      </label>
      <label className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">
        Importe
        <input name={`amount-${item.lineId}`} inputMode="decimal" type="number" min="0" step="0.01" value={amount} onChange={(event) => changeAmount(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#ded9cc] px-3 text-sm font-bold outline-none focus:border-[#e76532]" />
      </label>
      {overStock && <p className="col-span-2 text-[10px] font-bold text-red-600">Solo hay {Number(item.stock.toFixed(2))} kg disponibles.</p>}
    </div>
  );
}

function CustomSaleEditor({ initialItem, onClose, onSave }) {
  const [form, setForm] = useState({
    name: initialItem.name || "",
    description: initialItem.description || "",
    sellType: initialItem.sellType || "unit",
    quantity: initialItem.quantity || "1",
    price: initialItem.price || "",
    cost: initialItem.cost ?? "",
  });

  const quantity = Number(form.quantity) || 0;
  const price = Number(form.price) || 0;
  const cost = Number(form.cost) || 0;
  const subtotal = quantity * price;
  const profit = quantity * (price - cost);

  const submit = (event) => {
    event.preventDefault();
    onSave({
      lineId: initialItem.lineId || `custom-${globalThis.crypto.randomUUID()}`,
      productId: null,
      custom: true,
      name: form.name.trim(),
      description: form.description.trim(),
      sellType: form.sellType,
      quantity,
      price,
      cost,
      stock: null,
      editVersion: Date.now(),
    });
  };

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17221d]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="custom-sale-title" className="max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-[#fffdf8] shadow-2xl sm:max-w-2xl sm:rounded-[28px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ded9cc] bg-[#fffdf8]/95 px-5 py-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-[#e76532]/10 text-[#bd4520]"><FilePlus2 size={20} /></span>
            <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#bd4520]">Partida sin inventario</p><h2 id="custom-sale-title" className="text-lg font-black">{initialItem.lineId ? "Editar venta libre" : "Agregar venta libre"}</h2></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar venta libre" className="grid size-10 place-items-center rounded-xl hover:bg-[#f4f1e8]"><X size={20} /></button>
        </div>

        <form onSubmit={submit} className="p-5 sm:p-6">
          <div className="mb-5 rounded-2xl border border-[#e7c8b8] bg-[#fff3ec] px-4 py-3 text-xs font-semibold leading-relaxed text-[#7d442e]">
            Esta partida se guardará en el historial, pero no creará un producto ni modificará existencias.
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <CustomField label="Nombre" className="sm:col-span-2">
              <input name="custom-name" required maxLength={120} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Ej. Correa especial" className="custom-field" />
            </CustomField>
            <CustomField label="Descripción" className="sm:col-span-2">
              <textarea name="custom-description" required maxLength={400} rows={3} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Color, tamaño, presentación o detalles de la venta" className="custom-field min-h-24 resize-y py-3" />
            </CustomField>
            <CustomField label="Unidad de venta">
              <select name="custom-sell-type" required value={form.sellType} onChange={(event) => update("sellType", event.target.value)} className="custom-field">
                <option value="unit">Pieza</option>
                <option value="kg">Kilogramo</option>
                <option value="service">Servicio / otro</option>
              </select>
            </CustomField>
            <CustomField label="Cantidad">
              <input name="custom-quantity" required type="number" min={form.sellType === "unit" ? "1" : "0.01"} step={form.sellType === "unit" ? "1" : "0.01"} value={form.quantity} onChange={(event) => update("quantity", event.target.value)} className="custom-field" />
            </CustomField>
            <CustomField label="Precio unitario">
              <input name="custom-price" required type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => update("price", event.target.value)} placeholder="$ 0.00" className="custom-field" />
            </CustomField>
            <CustomField label="Costo unitario">
              <input name="custom-cost" required type="number" min="0" step="0.01" value={form.cost} onChange={(event) => update("cost", event.target.value)} placeholder="$ 0.00" className="custom-field" />
            </CustomField>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#f4f1e8] p-4">
            <div><p className="text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">Subtotal</p><p className="mt-1 text-xl font-black">{money.format(subtotal)}</p></div>
            <div><p className="text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">Ganancia estimada</p><p className={`mt-1 text-xl font-black ${profit < 0 ? "text-red-700" : "text-[#356859]"}`}>{money.format(profit)}</p></div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="h-11 rounded-xl px-5 text-sm font-black text-[#66736b] hover:bg-[#f4f1e8]">Cancelar</button>
            <button type="submit" className="h-11 rounded-xl bg-[#bd4520] px-6 text-sm font-black text-white shadow-[0_8px_20px_rgb(189_69_32/20%)] hover:bg-[#963619]">{initialItem.lineId ? "Guardar cambios" : "Agregar al carrito"}</button>
          </div>
          <style jsx>{`.custom-field { width: 100%; min-height: 3rem; border: 1px solid #ded9cc; border-radius: .875rem; background: white; padding-left: .875rem; padding-right: .875rem; color: #17221d; outline: none; } .custom-field:focus { border-color: #e76532; box-shadow: 0 0 0 4px rgb(231 101 50 / 10%); }`}</style>
        </form>
      </section>
    </div>,
    document.body,
  );
}

function CustomField({ label, children, className = "" }) {
  return <label className={`block text-xs font-black uppercase tracking-wide text-[#5f6b64] ${className}`}><span className="mb-2 block">{label}</span>{children}</label>;
}
