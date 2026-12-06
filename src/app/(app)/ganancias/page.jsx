"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, MessageSquareWarning, ReceiptText, RotateCcw, Store, TrendingUp, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import ConfirmActionModal from "@/components/ConfirmActionModal";
import SuccessModal from "@/components/SuccessModal";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" });
const monthFormatter = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" });
const salesPerPage = 15;
const filterControl = "mt-1 h-11 w-full rounded-xl border border-[#ded9cc] bg-white px-3 text-sm font-semibold text-[#17221d] focus:border-[#e76532] focus:outline-none focus:ring-4 focus:ring-[#e76532]/10";
const pageButton = "flex min-h-11 items-center gap-1 rounded-xl border border-[#ded9cc] px-2 text-xs font-bold hover:bg-white disabled:opacity-40 sm:px-3";

function normalizeSearch(value) {
  return value.toLocaleLowerCase("es-MX").normalize("NFD").replace(/\p{M}/gu, "").trim();
}

function itemName(item) {
  return item.product?.name || item.customName || "Producto";
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function dayKey(date = new Date()) {
  return `${monthKey(date)}-${String(date.getDate()).padStart(2, "0")}`;
}

function dayRange(day) {
  const [year, month, date] = day.split("-").map(Number);
  return {
    from: new Date(year, month - 1, date, 0, 0, 0, 0).toISOString(),
    to: new Date(year, month - 1, date, 23, 59, 59, 999).toISOString(),
  };
}

function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthKey(new Date(year, monthNumber - 1 + delta, 1));
}

