import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { authErrorResponse, requireUser, resolveStore } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseDateBoundary(value, endOfDay) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
  }
  return new Date(value);
}

function saleError(error) {
  const authResponse = authErrorResponse(error);
  if (authResponse) return authResponse;
  const status = error.code === "CONFLICT" ? 409 : error.code === "FORBIDDEN" ? 403 : 400;
  return NextResponse.json(
    { error: error.message || "No se pudo procesar la venta." },
    { status },
  );
}

const CUSTOM_SELL_TYPES = new Set(["unit", "kg", "service"]);

function parseSaleDate(value, user) {
  if (!value) return null;
  if (user.role !== "admin") {
    const error = new Error("Solo el administrador puede registrar ventas con una fecha distinta.");
    error.code = "FORBIDDEN";
    throw error;
  }
  const saleDate = new Date(value);
  if (Number.isNaN(saleDate.getTime())) {
    throw new Error("La fecha de la venta no es válida.");
  }
  if (saleDate.getTime() > Date.now()) {
    throw new Error("No puedes registrar una venta en una fecha futura.");
  }
  return saleDate;
}

function parseCustomItem(item, quantity) {
  const customName = item.customName?.trim();
  const description = item.description?.trim();
  const sellType = item.sellType;
  const price = Number(item.price);
  const cost = Number(item.cost);

  if (!customName || customName.length > 120) {
    throw new Error("La venta libre necesita un nombre de hasta 120 caracteres.");
  }
  if (!description || description.length > 400) {
    throw new Error("La venta libre necesita una descripción de hasta 400 caracteres.");
  }
  if (!CUSTOM_SELL_TYPES.has(sellType)) {
    throw new Error("Selecciona una unidad válida para la venta libre.");
  }
  if (sellType === "unit" && !Number.isInteger(quantity)) {
    throw new Error(`${customName} solo se vende en piezas completas.`);
  }
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`El precio de ${customName} debe ser mayor que cero.`);
  }
  if (!Number.isFinite(cost) || cost < 0) {
    throw new Error(`El costo de ${customName} no es válido.`);
  }

  return { customName, description, sellType, quantity, price, cost };
}

export async function POST(req) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const { items } = body;
    const storeId = await resolveStore(req, user, body.storeId);
    const saleDate = parseSaleDate(body.saleDate, user);
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("Agrega al menos un producto a la venta.");
    }

    const groupedItems = new Map();
    const customItems = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("La venta contiene una cantidad no válida.");
      }
      if (item.productId) {
        groupedItems.set(item.productId, (groupedItems.get(item.productId) || 0) + quantity);
      } else {
        customItems.push(parseCustomItem(item, quantity));
      }
    }

    const sale = await prisma.$transaction(async (tx) => {
      let total = 0;
      let totalCost = 0;
      const saleItems = [];

      for (const [productId, quantity] of groupedItems) {
        const product = await tx.product.findFirst({ where: { id: productId, storeId } });
        if (!product || !product.active) {
          throw new Error("Uno de los productos ya no está disponible.");
        }
        if (product.sellType !== "kg" && !Number.isInteger(quantity)) {
          throw new Error(`${product.name} solo se vende en piezas completas.`);
        }

        const unitPrice = product.sellType === "kg" ? product.pricePerKg : product.price;
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          throw new Error(`${product.name} no tiene un precio de venta válido.`);
        }

        const stockUpdate = await tx.product.updateMany({
          where: { id: product.id, active: true, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (stockUpdate.count !== 1) {
          const error = new Error(`No hay existencias suficientes de ${product.name}.`);
          error.code = "CONFLICT";
          throw error;
        }

        total += unitPrice * quantity;
        totalCost += product.cost * quantity;
        saleItems.push({
          productId: product.id,
          quantity,
          price: unitPrice,
          cost: product.cost,
        });
      }

      for (const item of customItems) {
        total += item.price * item.quantity;
        totalCost += item.cost * item.quantity;
        saleItems.push(item);
      }

      total = roundMoney(total);
      totalCost = roundMoney(totalCost);
      const createdSale = await tx.sale.create({
        data: {
          total,
          totalCost,
          profit: roundMoney(total - totalCost),
          storeId,
          soldById: user.id,
          ...(saleDate ? { createdAt: saleDate } : {}),
          items: { create: saleItems },
        },
        include: { items: true },
      });
      await logActivity({
        userId: user.id,
        storeId,
        action: "SALE_CREATED",
        entityType: "Sale",
        entityId: createdSale.id,
        details: { total: createdSale.total, items: createdSale.items.length, hasCustomItems: customItems.length > 0, backdated: Boolean(saleDate) },
      }, tx);
      return createdSale;
    });

    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    return saleError(error);
  }
}

