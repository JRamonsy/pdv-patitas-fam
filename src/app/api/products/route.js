import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { authErrorResponse, requireUser, requireAdmin, resolveStore } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const SELL_TYPES = new Set(["accessory", "bulk", "kg", "health", "habitat", "treats"]);

function parseProduct(body) {
  const name = body.name?.trim();
  const cost = Number(body.cost);
  const stock = Number(body.stock);
  const sellType = body.sellType;
  const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
  const price = sellType === "kg" ? 0 : Number(body.price);
  const pricePerKg = sellType === "kg" ? Number(body.pricePerKg) : null;

  if (!name) throw new Error("Escribe el nombre del producto.");
  if (imageUrl) {
    try {
      const url = new URL(imageUrl);
      if (url.protocol !== "https:" || url.username || url.password || imageUrl.length > 2048) throw new Error();
    } catch {
      throw new Error("La imagen debe ser una dirección HTTPS válida de hasta 2048 caracteres.");
    }
  }
  if (!SELL_TYPES.has(sellType)) throw new Error("Selecciona un tipo de producto válido.");
  if (!Number.isFinite(cost) || cost < 0) throw new Error("El costo no es válido.");
  if (!Number.isFinite(stock) || stock < 0) throw new Error("Las existencias no son válidas.");
  if (sellType === "kg" && (!Number.isFinite(pricePerKg) || pricePerKg <= 0)) throw new Error("El precio por kilogramo debe ser mayor que cero.");
  if (sellType !== "kg" && (!Number.isFinite(price) || price <= 0)) throw new Error("El precio de venta debe ser mayor que cero.");

  return { name, cost, stock, sellType, price, pricePerKg, ...(body.imageUrl !== undefined ? { imageUrl: imageUrl || null } : {}) };
}

function errorResponse(error) {
  return authErrorResponse(error) || NextResponse.json({ error: error.message || "No se pudo procesar el producto." }, { status: 400 });
}

export async function POST(req) {
  try {
    const user = await requireAdmin();
    const body = await req.json();
    if (!body.storeId || typeof body.storeId !== "string") throw new Error("Selecciona una sucursal.");
    const storeId = await resolveStore(req, user, body.storeId);
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({ data: { ...parseProduct(body), storeId } });
      await logActivity({ userId: user.id, storeId, action: "PRODUCT_CREATED", entityType: "Product", entityId: created.id, details: { name: created.name } }, tx);
      return created;
    });
    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(req) {
  try {
    const user = await requireUser();
    const storeId = await resolveStore(req, user);
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("active") === "true";
    const products = await prisma.product.findMany({
      where: { storeId, ...(activeOnly ? { active: true } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(products);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(req) {
  try {
    const user = await requireAdmin();
    const body = await req.json();
    if (!body.id) throw new Error("Falta el producto que deseas actualizar.");
    const storeId = await resolveStore(req, user, body.storeId);
    const existing = await prisma.product.findFirst({ where: { id: body.id, storeId } });
    if (!existing) return NextResponse.json({ error: "Producto no encontrado en esta sucursal." }, { status: 404 });
    const product = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({ where: { id: body.id }, data: parseProduct(body) });
      await logActivity({ userId: user.id, storeId, action: "PRODUCT_UPDATED", entityType: "Product", entityId: updated.id, details: { name: updated.name } }, tx);
      return updated;
    });
    return NextResponse.json(product);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(req) {
  try {
    const user = await requireAdmin();
    const body = await req.json();
    if (!body.id) throw new Error("Falta el producto que deseas desactivar.");
    const storeId = await resolveStore(req, user, body.storeId);
    const existing = await prisma.product.findFirst({ where: { id: body.id, storeId } });
    if (!existing) return NextResponse.json({ error: "Producto no encontrado en esta sucursal." }, { status: 404 });

    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id: body.id }, data: { active: false } });
      await logActivity({ userId: user.id, storeId, action: "PRODUCT_DEACTIVATED", entityType: "Product", entityId: body.id, details: { name: existing.name } }, tx);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
