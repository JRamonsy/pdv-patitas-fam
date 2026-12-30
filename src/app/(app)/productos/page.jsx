"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { DragDropProvider, useDraggable, useDroppable } from "@dnd-kit/react";
import { AlertCircle, Archive, CheckCircle2, GripVertical, LoaderCircle, Package, Pencil, Plus, RotateCcw, Wallet, X } from "lucide-react";
import SuccessModal from "@/components/SuccessModal";
import StoreSelector from "@/components/StoreSelector";
import { useAuth } from "@/components/AuthProvider";
import { productTypeStyles } from "@/lib/product-types";

const emptyForm = { id: null, name: "", cost: "", price: "", pricePerKg: "", stock: "", sellType: "", imageUrl: "" };
const typeLabels = { accessory: "Accesorio", bulk: "Bulto", kg: "Por kilogramo", health: "Salud", habitat: "Hábitat", treats: "Premios" };
const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export default function ProductosPage() {
  const searchParams = useSearchParams();
  const user = useAuth();
  const [selectedStoreId, setSelectedStoreId] = useState(searchParams.get("storeId") || "");
  const storeQuery = selectedStoreId ? `?storeId=${encodeURIComponent(selectedStoreId)}` : "";
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingProductId, setPendingProductId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [success, setSuccess] = useState(null);

  const fetchProducts = async () => {
    const response = await fetch(`/api/products${storeQuery}`);
    if (!response.ok) throw new Error("No se pudo cargar el inventario.");
    const data = await response.json();
    setProducts(data);
  };

  useEffect(() => {
    let ignore = false;
    if (user.role === "admin" && !selectedStoreId) return;
    fetch(`/api/products${storeQuery}`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        if (!ignore) setProducts(data);
      })
      .catch(() => {
        if (!ignore) setNotice({ type: "error", text: "No se pudo cargar el inventario." });
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [storeQuery, selectedStoreId, user.role]);

  const closeForm = useCallback(() => {
    setForm(emptyForm);
    setShowForm(false);
  }, []);

  const openCreate = () => {
    setNotice(null);
    setForm({ ...emptyForm, storeId: selectedStoreId });
    setShowForm(true);
  };

  const editProduct = (product) => {
    setNotice(null);
    setForm({
      id: product.id,
      name: product.name,
      cost: product.cost ?? "",
      price: product.price || "",
      pricePerKg: product.pricePerKg || "",
      stock: product.stock ?? "",
      sellType: product.sellType,
      imageUrl: product.imageUrl || "",
    });
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch(`/api/products${form.id ? storeQuery : ""}`, {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo guardar el producto.");
      closeForm();
      setSuccess({ title: form.id ? "Producto actualizado" : "Producto guardado", description: `${form.name} se ${form.id ? "actualizó" : "agregó al inventario"} correctamente.` });
      try {
        if (!form.id && form.storeId !== selectedStoreId) {
          setProducts([]);
          setLoading(true);
          setSelectedStoreId(form.storeId);
        } else {
          await fetchProducts();
        }
      } catch {
        setNotice({ type: "error", text: "El producto se guardó, pero no se pudo actualizar el inventario. Recarga la página." });
      }
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (product, nextActive = !product.active) => {
    if (pendingProductId || product.active === nextActive) return;

    const previousActive = product.active;
    setPendingProductId(product.id);
    setNotice(null);
    setProducts((current) => current.map((item) => item.id === product.id ? { ...item, active: nextActive } : item));
    try {
      const response = await fetch(`${nextActive ? "/api/products/reactivate" : "/api/products"}${storeQuery}`, {
        method: nextActive ? "PUT" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: product.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo cambiar el estado.");
      setSuccess({ title: nextActive ? "Producto reactivado" : "Producto desactivado", description: nextActive ? `${product.name} está disponible nuevamente.` : `${product.name} ya no aparece en el punto de venta y se conserva en el historial.` });
    } catch (error) {
      setProducts((current) => current.map((item) => item.id === product.id ? { ...item, active: previousActive } : item));
      setNotice({ type: "error", text: error.message });
    } finally {
      setPendingProductId(null);
    }
  };

  const handleDragEnd = ({ canceled, operation }) => {
    if (canceled) return;
    const product = products.find((item) => item.id === operation.source?.id);
    const targetId = operation.target?.id;
    if (!product || (targetId !== "active-products" && targetId !== "inactive-products")) return;
    changeStatus(product, targetId === "active-products");
  };

  const activeProducts = products.filter((product) => product.active);
  const inactiveProducts = products.filter((product) => !product.active);
  const lowStock = activeProducts.filter((product) => product.stock <= (product.sellType === "kg" ? 2 : 3)).length;
  const activeInvestment = activeProducts.reduce((sum, product) => {
    const cost = Number(product.cost);
    return sum + (Number.isFinite(cost) ? cost : 0);
  }, 0);

  return (
    <div className="rise-in">
      <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#303034]">Inventario</p><h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">Productos</h1><p className="mt-2 text-sm text-[#636366] sm:text-base">Administra precios, existencias y disponibilidad.</p></div>
        {user.role === "admin" && <button type="button" onClick={openCreate} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#1c1c1e] px-5 text-sm font-black text-white shadow-lg transition hover:bg-[#356859]"><Plus size={18} /> Nuevo producto</button>}
      </section>

      {user.role === "admin" && <StoreSelector value={selectedStoreId} disabled={saving || Boolean(pendingProductId) || showForm} onChange={(value) => { setProducts([]); setLoading(true); setSelectedStoreId(value); }} />}
      {user.role === "admin" && !selectedStoreId && <p className="mb-5 text-sm font-bold text-[#636366]">Selecciona la sucursal para consultar sus productos.</p>}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Productos activos" value={activeProducts.length} tone="green" />
        <Stat label="Inversión activa" value={money.format(activeInvestment)} icon={Wallet} />
        <Stat label="Existencias bajas" value={lowStock} tone="orange" />
        <Stat label="Inactivos" value={inactiveProducts.length} />
      </div>

      {notice && <div className={`mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} role="status">{notice.type === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}{notice.text}</div>}

      {success && <SuccessModal title={success.title} description={success.description} onClose={() => setSuccess(null)} />}

      {showForm && (
        <ProductFormModal
          form={form}
          setForm={setForm}
          onSubmit={handleSubmit}
          onClose={closeForm}
          saving={saving}
          error={notice?.type === "error" ? notice.text : null}
        />
      )}

      {user.role === "admin" && <p className="mb-3 text-xs font-bold text-[#636366]">Usa el control <GripVertical className="mx-1 inline" size={14} aria-hidden="true" /> para arrastrar productos entre ambos inventarios.</p>}
      <DragDropProvider onDragEnd={handleDragEnd}>
        <InventoryArea id="active-products" title="Inventario activo" description="Estos productos aparecen en el punto de venta." products={activeProducts} loading={loading && (user.role !== "admin" || Boolean(selectedStoreId))} onEdit={editProduct} onStatus={changeStatus} pendingProductId={pendingProductId} readOnly={user.role !== "admin"} />
        <InventoryArea id="inactive-products" title="Productos inactivos" description="Se conservan en el historial, pero no pueden venderse." products={inactiveProducts} inactive onEdit={editProduct} onStatus={changeStatus} pendingProductId={pendingProductId} readOnly={user.role !== "admin"} />
      </DragDropProvider>
    </div>
  );
}

function Field({ label, children, className = "" }) { return <label className={`block text-xs font-black uppercase tracking-wide text-[#636366] ${className}`}><span className="mb-2 block">{label}</span>{children}</label>; }

function ProductFormModal({ form, setForm, onSubmit, onClose, saving, error }) {
  const fieldClass = "h-12 w-full rounded-[14px] border border-[#d8d8dd] bg-white px-3.5 text-[#1c1c1e] outline-none focus:border-[#303034] focus:ring-4 focus:ring-[#303034]/10";

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, saving]);

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const changeSellType = (value) => setForm((current) => ({ ...current, sellType: value, price: "", pricePerKg: "" }));

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#1c1c1e]/55 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="product-form-title" className="flex max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top)))] w-full flex-col overflow-hidden rounded-t-[28px] bg-[#ffffff] shadow-2xl sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-[28px]">
        <div className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-[#d8d8dd] bg-[#ffffff] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-[#303034]/10 text-[#242426]"><Package size={20} /></span>
            <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#242426]">Inventario</p><h2 id="product-form-title" className="text-lg font-black">{form.id ? "Editar producto" : "Agregar producto"}</h2></div>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar formulario" className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#d8d8dd] bg-white text-[#1c1c1e] hover:bg-[#f2f2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#303034] disabled:opacity-50"><X size={20} /></button>
        </div>

        <form onSubmit={onSubmit} className="min-h-0 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          {!form.id && <StoreSelector value={form.storeId} onChange={(value) => update("storeId", value)} disabled={saving} required />}
          <p className="mb-5 text-sm text-[#636366]">La imagen es opcional; los demás campos son necesarios para vender.</p>
          {error && <div className="mb-5 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800" role="alert"><AlertCircle size={19} />{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nombre" className="sm:col-span-2 lg:col-span-1"><input name="name" required maxLength={120} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Ej. Croquetas premium" className={fieldClass} /></Field>
            <Field label="Enlace de imagen (opcional)" className="sm:col-span-2"><input name="imageUrl" type="url" maxLength={2048} value={form.imageUrl} onChange={(event) => update("imageUrl", event.target.value)} placeholder="https://ejemplo.com/imagen.jpg" className={fieldClass} /></Field>
            <Field label="Tipo de producto"><select name="sellType" required value={form.sellType} onChange={(event) => changeSellType(event.target.value)} className={fieldClass}><option value="">Selecciona una opción</option><option value="accessory">Accesorio / pieza</option><option value="bulk">Bulto completo</option><option value="kg">Alimento por kilogramo</option><option value="health">Salud</option><option value="habitat">Hábitat</option><option value="treats">Premios</option></select></Field>
            <Field label={form.sellType === "kg" ? "Existencias (kg)" : "Existencias (piezas)"}><input name="stock" required type="number" min="0" step={form.sellType === "kg" ? "0.01" : "1"} value={form.stock} onChange={(event) => update("stock", event.target.value)} placeholder="0" className={fieldClass} /></Field>
            <Field label={form.sellType === "kg" ? "Costo por kg" : "Costo unitario"}><input name="cost" required type="number" min="0" step="0.01" value={form.cost} onChange={(event) => update("cost", event.target.value)} placeholder="$ 0.00" className={fieldClass} /></Field>
            {form.sellType === "kg" ? <Field label="Precio por kg"><input name="pricePerKg" required type="number" min="0.01" step="0.01" value={form.pricePerKg} onChange={(event) => update("pricePerKg", event.target.value)} placeholder="$ 0.00" className={fieldClass} /></Field> : <Field label="Precio de venta"><input name="price" required type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => update("price", event.target.value)} placeholder="$ 0.00" className={fieldClass} /></Field>}
          </div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={saving} className="h-11 rounded-xl px-5 text-sm font-black text-[#636366] hover:bg-[#f2f2f7] disabled:opacity-50">Cancelar</button>
            <button type="submit" disabled={saving} className="h-11 rounded-xl bg-[#303034] px-6 text-sm font-black text-white hover:bg-[#242426] disabled:opacity-60">{saving ? "Guardando..." : form.id ? "Guardar cambios" : "Agregar al inventario"}</button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}

function Stat({ label, value, tone, icon: Icon = Package, className = "" }) { const color = tone === "green" ? "bg-[#356859]/10 text-[#356859]" : tone === "orange" ? "bg-[#303034]/10 text-[#242426]" : "bg-[#1c1c1e]/5 text-[#1c1c1e]"; return <div className={`rounded-2xl border border-[#d8d8dd] bg-[#ffffff] p-4 sm:p-5 ${className}`}><span className={`mb-3 grid size-8 place-items-center rounded-xl ${color}`}><Icon size={16} /></span><p className="text-2xl font-black">{value}</p><p className="mt-0.5 text-xs font-bold text-[#636366]">{label}</p></div>; }

function InventoryArea({ id, title, description, products, loading = false, inactive = false, onEdit, onStatus, pendingProductId, readOnly }) {
  const { ref, isDropTarget } = useDroppable({ id, accept: "product" });
  return <section ref={ref} aria-label={title} className={`${inactive ? "mt-6 bg-[#ffffff]/70" : "bg-[#ffffff] shadow-[0_12px_40px_rgb(28_28_30/6%)]"} overflow-hidden rounded-[28px] border transition ${isDropTarget ? inactive ? "border-[#303034] bg-[#f2f2f7] ring-4 ring-[#303034]/10" : "border-[#356859] bg-[#f3faf6] ring-4 ring-[#356859]/10" : "border-[#d8d8dd]"}`}>
    <div className="flex items-center justify-between gap-4 border-b border-[#d8d8dd] px-5 py-4 sm:px-6"><div><h2 className={`font-black ${inactive ? "text-[#636366]" : ""}`}>{title}</h2><p className="mt-0.5 text-xs text-[#636366]">{description}</p></div><span className={`rounded-full px-3 py-1 text-xs font-black ${isDropTarget ? inactive ? "bg-[#303034] text-white" : "bg-[#356859] text-white" : "bg-[#f2f2f7] text-[#636366]"}`}>{isDropTarget ? "Soltar aquí" : products.length}</span></div>
    {loading ? <div className="p-8 text-center text-sm font-bold text-[#636366]">Cargando inventario...</div> : products.length === 0 ? <EmptyProducts inactive={inactive} isDropTarget={isDropTarget} /> : <ProductList products={products} onEdit={onEdit} onStatus={onStatus} inactive={inactive} pendingProductId={pendingProductId} readOnly={readOnly} />}
  </section>;
}

function EmptyProducts({ inactive, isDropTarget }) { return <div className={`grid min-h-40 place-items-center p-8 text-center transition ${isDropTarget ? "scale-[1.01]" : ""}`}><div><Package className={`mx-auto mb-3 ${isDropTarget ? inactive ? "text-[#303034]" : "text-[#356859]" : "text-[#aeaeb2]"}`} size={34} /><p className="font-black">{isDropTarget ? "Suelta el producto aquí" : inactive ? "No hay productos inactivos" : "No hay productos activos"}</p><p className="mt-1 text-sm text-[#636366]">{inactive ? "Arrastra aquí un producto para ocultarlo del punto de venta." : "Agrega o reactiva un producto para comenzar a vender."}</p></div></div>; }

function ProductList({ products, onEdit, onStatus, inactive = false, pendingProductId, readOnly }) {
  return <div className="divide-y divide-[#e5e5ea]">{products.map((product) => <DraggableProduct key={product.id} product={product} onEdit={onEdit} onStatus={onStatus} inactive={inactive} pending={pendingProductId === product.id} dragDisabled={readOnly || Boolean(pendingProductId)} readOnly={readOnly} />)}</div>;
}

function ProductThumbnail({ src }) {
  const [failed, setFailed] = useState(false);
  return <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e5e5ea] bg-[#f2f2f7] p-1 text-center text-[9px] font-semibold leading-tight text-[#636366]">
    {src && !failed ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-contain" />
    ) : "Sin imagen"}
  </span>;
}

function DraggableProduct({ product, onEdit, onStatus, inactive, pending, dragDisabled, readOnly }) {
  const { ref, handleRef, isDragging } = useDraggable({ id: product.id, type: "product", disabled: dragDisabled, data: { name: product.name, active: product.active } });
  const price = product.sellType === "kg" ? product.pricePerKg : product.price;
  const low = product.stock <= (product.sellType === "kg" ? 2 : 3);

  return <article ref={ref} className={`grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 p-3 transition sm:grid-cols-[auto_minmax(0,1fr)_120px_130px_auto] sm:items-center sm:gap-4 sm:px-6 sm:py-4 ${isDragging ? "relative z-10 scale-[1.01] rounded-2xl bg-white opacity-80 shadow-xl" : "hover:bg-white"} ${pending ? "opacity-60" : ""}`}>
    {readOnly ? <span aria-hidden="true" className="size-10" /> : <button ref={handleRef} type="button" disabled={dragDisabled} aria-label={`Arrastrar ${product.name} a ${inactive ? "inventario activo" : "productos inactivos"}`} className="flex size-10 touch-none cursor-grab items-center justify-center rounded-xl border border-[#d8d8dd] bg-white text-[#636366] hover:border-[#aeaeb2] hover:text-[#1c1c1e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#303034]/20 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"><GripVertical size={18} /></button>}
    <div className="flex min-w-0 items-center gap-3"><ProductThumbnail key={product.imageUrl || "no-image"} src={product.imageUrl} /><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-black">{product.name || "Producto sin nombre"}</h3><span className={`rounded-lg px-2 py-1 text-[10px] font-black uppercase tracking-wide ${productTypeStyles[product.sellType]?.badge || "bg-[#f2f2f7] text-[#636366]"}`}>{typeLabels[product.sellType] || "Sin tipo"}</span></div><p className="mt-1 text-xs font-semibold text-[#636366]">Costo: {Number.isFinite(product.cost) ? money.format(product.cost) : "Sin registrar"}</p></div></div>
    <div className="col-start-2 grid grid-cols-2 gap-2 sm:contents">
      <div><p className="text-[10px] font-black uppercase tracking-wide text-[#636366]">Precio</p><p className="mt-1 font-black">{Number.isFinite(price) ? money.format(price) : "Sin precio"}{product.sellType === "kg" && <small className="text-[10px] text-[#636366]">/kg</small>}</p></div>
      <div><p className="text-[10px] font-black uppercase tracking-wide text-[#636366]">Existencias</p><p className={`mt-1 font-black ${low && !inactive ? "text-[#242426]" : ""}`}>{product.stock} {product.sellType === "kg" ? "kg" : "pzas."}</p></div>
    </div>
    {!readOnly && <div className="col-start-2 flex gap-2 sm:col-auto sm:justify-end"><button type="button" onClick={() => onEdit(product)} disabled={pending} className="flex h-10 items-center gap-2 rounded-xl border border-[#d8d8dd] px-3 text-xs font-black hover:bg-[#f2f2f7] disabled:opacity-50"><Pencil size={15} /> Editar</button><button type="button" disabled={pending} onClick={() => onStatus(product, !product.active)} aria-label={inactive ? `Reactivar ${product.name}` : `Desactivar ${product.name}`} className={`grid size-10 place-items-center rounded-xl disabled:opacity-50 ${inactive ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-red-50 text-[#636366] hover:bg-red-100"}`}>{pending ? <LoaderCircle className="animate-spin" size={16} /> : inactive ? <RotateCcw size={16} /> : <Archive size={16} />}</button></div>}
  </article>;
}