function monthRange(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(year, monthNumber - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, monthNumber, 0, 23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

function monthLabel(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const label = monthFormatter.format(new Date(year, monthNumber - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function buildSalesUrl(month, storeId, role) {
  const { from, to } = monthRange(month);
  const params = new URLSearchParams({ from, to });
  if (storeId) params.set("storeId", storeId);
  else if (role === "admin") params.set("allStores", "1");
  return `/api/sales?${params.toString()}`;
}

function normalizeSales(data) {
  if (Array.isArray(data)) return { sales: data, stores: [], totals: null };
  return { sales: data.sales || [], stores: data.stores || [], totals: data.totals || null };
}

export default function GananciasPage() {
  const user = useAuth();
  const searchParams = useSearchParams();
  const selectedStoreId = searchParams.get("storeId");
  const currentMonth = monthKey();
  const [month, setMonth] = useState(currentMonth);
  const [loadedKey, setLoadedKey] = useState(null);
  const [sales, setSales] = useState([]);
  const [stores, setStores] = useState([]);
  const [totals, setTotals] = useState(null);
  const [workingId, setWorkingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saleToCancel, setSaleToCancel] = useState(null);
  const [cancellationError, setCancellationError] = useState(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetError, setResetError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [historyDay, setHistoryDay] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [storeFilter, setStoreFilter] = useState("");
  const [today, setToday] = useState("");
  const [day, setDay] = useState("");
  const [dailyResult, setDailyResult] = useState(null);
  const [dailyRevision, setDailyRevision] = useState(0);
  const todayRef = useRef("");
  const dataKey = `${selectedStoreId || "all"}:${month}:${user.role}`;
  const isLoading = loadedKey !== dataKey;
  const dailyKey = `${selectedStoreId || "all"}:${day}:${user.role}:${dailyRevision}`;

  useEffect(() => {
    const updateToday = () => {
      const nextToday = dayKey();
      if (todayRef.current !== nextToday) {
        const previousToday = todayRef.current;
        todayRef.current = nextToday;
        setToday(nextToday);
        setDay((current) => !current || current === previousToday ? nextToday : current);
        setHistoryDay((current) => !previousToday || current === previousToday ? nextToday : current);
      }
    };
    const refreshDay = () => {
      updateToday();
      setDailyRevision((current) => current + 1);
    };
    updateToday();
    const interval = window.setInterval(refreshDay, 60000);
    window.addEventListener("focus", refreshDay);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshDay);
    };
  }, []);

  useEffect(() => {
    if (!day) return;
    let ignore = false;
    const params = new URLSearchParams(dayRange(day));
    if (selectedStoreId) params.set("storeId", selectedStoreId);
    else if (user.role === "admin") params.set("allStores", "1");
    fetch(`/api/sales?${params.toString()}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudo cargar el total diario.");
        return normalizeSales(data);
      })
      .then((data) => {
        if (!ignore) setDailyResult({ key: dailyKey, data });
      })
      .catch((error) => {
        if (!ignore) setDailyResult({ key: dailyKey, error: error.message });
      });
    return () => { ignore = true; };
  }, [day, selectedStoreId, user.role, dailyKey]);

  const requestSales = useCallback(async (targetMonth) => {
    const response = await fetch(buildSalesUrl(targetMonth, selectedStoreId, user.role));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No se pudieron cargar las ventas.");
    return normalizeSales(data);
  }, [selectedStoreId, user.role]);

  useEffect(() => {
    let ignore = false;
    requestSales(month)
      .then((data) => {
        if (ignore) return;
        setSales(data.sales);
        setStores(data.stores);
        setTotals(data.totals);
        setLoadedKey(dataKey);
      })
      .catch((error) => {
        if (ignore) return;
        setSales([]);
        setStores([]);
        setTotals(null);
        setLoadedKey(dataKey);
        setNotice({ type: "error", text: error.message });
      });
    return () => {
      ignore = true;
    };
  }, [month, requestSales, dataKey]);

  const changeMonth = (value) => {
    if (!value || value > currentMonth) return;
    setNotice(null);
    setMonth(value);
    setHistoryDay("");
  };

  const refresh = async () => {
    const data = await requestSales(month);
    setSales(data.sales);
    setStores(data.stores);
    setTotals(data.totals);
    setLoadedKey(dataKey);
  };

  const cancelSale = async (sale, cancellationReason) => {
    setWorkingId(sale.id);
    setNotice(null);
    setCancellationError(null);
    try {
      const response = await fetch("/api/sales", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sale.id, storeId: selectedStoreId || sale.storeId, cancellationReason }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cancelar la venta.");
      setSaleToCancel(null);
      setDailyRevision((current) => current + 1);
      try {
        await refresh();
      } catch {
        setNotice({ type: "error", text: "La venta se canceló, pero no se pudo actualizar el historial." });
        return;
      }
      setSuccess({ title: "Venta cancelada", description: "La venta se canceló y se repusieron las existencias correspondientes." });
    } catch (error) {
      setCancellationError(error.message);
    } finally {
      setWorkingId(null);
    }
  };

  const resetSales = async () => {
    setWorkingId("reset");
    setNotice(null);
    setResetError(null);
    try {
      const response = await fetch("/api/admin/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId: selectedStoreId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo reiniciar el historial.");
      setSales([]);
      setDailyRevision((current) => current + 1);
      try {
        await refresh();
      } catch {
        setNotice({ type: "error", text: "El historial se reinició, pero no se pudo volver a cargar." });
        return;
      } finally {
        setResetOpen(false);
      }
      setSuccess({ title: "Historial reiniciado", description: `Se eliminaron ${data.deleted} ventas del historial.` });
    } catch (error) {
      setResetError(error.message);
    } finally {
      setWorkingId(null);
    }
  };

  const isGlobalAdmin = user?.role === "admin" && !selectedStoreId;
  const isBranchAdmin = user?.role === "admin" && Boolean(selectedStoreId);
  const dailyData = dailyResult?.key === dailyKey ? dailyResult.data : null;
  const dailyError = dailyResult?.key === dailyKey ? dailyResult.error : null;
  const dailyTotal = dailyData?.totals?.total ?? dailyData?.sales.filter((sale) => sale.status === "completed").reduce((sum, sale) => sum + sale.total, 0);
  const visibleSales = isLoading ? [] : sales;
  const branchName = user?.role === "seller" ? user.store?.name : visibleSales[0]?.store?.name;
  const monthTitle = monthLabel(month);
  const completedSales = visibleSales.filter((sale) => sale.status === "completed");
  const branchTotals = {
    total: completedSales.reduce((sum, sale) => sum + sale.total, 0),
    totalCost: completedSales.reduce((sum, sale) => sum + sale.totalCost, 0),
    profit: completedSales.reduce((sum, sale) => sum + sale.profit, 0),
  };
  const visibleTotals = isGlobalAdmin ? (isLoading ? { total: 0, totalCost: 0, profit: 0 } : totals ?? { total: 0, totalCost: 0, profit: 0 }) : branchTotals;
  const canGoNext = month < currentMonth;
  const canCancelSales = user.role === "admin" || user.store?.sellerCanCancelSales !== false;
  const search = normalizeSearch(productSearch);
  const activeStoreFilter = isGlobalAdmin && stores.some((store) => store.id === storeFilter) ? storeFilter : "";
  const hasFilters = Boolean(statusFilter || productSearch || activeStoreFilter || historyDay);
  const filteredSales = visibleSales.filter((sale) =>
    (!statusFilter || sale.status === statusFilter) &&
    (!historyDay || dayKey(new Date(sale.createdAt)) === historyDay) &&
    (!activeStoreFilter || sale.storeId === activeStoreFilter) &&
    (!search || sale.items?.some((item) => normalizeSearch(item.product?.name || item.customName || "").includes(search)))
  );
  const historyKey = JSON.stringify([dataKey, statusFilter, search, activeStoreFilter, historyDay]);
  const filteredEmptyText = "No hay ventas que coincidan con los filtros.";

  const clearFilters = () => {
    setStatusFilter("");
    setProductSearch("");
    setStoreFilter("");
    setHistoryDay("");
  };

  const openCancellation = (sale) => {
    setCancellationError(null);
    setSaleToCancel(sale);
  };

  return (
    <div className="rise-in">
      <section className="mb-6">
        <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#e76532]">Resumen del negocio</p>
        <h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">Ventas y ganancias</h1>
        <p className="mt-2 text-sm text-[#66736b] sm:text-base">{isGlobalAdmin ? "Total general y detalle por sucursal." : branchName ? `Sucursal ${branchName}.` : "Consulta tus movimientos y controla cancelaciones desde un solo lugar."}</p>
      </section>

      <section aria-labelledby="daily-sales-title" className="mb-5 rounded-[28px] border border-[#e9c7b6] bg-[#fff8f2] p-4 shadow-[0_12px_40px_rgb(23_34_29/6%)] sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="daily-sales-title" className="text-xs font-black uppercase tracking-wide text-[#9d411f]">{day === today ? "Ventas de hoy" : "Ventas del día"}</h2>
            <p role="status" className="mt-1 text-2xl font-black text-[#17221d]">{dailyError ? "No disponible" : dailyTotal == null ? "Cargando..." : money.format(dailyTotal)}</p>
            <p className="mt-1 text-xs font-semibold text-[#66736b]">{isGlobalAdmin ? "Total de todas las sucursales." : "Total de esta sucursal."} No incluye ventas canceladas.</p>
          </div>
          <label className="text-xs font-bold text-[#66736b]">Consultar otra fecha
            <input type="date" value={day} max={today} onChange={(event) => { if (event.target.value && event.target.value <= today) setDay(event.target.value); }} className={`${filterControl} block sm:w-48`} />
          </label>
        </div>
        {dailyError && <p role="alert" className="mt-3 text-sm font-bold text-red-700">{dailyError} <button type="button" onClick={() => setDailyRevision((current) => current + 1)} className="min-h-11 underline">Reintentar</button></p>}
        {isGlobalAdmin && dailyData && <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-[#ead8cb] pt-3">{dailyData.stores.map((store) => <p key={store.id} className="text-xs font-semibold text-[#5f6b64]">{store.name}: <strong className="text-[#17221d]">{money.format(store.total)}</strong></p>)}</div>}
      </section>

      <section className="mb-5 rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] p-4 shadow-[0_12px_40px_rgb(23_34_29/6%)] sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-[#66736b]">Mes</p>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => changeMonth(shiftMonth(month, -1))} aria-label="Mes anterior" className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#ded9cc] bg-white text-[#66736b] hover:bg-[#f4f1e8]"><ChevronLeft size={19} /></button>
              <input type="month" value={month} max={currentMonth} onChange={(event) => changeMonth(event.target.value)} aria-label="Seleccionar mes" className="h-11 min-w-0 flex-1 rounded-xl border border-[#ded9cc] bg-white px-3 text-sm font-bold outline-none focus:border-[#e76532] focus:ring-4 focus:ring-[#e76532]/10 sm:w-56 sm:flex-none" />
              <button type="button" onClick={() => canGoNext && changeMonth(shiftMonth(month, 1))} disabled={!canGoNext} aria-label="Mes siguiente" className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#ded9cc] bg-white text-[#66736b] hover:bg-[#f4f1e8] disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={19} /></button>
            </div>
            <p className="mt-2 text-xs font-semibold text-[#66736b]">Mostrando ventas de {monthTitle}.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {month !== currentMonth && <button type="button" onClick={() => changeMonth(currentMonth)} className="h-11 rounded-xl border border-[#ded9cc] bg-white px-4 text-sm font-black text-[#66736b] hover:bg-[#f4f1e8]">Mes actual</button>}
            {isBranchAdmin && <Link href="/ganancias" className="flex h-11 items-center rounded-xl border border-[#ded9cc] bg-white px-4 text-sm font-black text-[#356859] hover:bg-[#f4f1e8]">Ver todas las sucursales</Link>}
          </div>
        </div>
      </section>

      {notice && <div className={`mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} role="status">{notice.type === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}{notice.text}</div>}
      {success && <SuccessModal title={success.title} description={success.description} onClose={() => setSuccess(null)} />}
      {!canCancelSales && <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900"><AlertCircle size={19} /><span>El administrador desactivó las cancelaciones de ventas para esta sucursal.</span></div>}

      <div className="mb-3 flex items-end justify-between gap-3">
        <div><p className="text-xs font-black uppercase tracking-wide text-[#66736b]">{isGlobalAdmin ? "Total general" : "Resumen del mes"}</p><h2 className="text-xl font-black">{monthTitle}</h2></div>
        {isGlobalAdmin && <p className="text-xs font-bold text-[#66736b]">Suma de sucursales</p>}
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Metric icon={CircleDollarSign} label="Ventas netas" value={money.format(visibleTotals.total)} tone="orange" />
        <Metric icon={ReceiptText} label="Costo acumulado" value={money.format(visibleTotals.totalCost)} />
        <Metric icon={TrendingUp} label="Ganancia" value={money.format(visibleTotals.profit)} tone="green" />
      </div>

      {isGlobalAdmin && !isLoading && (
        <section className="mb-6">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-black">Por sucursal</h2><p className="text-xs font-bold text-[#66736b]">{stores.length} {stores.length === 1 ? "sucursal" : "sucursales"}</p></div>
          {stores.length === 0 ? <div className="rounded-2xl border border-[#ded9cc] bg-[#fffdf8] p-6 text-center text-sm font-bold text-[#66736b]">No hay sucursales activas.</div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stores.map((store) => <StoreCard key={store.id} store={store} />)}</div>}
        </section>
      )}

      <section aria-labelledby="sales-filters-title" className="mb-4 rounded-2xl border border-[#ded9cc] bg-[#fffdf8] p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sales-filters-title" className="font-black">Filtrar ventas</h2>
          <button type="button" onClick={clearFilters} disabled={!hasFilters} className="min-h-11 rounded-xl px-2 text-xs font-bold text-[#356859] hover:bg-[#f4f1e8] disabled:opacity-40">Limpiar filtros</button>
        </div>
        <div className={`grid gap-3 sm:grid-cols-2 ${isGlobalAdmin ? "lg:grid-cols-3" : ""}`}>
          <label className="text-xs font-bold text-[#66736b]">
            Producto
            <input type="search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Buscar por nombre" className={filterControl} />
          </label>
          <label className="text-xs font-bold text-[#66736b]">
            Fecha
            <input type="date" value={historyDay} min={`${month}-01`} max={month === currentMonth ? today : dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))} onChange={(event) => setHistoryDay(event.target.value)} className={filterControl} />
          </label>
          <label className="text-xs font-bold text-[#66736b]">
            Estado
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={filterControl}>
              <option value="">Todas</option>
              <option value="completed">Completadas</option>
              <option value="cancelled">Canceladas</option>
            </select>
          </label>
          {isGlobalAdmin && (
            <label className="text-xs font-bold text-[#66736b]">
              Sucursal
              <select value={activeStoreFilter} onChange={(event) => setStoreFilter(event.target.value)} disabled={isLoading || stores.length === 0} className={filterControl}>
                <option value="">Todas las sucursales</option>
                {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <p role="status" className="mt-3 text-xs font-semibold text-[#66736b]">
          {isLoading ? "Cargando ventas..." : `${filteredSales.length} de ${visibleSales.length} ventas del mes`}
        </p>
      </section>

      {isGlobalAdmin ? (
        isLoading ? (
          <SalesHistory title="Historial" sales={[]} loading />
        ) : stores.length === 0 ? (
          <SalesHistory title="Historial" sales={[]} emptyText="No hay sucursales activas para mostrar." />
        ) : (
          stores.filter((store) => !activeStoreFilter || store.id === activeStoreFilter).map((store) => {
            const storeSales = filteredSales.filter((sale) => sale.storeId === store.id);
            return (
              <SalesHistory
                key={`${historyKey}:${store.id}`}
                title={store.name}
                sales={storeSales}
                workingId={workingId}
                onCancel={openCancellation}
                canCancelSales={canCancelSales}
                emptyText={hasFilters ? filteredEmptyText : `Sin movimientos en ${monthTitle}.`}
                icon={Store}
                action={<Link href={`/ganancias?storeId=${encodeURIComponent(store.id)}`} className="text-xs font-black text-[#356859] hover:underline">Ver sucursal</Link>}
              />
            );
          })
        )
      ) : (
        <SalesHistory
          key={historyKey}
          title={branchName || "Historial"}
          sales={filteredSales}
          loading={isLoading}
          workingId={workingId}
          onCancel={openCancellation}
          canCancelSales={canCancelSales}
          emptyText={hasFilters ? filteredEmptyText : `Aún no hay ventas en ${monthTitle}.`}
        />
      )}

      {isBranchAdmin && (
        <section className="mt-8 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-sm font-black text-red-900">Zona de riesgo</h2><p className="mt-1 text-xs text-red-700">Reiniciar elimina permanentemente el historial de esta sucursal; no modifica productos ni existencias.</p></div>
          <button type="button" disabled={Boolean(workingId)} onClick={() => { setResetError(null); setResetOpen(true); }} className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300 px-4 text-xs font-black text-red-800 hover:bg-red-100 disabled:opacity-50"><RotateCcw size={15} />Reiniciar historial</button>
        </section>
      )}
      {isBranchAdmin && resetOpen && (
        <ConfirmActionModal
          title="¿Reiniciar el historial?"
          description="Se eliminarán permanentemente todas las ventas de esta sucursal, de todos los meses. Los productos y las existencias se mantendrán."
          confirmationText="REINICIAR"
          confirmLabel="Reiniciar historial"
          pendingLabel="Reiniciando..."
          pending={workingId === "reset"}
          error={resetError}
          onClose={() => setResetOpen(false)}
          onConfirm={resetSales}
        />
      )}
      {saleToCancel && <CancellationModal sale={saleToCancel} saving={workingId === saleToCancel.id} error={cancellationError} onClose={() => { if (!workingId) setSaleToCancel(null); }} onConfirm={cancelSale} />}
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone }) {
  const style = tone === "orange" ? "bg-[#e76532]/10 text-[#bd4520]" : tone === "green" ? "bg-[#356859]/10 text-[#356859]" : "bg-[#17221d]/5 text-[#17221d]";
  return <div className="rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5"><span className={`mb-5 grid size-10 place-items-center rounded-2xl ${style}`}><Icon size={20} /></span><p className="text-2xl font-black tracking-[-0.035em] sm:text-3xl">{value}</p><p className="mt-1 text-xs font-bold text-[#66736b]">{label}</p></div>;
}

function StoreCard({ store }) {
  return <article className="rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Sucursal</p><h3 className="mt-1 text-lg font-black">{store.name}</h3></div><span className="grid size-10 place-items-center rounded-2xl bg-[#356859]/10 text-[#356859]"><Store size={19} /></span></div><div className="mt-5 grid grid-cols-2 gap-3"><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Ventas</p><p className="mt-1 font-black">{money.format(store.total)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Ganancia</p><p className={`mt-1 font-black ${store.profit < 0 ? "text-red-700" : "text-[#356859]"}`}>{money.format(store.profit)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Costo</p><p className="mt-1 font-black">{money.format(store.totalCost)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Completadas</p><p className="mt-1 font-black">{store.salesCount}</p></div></div><Link href={`/ganancias?storeId=${encodeURIComponent(store.id)}`} className="mt-5 flex h-10 items-center justify-center rounded-xl border border-[#ded9cc] text-xs font-black text-[#356859] hover:bg-[#f4f1e8]">Ver detalle</Link></article>;
}

function SalesHistory({ title, sales, loading, workingId, onCancel, canCancelSales, emptyText, icon: Icon = CalendarDays, action }) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(sales.length / salesPerPage));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * salesPerPage;

  return (
    <section aria-label={title} className="mb-4 overflow-hidden rounded-2xl border border-[#ded9cc] bg-[#fffdf8]">
      <header className="flex items-center justify-between gap-3 border-b border-[#ded9cc] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="shrink-0 text-[#66736b]" size={18} />
          <h2 className="break-words font-black">{title}</h2>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-3">
          {!loading && <span className="text-xs font-semibold text-[#66736b]">{sales.length} {sales.length === 1 ? "venta" : "ventas"}</span>}
          {action}
        </div>
      </header>
      {loading ? (
        <p className="px-4 py-6 text-center text-sm text-[#66736b]">Cargando ventas...</p>
      ) : sales.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-[#66736b]">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-[#e5e0d5]">
          {sales.slice(start, start + salesPerPage).map((sale) => (
            <SaleRow key={sale.id} sale={sale} working={workingId === sale.id} onCancel={onCancel} canCancelSales={canCancelSales} />
          ))}
        </ul>
      )}
      {pageCount > 1 && (
        <nav aria-label={`Páginas de ventas: ${title}`} className="flex items-center justify-between gap-2 border-t border-[#ded9cc] px-3 py-2 text-[#66736b] sm:px-4">
          <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1} className={pageButton}><ChevronLeft size={16} />Anterior</button>
          <p role="status" className="text-center text-xs font-bold">Página {currentPage} de {pageCount}</p>
          <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === pageCount} className={pageButton}>Siguiente<ChevronRight size={16} /></button>
        </nav>
      )}
    </section>
  );
}

function SaleRow({ sale, working, onCancel, canCancelSales }) {
  const cancelled = sale.status === "cancelled";
  const items = sale.items ?? [];
  const names = items.map(itemName).join(", ");

  return (
    <li className={cancelled ? "bg-[#f4f1e8]/60" : ""}>
      <details className="group">
        <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-2.5 hover:bg-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#e76532] sm:gap-4 sm:px-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <time dateTime={sale.createdAt} className="text-xs font-black sm:text-sm">{dateTime.format(new Date(sale.createdAt))}</time>
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${cancelled ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}>{cancelled ? "Cancelada" : "Completada"}</span>
            </span>
            {names && <span className="mt-0.5 block truncate text-xs text-[#66736b]">{names}</span>}
          </span>
          <span className="grid gap-0.5 text-right tabular-nums sm:grid-cols-[repeat(2,minmax(7rem,auto))] sm:gap-4">
            <span className="text-xs font-black sm:text-sm"><span className="sr-only sm:not-sr-only sm:block sm:text-[10px] sm:font-semibold sm:text-[#66736b]">Total </span>{money.format(sale.total)}</span>
            <span className={`text-[11px] font-bold sm:text-sm ${cancelled ? "text-[#66736b]" : "text-[#356859]"}`}><span className="font-semibold text-[#66736b] sm:block sm:text-[10px]">Ganancia </span>{cancelled ? "—" : money.format(sale.profit)}</span>
          </span>
          <ChevronDown aria-hidden="true" size={16} className="text-[#66736b] group-open:rotate-180" />
        </summary>
        <div className="mx-3 space-y-3 border-t border-[#e5e0d5] py-3 text-sm sm:mx-4">
          <div>
            <p className="font-bold">Productos</p>
            {items.length ? (
              <ul className="mt-1 space-y-1 text-[#5f6b64]">
                {items.map((item) => (
                  <li key={item.id} className="break-words">
                    {itemName(item)}
                    {item.customName && <span className="ml-2 rounded-md bg-[#e76532]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#bd4520]">Venta libre</span>}
                    {item.customName && item.description && <p className="text-xs">{item.description}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-[#66736b]">Sin productos registrados.</p>}
          </div>
          {cancelled && (
            <div className="break-words text-red-800">
              <p><span className="font-bold">Motivo:</span> {sale.cancellationReason || "No registrado"}</p>
              {sale.cancelledAt && <p className="mt-1 text-xs">Cancelada el {dateTime.format(new Date(sale.cancelledAt))}</p>}
            </div>
          )}
          {!cancelled && canCancelSales && (
            <button type="button" disabled={working} onClick={() => onCancel(sale)} className="min-h-11 rounded-xl border border-red-200 px-4 text-xs font-black text-red-800 hover:bg-red-50 disabled:opacity-50">{working ? "Cancelando..." : "Cancelar venta"}</button>
          )}
        </div>
      </details>
    </li>
  );
}

function CancellationModal({ sale, saving, error, onClose, onConfirm }) {
  const [reason, setReason] = useState("");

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

  const submit = (event) => {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason || saving) return;
    onConfirm(sale, trimmedReason);
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17221d]/55 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="cancellation-title" className="w-full rounded-t-[28px] bg-[#fffdf8] shadow-2xl sm:max-w-lg sm:rounded-[28px]">
        <div className="flex items-center justify-between border-b border-[#ded9cc] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-2xl bg-red-100 text-red-700"><MessageSquareWarning size={20} /></span><div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-red-700">Cancelación</p><h2 id="cancellation-title" className="text-lg font-black">Indica qué ocurrió</h2></div></div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar cancelación" className="grid size-10 place-items-center rounded-xl hover:bg-[#f4f1e8] disabled:opacity-50"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 sm:p-6">
          <div className="rounded-2xl bg-[#f4f1e8] px-4 py-3"><p className="text-xs font-bold text-[#66736b]">Venta por cancelar</p><p className="mt-1 text-xl font-black">{money.format(sale.total)}</p><p className="mt-1 text-xs font-semibold text-[#66736b]">{dateTime.format(new Date(sale.createdAt))}</p></div>
          <label className="mt-5 block text-xs font-black uppercase tracking-wide text-[#66736b]">Motivo de la cancelación<textarea autoFocus required maxLength={300} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ej. El cliente devolvió el producto porque recibió una presentación incorrecta." className="mt-2 w-full resize-none rounded-2xl border border-[#ded9cc] bg-white p-3.5 text-sm font-semibold normal-case tracking-normal text-[#17221d] outline-none focus:border-red-400 focus:ring-4 focus:ring-red-100" /></label>
          <div className="mt-1 flex justify-end text-[10px] font-semibold text-[#66736b]">{reason.length}/300</div>
          <p className="mt-3 text-xs text-[#66736b]">Las existencias de los productos regresarán al inventario.</p>
          {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} disabled={saving} className="h-11 rounded-xl px-5 text-sm font-black text-[#66736b] hover:bg-[#f4f1e8] disabled:opacity-50">Regresar</button><button type="submit" disabled={saving || !reason.trim()} className="h-11 rounded-xl bg-red-700 px-6 text-sm font-black text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Cancelando..." : "Confirmar cancelación"}</button></div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