export async function GET(req) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const allStores = searchParams.get("allStores") === "1";
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const where = {};

    if (allStores && user.role !== "admin") {
      return NextResponse.json({ error: "No tienes permiso para consultar todas las sucursales." }, { status: 403 });
    }

    let stores = null;
    if (allStores) {
      stores = await prisma.store.findMany({
        where: { active: true },
        select: { id: true, name: true, slug: true },
        orderBy: { name: "asc" },
      });
      where.storeId = { in: stores.map((store) => store.id) };
    } else {
      where.storeId = await resolveStore(req, user);
    }

    if ((from && !to) || (!from && to)) {
      return NextResponse.json({ error: "Selecciona ambas fechas para filtrar." }, { status: 400 });
    }

    if (from && to) {
      const startDate = parseDateBoundary(from, false);
      const endDate = parseDateBoundary(to, true);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate > endDate) {
        return NextResponse.json({ error: "El rango de fechas no es válido." }, { status: 400 });
      }
      where.createdAt = { gte: startDate, lte: endDate };
    }

    const sales = await prisma.sale.findMany({
      where,
      include: {
        store: { select: { id: true, name: true, slug: true } },
        soldBy: { select: { displayName: true, username: true } },
        items: { include: { product: { select: { name: true, sellType: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!allStores) return NextResponse.json(sales);

    const storeSummaries = stores.map((store) => {
      const completed = sales.filter((sale) => sale.storeId === store.id && sale.status === "completed");
      return {
        ...store,
        salesCount: completed.length,
        total: roundMoney(completed.reduce((sum, sale) => sum + sale.total, 0)),
        totalCost: roundMoney(completed.reduce((sum, sale) => sum + sale.totalCost, 0)),
        profit: roundMoney(completed.reduce((sum, sale) => sum + sale.profit, 0)),
      };
    });
    const totals = storeSummaries.reduce(
      (sum, store) => ({
        total: roundMoney(sum.total + store.total),
        totalCost: roundMoney(sum.totalCost + store.totalCost),
        profit: roundMoney(sum.profit + store.profit),
      }),
      { total: 0, totalCost: 0, profit: 0 },
    );

    return NextResponse.json({ sales, stores: storeSummaries, totals });
  } catch (error) {
    return saleError(error);
  }
}

export async function PUT(req) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const { id } = body;
    if (!id) throw new Error("Falta la venta que deseas cancelar.");
    const cancellationReason = body.cancellationReason?.trim();
    if (!cancellationReason) throw new Error("Escribe el motivo de la cancelación.");
    if (cancellationReason.length > 300) throw new Error("El motivo de la cancelación no puede superar 300 caracteres.");
    const storeId = await resolveStore(req, user, body.storeId);

    const sale = await prisma.$transaction(async (tx) => {
      if (user.role === "seller") {
        const store = await tx.store.findUnique({
          where: { id: storeId },
          select: { sellerCanCancelSales: true },
        });
        if (!store?.sellerCanCancelSales) {
          const error = new Error("El administrador desactivó las cancelaciones para esta sucursal.");
          error.code = "FORBIDDEN";
          throw error;
        }
      }

      const existingSale = await tx.sale.findFirst({
        where: { id, storeId },
        include: { items: true },
      });
      if (!existingSale) throw new Error("No se encontró la venta.");

      const cancelled = await tx.sale.updateMany({
        where: { id, storeId, status: "completed" },
        data: { status: "cancelled", cancellationReason, cancelledAt: new Date() },
      });
      if (cancelled.count !== 1) {
        const error = new Error("Esta venta ya fue cancelada.");
        error.code = "CONFLICT";
        throw error;
      }

      for (const item of existingSale.items) {
        if (!item.productId) continue;
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      const updated = await tx.sale.findUnique({ where: { id }, include: { items: true } });
      await logActivity({ userId: user.id, storeId, action: "SALE_CANCELLED", entityType: "Sale", entityId: id, details: { total: existingSale.total, reason: cancellationReason } }, tx);
      return updated;
    });
    return NextResponse.json(sale);
  } catch (error) {
    return saleError(error);
  }
}
