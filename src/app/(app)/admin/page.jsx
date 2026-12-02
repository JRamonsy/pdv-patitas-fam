"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, AlertCircle, BarChart3, CheckCircle2, Eye, EyeOff, KeyRound, Package, RefreshCcw, ShieldCheck, ShoppingBasket, Store, UserCog, X } from "lucide-react";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" });

const activityLabels = {
  LOGIN_SUCCESS: "Inicio de sesión",
  LOGIN_FAILED: "Intento de acceso fallido",
  LOGOUT: "Cierre de sesión",
  SALE_CREATED: "Venta registrada",
  SALE_CANCELLED: "Venta cancelada",
  PRODUCT_CREATED: "Producto creado",
  PRODUCT_UPDATED: "Producto actualizado",
  PRODUCT_DEACTIVATED: "Producto desactivado",
  PRODUCT_REACTIVATED: "Producto reactivado",
  USER_CREDENTIALS_UPDATED: "Credenciales modificadas",
  STORE_SALES_RESET: "Historial de sucursal reiniciado",
  ALL_SALES_RESET: "Todo el historial reiniciado",
  STORE_CANCELLATION_PERMISSION_UPDATED: "Permiso de cancelación actualizado",
};

function activityDetail(item) {
  if (item.action === "SALE_CANCELLED" && item.details?.reason) return `Motivo: ${item.details.reason}`;
  if (item.action === "STORE_CANCELLATION_PERMISSION_UPDATED") return item.details?.sellerCanCancelSales ? "Cancelaciones habilitadas para vendedores." : "Cancelaciones deshabilitadas para vendedores.";
  return null;
}

