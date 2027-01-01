"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import ConfirmActionModal from "@/components/ConfirmActionModal";
import SuccessModal from "@/components/SuccessModal";
import StoreSelector from "@/components/StoreSelector";
import { productTypeStyles } from "@/lib/product-types";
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
  X,
} from "lucide-react";

const filters = [
  { value: "all", label: "Todos" },
  { value: "kg", label: "Por kilo" },
  { value: "bulk", label: "Bultos" },
  { value: "accessory", label: "Accesorios" },
  { value: "health", label: "Salud" },
  { value: "habitat", label: "Hábitat" },
  { value: "treats", label: "Premios" },
];

const typeLabels = {
  kg: "Por kilogramo",
  bulk: "Bulto",
  accessory: "Accesorio",
  health: "Salud",
  habitat: "Hábitat",
  treats: "Premios",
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

function ProductThumbnail({ src }) {
  const [failed, setFailed] = useState(false);
  return <span className="mb-2 flex h-20 w-full items-center justify-center overflow-hidden rounded-2xl bg-[#f2f2f7] text-center text-[10px] font-semibold text-[#636366]">
    {src && !failed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-contain" />
    ) : "Imagen no disponible"}
  </span>;
}

export default function POSPage() {
  const user = useAuth();
  const searchParams = useSearchParams();
  const [selectedStoreId, setSelectedStoreId] = useState(searchParams.get("storeId") || "");
  const [pendingStoreId, setPendingStoreId] = useState(null);
  const storeQuery = selectedStoreId ? `?storeId=${encodeURIComponent(selectedStoreId)}` : "";
  const activeProductsUrl = `/api/products?active=true${selectedStoreId ? `&storeId=${encodeURIComponent(selectedStoreId)}` : ""}`;
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [notice, setNotice] = useState(null);
  const [success, setSuccess] = useState(null);
  const [customEditor, setCustomEditor] = useState(null);
  const [cartFeedback, setCartFeedback] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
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
    if (user.role === "admin" && !selectedStoreId) return;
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
  }, [activeProductsUrl, selectedStoreId, user.role]);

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
      setCartOpen(true);
      showCartFeedback(product.id, "present", `${product.name} ya está en la canasta. Ajusta ahí los kilogramos.`);
      return;
    }
    if (existing && existing.quantity >= product.stock) {
      setCartOpen(true);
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
          quantity: product.sellType === "kg" ? Math.min(1, product.stock) : 1,
        },
      ];
    });
    setCartOpen(true);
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
    setCartOpen(true);
    showCartFeedback(item.lineId, "added", exists ? `${item.name} se actualizó en la canasta.` : `${item.name} se agregó a la canasta.`);
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = cart.reduce((sum, item) => sum + (item.sellType === "kg" ? 1 : item.quantity), 0);
  const canCheckout = (user.role !== "admin" || Boolean(selectedStoreId)) && cart.length > 0 && cart.every((item) => item.quantity > 0 && (!Number.isFinite(item.stock) || item.quantity <= item.stock));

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

      setCart([]);
      setSaleDate("");
      setCartOpen(false);
      setSuccess({ title: "Venta realizada", description: `La venta se registró correctamente por ${money.format(result.total)}.` });
      try {
        await loadProducts();
      } catch {
        setProducts([]);
        setNotice({ type: "error", text: "La venta se registró, pero no se pudo actualizar el inventario. Recarga la página antes de continuar." });
      }
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="rise-in">
      {success && <SuccessModal title={success.title} description={success.description} onClose={() => setSuccess(null)} />}
      <section className="mb-5 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#303034]">Venta rápida</p>
          <h1 className="text-3xl font-black tracking-[-0.045em] text-[#1c1c1e] sm:text-4xl">¿Qué llevamos hoy?</h1>
          <p className="mt-2 max-w-xl text-sm text-[#636366] sm:text-base">Selecciona productos, ajusta cantidades y cobra en pocos pasos.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" disabled={user.role === "admin" && !selectedStoreId} onClick={() => setCustomEditor({})} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#242426] px-5 text-sm font-black text-white shadow-[0_10px_25px_rgb(28_28_30/22%)] transition hover:bg-[#48484a] disabled:opacity-50">
            <FilePlus2 size={18} /> Venta libre
          </button>
          <button type="button" onClick={() => setCartOpen(true)} className="flex min-h-12 items-center justify-center gap-3 rounded-2xl bg-[#356859] px-6 text-left text-white shadow-[0_10px_25px_rgb(28_28_30/22%)] transition hover:bg-[#3a3a3c]">
            <span className="relative grid size-8 place-items-center rounded-xl bg-white/10"><ShoppingBasket size={18} />{itemCount > 0 && <span className="absolute -right-1.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-white px-1 text-[9px] font-black text-[#1c1c1e]">{itemCount}</span>}</span>
            <span>
              <span className="block text-[10px] font-black uppercase tracking-[0.14em] text-white/60">Carrito</span>
              <span className="block text-sm font-black">{cart.length > 0 ? money.format(total) : "Vacío"}</span>
            </span>
          </button>
          <div className="flex items-center gap-3 rounded-2xl border border-[#d8d8dd] bg-white px-4 py-3 shadow-[0_6px_18px_rgb(28_28_30/7%)]">
            <span className="grid size-9 place-items-center rounded-xl bg-[#356859]/10 text-[#356859]"><PackageOpen size={19} /></span>
            <span>
              <span className="block text-xs font-semibold text-[#636366]">Productos disponibles</span>
              <span className="block text-lg font-black leading-tight">{products.filter((p) => p.stock > 0).length}</span>
            </span>
          </div>
        </div>
      </section>

      {user.role === "admin" && <StoreSelector value={selectedStoreId} disabled={checkingOut || Boolean(customEditor)} onChange={(value) => {
        if (cart.length) setPendingStoreId(value);
        else { setProducts([]); setLoading(true); setSelectedStoreId(value); }
      }} />}
      {pendingStoreId !== null && <ConfirmActionModal title="Cambiar de sucursal" description="Se vaciará la canasta para evitar mezclar productos de distintas sucursales." confirmLabel="Vaciar y cambiar" onClose={() => setPendingStoreId(null)} onConfirm={() => { setCart([]); setCartOpen(false); setProducts([]); setLoading(true); setSelectedStoreId(pendingStoreId); setPendingStoreId(null); }} />}
      {user.role === "admin" && !selectedStoreId && <p className="mb-5 text-sm font-bold text-[#636366]">Selecciona la sucursal donde se realizará la venta.</p>}
      {cartFeedback && (
        <div key={cartFeedback.id} className={`cart-feedback fixed left-1/2 top-20 z-[80] flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 shadow-[0_16px_45px_rgb(28_28_30/22%)] ${cartFeedback.kind === "added" ? "border-emerald-200 bg-[#f3faf6] text-emerald-900" : cartFeedback.kind === "limit" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-[#d8d8dd] bg-[#ffffff] text-[#1c1c1e]"}`} role="status" aria-live="polite">
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${cartFeedback.kind === "added" ? "bg-[#356859] text-white" : "bg-[#303034]/10 text-[#242426]"}`}><CheckCircle2 size={19} /></span>
          <p className="text-sm font-black leading-snug">{cartFeedback.text}</p>
        </div>
      )}

      {notice && (
        <div className={`mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} role="status">
          {notice.type === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}
          {notice.text}
        </div>
      )}

      <section className="min-w-0">
          <div className="mb-5 rounded-[26px] border border-[#d8d8dd] bg-white/85 p-3 shadow-[0_2px_0_rgb(255_255_255/70%)_inset,0_12px_34px_rgb(28_28_30/7%)] backdrop-blur sm:p-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#636366]" size={20} />
              <input
                name="product-search"
                type="search"
                placeholder="Buscar alimento, accesorio..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-12 w-full rounded-2xl border border-[#d8d8dd] bg-white pl-12 pr-4 text-sm font-semibold outline-none transition placeholder:font-normal placeholder:text-[#8e8e93] focus:border-[#303034] focus:ring-4 focus:ring-[#303034]/10"
              />
            </label>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black transition ${filter === item.value ? "bg-[#1c1c1e] text-white shadow-[0_6px_16px_rgb(28_28_30/25%)]" : "bg-[#f2f2f7] text-[#636366] ring-1 ring-[#e5e5ea] hover:bg-white hover:text-[#1c1c1e]"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {user.role === "admin" && !selectedStoreId ? null : loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-36 animate-pulse rounded-3xl bg-white/70" />)}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-3xl border border-dashed border-[#c7c7cc] bg-[#ffffff]/50 p-8 text-center">
              <div><PackageOpen className="mx-auto mb-3 text-[#8e8e93]" size={34} /><p className="font-black">No encontramos productos</p><p className="mt-1 text-sm text-[#636366]">Prueba otra búsqueda o revisa el inventario.</p></div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((product) => {
                const soldOut = product.stock <= 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => addToCart(product)}
                    className="group relative flex min-h-36 flex-col overflow-hidden rounded-3xl border border-[#d8d8dd] bg-white p-3 text-left shadow-[0_10px_28px_rgb(28_28_30/6%)] ring-1 ring-white transition hover:-translate-y-1 hover:border-[#303034]/60 hover:shadow-[0_18px_40px_rgb(28_28_30/13%)] disabled:cursor-not-allowed disabled:opacity-55 sm:p-4"
                  >
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${productTypeStyles[product.sellType]?.bar || "bg-[#303034]"}`} />
                    <ProductThumbnail key={product.imageUrl || "no-image"} src={product.imageUrl} />
                    <span className="block line-clamp-2 text-sm font-black leading-snug text-[#1c1c1e] sm:text-base">{product.name}</span>
                    <span className="mt-1 block text-[11px] font-bold uppercase tracking-wide text-[#636366]">{typeLabels[product.sellType] || "Producto"}</span>
                    <span className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
                      <span className="inline-flex items-baseline gap-0.5 rounded-full bg-[#f2f2f7] px-2.5 py-1 text-base font-black tracking-tight text-[#1c1c1e] ring-1 ring-[#e5e5ea]">{money.format(getPrice(product))}<small className="text-[10px] font-bold text-[#636366]">{product.sellType === "kg" ? "/kg" : ""}</small></span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-black ${soldOut ? "bg-red-50 text-red-700" : "bg-[#356859]/10 text-[#356859]"}`}><span aria-hidden="true" className={`size-1.5 rounded-full ${soldOut ? "bg-red-500" : "bg-[#356859]"}`} />{soldOut ? "Agotado" : `${product.stock} disp.`}</span>
                    </span>
                    {cartFeedback?.productId === product.id ? <span key={cartFeedback.id} className={`product-added-ping absolute right-4 top-4 grid size-8 place-items-center rounded-full text-white shadow-lg ${cartFeedback.kind === "limit" ? "bg-amber-500" : "bg-[#356859]"}`}><CheckCircle2 size={17} /></span> : <span className="absolute right-4 top-4 grid size-7 place-items-center rounded-full bg-[#1c1c1e] text-white opacity-0 transition group-hover:opacity-100"><Plus size={15} /></span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

      {cart.length > 0 && !cartOpen && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label={`Abrir carrito: ${itemCount} artículos, ${money.format(total)}`}
          className="fixed bottom-24 right-4 z-40 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#1c1c1e] px-4 py-3 text-left text-white shadow-[0_18px_45px_rgb(28_28_30/30%)] transition hover:-translate-y-0.5 hover:bg-[#3a3a3c] md:bottom-6 md:right-6"
        >
          <span className="relative grid size-9 place-items-center rounded-xl bg-white/10"><ShoppingBasket size={19} /><span className="absolute -right-1.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-white px-1 text-[9px] font-black text-[#1c1c1e]">{itemCount}</span></span>
          <span>
            <span className="block text-[10px] font-black uppercase tracking-[0.14em] text-white/60">Ver carrito</span>
            <span className="block text-sm font-black">{money.format(total)}</span>
          </span>
        </button>
      )}

      {cartOpen && (
        <CartModal
          cart={cart}
          itemCount={itemCount}
          total={total}
          user={user}
          saleDate={saleDate}
          setSaleDate={setSaleDate}
          canCheckout={canCheckout}
          checkingOut={checkingOut}
          onCheckout={handleCheckout}
          onClose={() => setCartOpen(false)}
          onClear={() => setCart([])}
          onUpdateQuantity={updateQuantity}
          onRemoveItem={removeItem}
          onEditCustom={setCustomEditor}
          cartFeedback={cartFeedback}
        />
      )}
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

function CartModal({
  cart,
  itemCount,
  total,
  user,
  saleDate,
  setSaleDate,
  canCheckout,
  checkingOut,
  onCheckout,
  onClose,
  onClear,
  onUpdateQuantity,
  onRemoveItem,
  onEditCustom,
  cartFeedback,
}) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !event.target.closest?.("dialog[open]")) onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#1c1c1e]/60 backdrop-blur-sm sm:items-stretch sm:justify-end"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="cart-sheet-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[30px] border border-[#d8d8dd] bg-[#ffffff] shadow-[0_30px_80px_rgb(28_28_30/45%)] sm:max-h-none sm:h-full sm:max-w-[440px] sm:rounded-none sm:rounded-l-[30px]"
      >
        <header className="relative overflow-hidden border-b border-[#d8d8dd] bg-gradient-to-br from-[#f2f2f7] via-[#ffffff] to-[#eef5f0] px-5 py-5">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1c1c1e] via-[#8e8e93] to-[#e5e5ea]" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span key={cartFeedback?.id || "idle-cart"} className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-[#1c1c1e] text-white shadow-[0_8px_20px_rgb(28_28_30/25%)] ${cartFeedback?.kind === "added" ? "basket-pop" : ""}`}><ShoppingBasket size={21} /></span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#242426]">Mostrador</p>
                <h2 id="cart-title" className="text-xl font-black tracking-[-0.03em]">Venta actual</h2>
                <p className="text-xs font-semibold text-[#636366]">{itemCount} {itemCount === 1 ? "artículo en el carrito" : "artículos en el carrito"}</p>
              </div>
            </div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar carrito y seguir buscando" className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#d8d8dd] bg-white/80 text-[#1c1c1e] transition hover:bg-white hover:text-[#242426] focus:outline-none focus:ring-4 focus:ring-[#303034]/20"><X size={20} /></button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold text-[#636366]">Puedes cerrar esta ventana sin perder el carrito ni la búsqueda.</p>
            {cart.length > 0 && <button type="button" disabled={checkingOut} onClick={() => setConfirmClear(true)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[#d8d8dd] bg-white/80 px-3 text-xs font-black text-[#242426] transition hover:bg-white disabled:opacity-50"><Trash2 size={14} /> Vaciar</button>}
          </div>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {cart.length === 0 ? (
            <div className="grid h-full min-h-56 place-items-center text-center">
              <div>
                <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[#f2f2f7] text-[#c7c7cc]"><ShoppingBasket size={28} /></span>
                <p className="text-sm font-black">Tu carrito está vacío</p>
                <p className="mx-auto mt-1 max-w-56 text-xs text-[#636366]">Cierra esta ventana y toca un producto para agregarlo.</p>
                <button type="button" onClick={onClose} className="mt-4 rounded-xl bg-[#1c1c1e] px-4 py-2.5 text-xs font-black text-white transition hover:bg-[#3a3a3c]">Seguir vendiendo</button>
              </div>
            </div>
          ) : cart.map((item) => (
            <article key={item.lineId} className="rounded-2xl border border-[#e5e5ea] bg-white p-3.5 shadow-[0_6px_18px_rgb(28_28_30/5%)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><h3 className="truncate text-sm font-black">{item.name}</h3>{item.custom && <span className="shrink-0 rounded-md bg-[#303034]/10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#242426]">Libre</span>}</div>
                  <p className="mt-0.5 text-xs font-semibold text-[#636366]">{money.format(item.price)}{item.sellType === "kg" ? "/kg" : " c/u"}</p>
                  {item.custom && <p className="mt-1 line-clamp-2 text-[11px] text-[#636366]">{item.description}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  {item.custom && <button type="button" onClick={() => onEditCustom(item)} aria-label={`Editar ${item.name}`} className="grid size-8 place-items-center rounded-xl text-[#356859] hover:bg-emerald-50"><Pencil size={15} /></button>}
                  <button type="button" onClick={() => onRemoveItem(item.lineId)} aria-label={`Quitar ${item.name}`} className="grid size-8 place-items-center rounded-xl text-[#636366] hover:bg-red-50"><Trash2 size={16} /></button>
                </div>
              </div>

              {item.sellType === "kg" ? (
                <WeightInputs key={item.editVersion || item.lineId} item={item} onUpdate={onUpdateQuantity} />
              ) : (
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center rounded-xl border border-[#d8d8dd] bg-[#f7f7f9] p-1">
                    <button type="button" onClick={() => item.quantity <= 1 ? onRemoveItem(item.lineId) : onUpdateQuantity(item.lineId, item.quantity - 1)} aria-label="Restar uno" className="grid size-8 place-items-center rounded-lg hover:bg-white"><Minus size={15} /></button>
                    <span className="w-9 text-center text-sm font-black">{item.quantity}</span>
                    <button type="button" disabled={Number.isFinite(item.stock) && item.quantity >= item.stock} onClick={() => onUpdateQuantity(item.lineId, item.quantity + 1)} aria-label="Sumar uno" className="grid size-8 place-items-center rounded-lg hover:bg-white disabled:opacity-30"><Plus size={15} /></button>
                  </div>
                  <span className="text-base font-black">{money.format(item.price * item.quantity)}</span>
                </div>
              )}
              {item.sellType === "kg" && <p className="mt-3 text-right text-base font-black">{money.format(item.price * item.quantity)}</p>}
            </article>
          ))}
        </div>

        <footer className="border-t border-[#d8d8dd] bg-[#f7f7f9] p-5">
          {user.role === "admin" && (
            <label className="mb-4 block text-xs font-black uppercase tracking-wide text-[#636366]">
              Fecha de la venta
              <input type="datetime-local" value={saleDate} onChange={(event) => setSaleDate(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-[#d8d8dd] bg-white px-3 text-sm font-bold normal-case outline-none focus:border-[#303034] focus:ring-4 focus:ring-[#303034]/10" />
              <span className="mt-1.5 block text-[10px] font-semibold normal-case tracking-normal">Opcional. Solo se permiten fechas pasadas; déjala vacía para usar este momento.</span>
            </label>
          )}
          <div className="mb-4 flex items-end justify-between gap-3">
            <span className="text-sm font-bold text-[#636366]">Total a cobrar</span>
            <span className="text-3xl font-black tracking-[-0.04em]">{money.format(total)}</span>
          </div>
          <button type="button" disabled={!canCheckout || checkingOut} onClick={onCheckout} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#356859] text-sm font-black text-white shadow-[0_10px_25px_rgb(28_28_30/25%)] transition hover:bg-[#274e43] disabled:cursor-not-allowed disabled:bg-[#aeaeb2] disabled:shadow-none">
            {checkingOut ? "Procesando venta..." : "Cobrar ahora"}
            {!checkingOut && <span aria-hidden="true">→</span>}
          </button>
          <button type="button" onClick={onClose} className="mt-2 flex h-11 w-full items-center justify-center rounded-xl text-xs font-black text-[#636366] transition hover:bg-white hover:text-[#1c1c1e]">Cerrar y seguir vendiendo</button>
        </footer>
      </section>
      {confirmClear && (
        <ConfirmActionModal
          title="¿Vaciar el carrito?"
          description="Se quitarán todos los artículos de la venta actual."
          backLabel="Volver al carrito"
          confirmLabel="Vaciar carrito"
          returnFocusRef={closeRef}
          onClose={() => setConfirmClear(false)}
          onConfirm={() => {
            setConfirmClear(false);
            onClear();
          }}
        />
      )}
    </div>,
    document.body,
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
      <label className="text-[10px] font-black uppercase tracking-wide text-[#636366]">
        Kilogramos
        <input name={`kg-${item.lineId}`} inputMode="decimal" type="number" min="0.01" step="0.01" value={kilograms} onChange={(event) => changeKilograms(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d8d8dd] px-3 text-sm font-bold outline-none focus:border-[#303034]" />
      </label>
      <label className="text-[10px] font-black uppercase tracking-wide text-[#636366]">
        Importe
        <input name={`amount-${item.lineId}`} inputMode="decimal" type="number" min="0" step="0.01" value={amount} onChange={(event) => changeAmount(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#d8d8dd] px-3 text-sm font-bold outline-none focus:border-[#303034]" />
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
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#1c1c1e]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="custom-sale-title" className="max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-[#ffffff] shadow-2xl sm:max-w-2xl sm:rounded-[28px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#d8d8dd] bg-[#ffffff]/95 px-5 py-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-[#303034]/10 text-[#242426]"><FilePlus2 size={20} /></span>
            <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#242426]">Partida sin inventario</p><h2 id="custom-sale-title" className="text-lg font-black">{initialItem.lineId ? "Editar venta libre" : "Agregar venta libre"}</h2></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar venta libre" className="grid size-10 place-items-center rounded-xl hover:bg-[#f2f2f7]"><X size={20} /></button>
        </div>

        <form onSubmit={submit} className="p-5 sm:p-6">
          <div className="mb-5 rounded-2xl border border-[#d8d8dd] bg-[#f2f2f7] px-4 py-3 text-xs font-semibold leading-relaxed text-[#48484a]">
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

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#f2f2f7] p-4">
            <div><p className="text-[10px] font-black uppercase tracking-wide text-[#636366]">Subtotal</p><p className="mt-1 text-xl font-black">{money.format(subtotal)}</p></div>
            <div><p className="text-[10px] font-black uppercase tracking-wide text-[#636366]">Ganancia estimada</p><p className={`mt-1 text-xl font-black ${profit < 0 ? "text-red-700" : "text-[#356859]"}`}>{money.format(profit)}</p></div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="h-11 rounded-xl px-5 text-sm font-black text-[#636366] hover:bg-[#f2f2f7]">Cancelar</button>
            <button type="submit" className="h-11 rounded-xl bg-[#242426] px-6 text-sm font-black text-white shadow-[0_8px_20px_rgb(28_28_30/20%)] hover:bg-[#48484a]">{initialItem.lineId ? "Guardar cambios" : "Agregar al carrito"}</button>
          </div>
          <style jsx>{`.custom-field { width: 100%; min-height: 3rem; border: 1px solid #d8d8dd; border-radius: .875rem; background: white; padding-left: .875rem; padding-right: .875rem; color: #1c1c1e; outline: none; } .custom-field:focus { border-color: #303034; box-shadow: 0 0 0 4px rgb(28 28 30 / 10%); }`}</style>
        </form>
      </section>
    </div>,
    document.body,
  );
}

function CustomField({ label, children, className = "" }) {
  return <label className={`block text-xs font-black uppercase tracking-wide text-[#636366] ${className}`}><span className="mb-2 block">{label}</span>{children}</label>;
}