export default function AdminPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadDashboard = async () => {
    const response = await fetch("/api/admin/dashboard");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "No se pudo cargar el panel.");
    setData(result);
  };

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/dashboard")
      .then((response) => response.json().then((result) => ({ response, result })))
      .then(({ response, result }) => {
        if (!response.ok) throw new Error(result.error);
        if (!ignore) setData(result);
      })
      .catch((error) => {
        if (!ignore) setNotice({ type: "error", text: error.message || "No se pudo cargar el panel." });
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const updated = async (message) => {
    await loadDashboard();
    setNotice({ type: "success", text: message });
  };

  if (loading) return <div className="grid min-h-[60vh] place-items-center"><p className="font-black text-[#66736b]">Cargando administración...</p></div>;

  return (
    <div className="rise-in space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#bd4520]">Control general</p><h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">Administración</h1><p className="mt-2 text-sm text-[#66736b] sm:text-base">Dos sucursales independientes, una vista completa del negocio.</p></div><span className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-black text-emerald-800"><ShieldCheck size={18} />Acceso administrativo</span></section>

      {notice && <div role={notice.type === "success" ? "status" : "alert"} aria-live={notice.type === "success" ? "polite" : "assertive"} className={`rise-in fixed inset-x-5 bottom-5 z-50 flex items-start gap-3 rounded-2xl border bg-[#fffdf8] p-4 shadow-[0_18px_50px_rgb(23_34_29/22%)] sm:left-auto sm:w-[22rem] ${notice.type === "success" ? "border-emerald-200" : "border-red-200"}`}><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${notice.type === "success" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{notice.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}</span><div className="min-w-0 flex-1"><p className={`text-[10px] font-black uppercase tracking-wide ${notice.type === "success" ? "text-emerald-700" : "text-red-700"}`}>{notice.type === "success" ? "Cambios guardados" : "No se pudo guardar"}</p><p className="mt-1 text-sm font-bold text-[#17221d]">{notice.text}</p></div><button type="button" onClick={() => setNotice(null)} aria-label="Cerrar mensaje" className="grid size-8 shrink-0 place-items-center rounded-lg text-[#66736b] hover:bg-[#f4f1e8]"><X size={16} /></button></div>}

      {data && <>
        <section className="grid gap-3 sm:grid-cols-3"><Metric icon={ShoppingBasket} label="Ventas generales" value={money.format(data.totals.total)} tone="orange" /><Metric icon={Package} label="Costo general" value={money.format(data.totals.totalCost)} /><Metric icon={BarChart3} label="Ganancia general" value={money.format(data.totals.profit)} tone="green" /></section>

        <section><SectionTitle icon={Store} title="Sucursales" subtitle="Entra al contexto de una sucursal y controla si sus vendedores pueden cancelar ventas." /><div className="mt-4 grid gap-4 lg:grid-cols-2">{data.stores.map((store) => <StoreCard key={store.id} store={store} onUpdated={updated} onError={(text) => setNotice({ type: "error", text })} />)}</div></section>

        <section><SectionTitle icon={UserCog} title="Usuarios y credenciales" subtitle="Los cambios de contraseña cierran todas las sesiones activas del usuario." /><div className="mt-4 grid gap-4 lg:grid-cols-3">{data.users.map((user) => <UserCard key={user.id} user={user} onUpdated={updated} onError={(text) => setNotice({ type: "error", text })} />)}</div></section>

        <section><SectionTitle icon={Activity} title="Actividad reciente" subtitle="Operaciones de acceso, inventario, ventas y administración." /><div className="mt-4 overflow-hidden rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] shadow-[0_10px_35px_rgb(23_34_29/5%)]">{data.activities.length === 0 ? <p className="p-8 text-center text-sm font-bold text-[#66736b]">Aún no hay actividad registrada.</p> : <div className="divide-y divide-[#e5e0d5]">{data.activities.map((item) => <div key={item.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_220px] sm:items-center sm:px-6"><div><p className="text-sm font-black">{activityLabels[item.action] || item.action}</p><p className="mt-1 text-xs font-semibold text-[#5f6b64]">{item.user?.displayName || "Sistema"}{item.store?.name ? ` · ${item.store.name}` : ""}</p>{activityDetail(item) && <p className="mt-1 text-xs text-[#66736b]">{activityDetail(item)}</p>}</div><time className="text-xs font-semibold text-[#66736b] sm:text-right">{dateTime.format(new Date(item.createdAt))}</time></div>)}</div>}</div></section>
      </>}
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone }) { const style = tone === "orange" ? "bg-[#bd4520]/10 text-[#bd4520]" : tone === "green" ? "bg-[#356859]/10 text-[#356859]" : "bg-[#17221d]/5 text-[#17221d]"; return <div className="rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5"><span className={`mb-5 grid size-10 place-items-center rounded-2xl ${style}`}><Icon size={20} /></span><p className="text-2xl font-black tracking-[-0.035em] sm:text-3xl">{value}</p><p className="mt-1 text-xs font-bold text-[#66736b]">{label}</p></div>; }

function SectionTitle({ icon: Icon, title, subtitle }) { return <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#17221d] text-white"><Icon size={19} /></span><div><h2 className="text-xl font-black">{title}</h2><p className="mt-1 text-sm text-[#66736b]">{subtitle}</p></div></div>; }

function StoreCard({ store, onUpdated, onError }) {
  const query = `?storeId=${encodeURIComponent(store.id)}`;
  const [savingPermission, setSavingPermission] = useState(false);

  const updateCancellationPermission = async () => {
    setSavingPermission(true);
    try {
      const response = await fetch("/api/admin/stores", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: store.id, sellerCanCancelSales: !store.sellerCanCancelSales }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar el permiso.");
      await onUpdated(`${result.store.sellerCanCancelSales ? "Cancelaciones habilitadas" : "Cancelaciones deshabilitadas"} para ${store.name}.`);
    } catch (error) {
      onError(error.message);
    } finally {
      setSavingPermission(false);
    }
  };

  return <article className="rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] p-5 shadow-[0_12px_35px_rgb(23_34_29/6%)] sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#bd4520]">Sucursal</p><h3 className="mt-1 text-xl font-black">{store.name}</h3></div><span className="rounded-xl bg-[#356859]/10 px-3 py-2 text-xs font-black text-[#356859]">{store.products} productos</span></div><div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-[#f4f1e8] p-4"><SmallStat label="Ventas" value={store.completedSales} /><SmallStat label="Ingresos" value={money.format(store.total)} /><SmallStat label="Ganancia" value={money.format(store.profit)} /></div><div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-[#ded9cc] bg-white p-4"><div><p className="text-xs font-black">Cancelaciones de vendedores</p><p className="mt-1 text-[10px] font-semibold text-[#66736b]">{store.sellerCanCancelSales ? "Los vendedores pueden cancelar ventas." : "Solo el administrador puede cancelar."}</p></div><button type="button" role="switch" aria-checked={store.sellerCanCancelSales} aria-label={`${store.sellerCanCancelSales ? "Desactivar" : "Activar"} cancelaciones para ${store.name}`} disabled={savingPermission} onClick={updateCancellationPermission} className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${store.sellerCanCancelSales ? "bg-[#356859]" : "bg-[#b9bdb9]"}`}><span className={`absolute top-1 size-5 rounded-full bg-white shadow transition ${store.sellerCanCancelSales ? "left-6" : "left-1"}`} /></button></div><div className="mt-5 grid grid-cols-3 gap-2"><Link href={`/${query}`} className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[#17221d] px-2 text-xs font-black text-white"><ShoppingBasket size={14} /> Vender</Link><Link href={`/productos${query}`} className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-[#ded9cc] px-2 text-xs font-black hover:bg-[#f4f1e8]"><Package size={14} /> Productos</Link><Link href={`/ganancias${query}`} className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-[#ded9cc] px-2 text-xs font-black hover:bg-[#f4f1e8]"><BarChart3 size={14} /> Ventas</Link></div></article>;
}

function SmallStat({ label, value }) { return <div className="min-w-0"><p className="truncate text-[9px] font-black uppercase tracking-wide text-[#5f6b64]">{label}</p><p className="mt-1 truncate text-sm font-black">{value}</p></div>; }

function UserCard({ user, onUpdated, onError }) {
  const router = useRouter();
  const [form, setForm] = useState({ username: user.username, displayName: user.displayName, password: "", confirmPassword: "", active: user.active });
  const [passwordError, setPasswordError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (form.password && form.password !== form.confirmPassword) {
      setPasswordError("Las contraseñas no coinciden.");
      return;
    }
    if (form.password && (form.password.length < 12 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password) || !/[^A-Za-z0-9]/.test(form.password))) {
      setPasswordError("La contraseña debe tener al menos 12 caracteres, una letra, un número y un símbolo.");
      return;
    }
    setPasswordError("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: user.id, ...form, password: form.password || undefined }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar el usuario.");
      if (result.sessionRevoked) { router.replace("/login"); router.refresh(); return; }
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      setShowPassword(false);
      setShowConfirmPassword(false);
      setPasswordError("");
      await onUpdated(`Credenciales de ${result.user.displayName} actualizadas.`);
    } catch (error) {
      onError(error.message);
    } finally {
      setSaving(false);
    }
  };

  return <form onSubmit={submit} className="rounded-[24px] border border-[#ded9cc] bg-[#fffdf8] p-5"><div className="mb-4 flex items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">{user.role === "admin" ? "Administrador" : user.store?.name || "Vendedor"}</p><p className="mt-1 text-xs font-semibold text-[#5f6b64]">{user._count.sessions} sesiones activas</p></div><span className={`size-2.5 rounded-full ${form.active ? "bg-emerald-500" : "bg-red-500"}`} /></div><div className="space-y-3"><AdminField label="Nombre visible"><input required value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} className="admin-input" /></AdminField><AdminField label="Usuario"><input required value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="admin-input" /></AdminField><AdminField label="Nueva contraseña"><div className="relative"><KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#66736b]" size={15} /><input type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={12} value={form.password} onChange={(event) => { setForm((current) => ({ ...current, password: event.target.value })); setPasswordError(""); }} placeholder="Dejar vacía para conservar" className="admin-input has-icon has-toggle" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-[#66736b] hover:bg-[#f4f1e8]">{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div><p className="mt-1 text-[10px] font-semibold text-[#8a918c]">Mínimo 12 caracteres, con letra, número y símbolo.</p></AdminField><AdminField label="Confirmar contraseña"><div className="relative"><KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#66736b]" size={15} /><input type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" minLength={12} value={form.confirmPassword} onChange={(event) => { setForm((current) => ({ ...current, confirmPassword: event.target.value })); setPasswordError(""); }} placeholder="Repite la nueva contraseña" className="admin-input has-icon has-toggle" /><button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-[#66736b] hover:bg-[#f4f1e8]">{showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div>{passwordError && <p className="mt-1 text-[10px] font-bold text-red-600">{passwordError}</p>}</AdminField>{user.role !== "admin" && <label className="flex items-center justify-between rounded-xl bg-[#f4f1e8] px-3 py-2 text-xs font-black"><span>Cuenta activa</span><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="size-4 accent-[#356859]" /></label>}</div><button disabled={saving} className="mt-4 h-10 w-full rounded-xl bg-[#17221d] text-xs font-black text-white hover:bg-[#27473c] disabled:opacity-50">{saving ? "Guardando..." : "Guardar credenciales"}</button><style jsx>{`.admin-input { height: 2.6rem; width: 100%; border: 1px solid #ded9cc; border-radius: .75rem; background: white; padding-left: .75rem; padding-right: .75rem; font-size: .8rem; font-weight: 600; outline: none; } .admin-input:focus { border-color: #bd4520; box-shadow: 0 0 0 3px rgb(189 69 32 / 10%); } .admin-input.has-icon { padding-left: 2.5rem; } .admin-input.has-toggle { padding-right: 2.5rem; }`}</style></form>;
}

function AdminField({ label, children }) { return <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">{label}</span>{children}</label>; }
