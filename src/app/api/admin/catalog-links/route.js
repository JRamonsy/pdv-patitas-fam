import { NextResponse } from "next/server";
import { authErrorResponse, requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

function fail(error) {
  return authErrorResponse(error) || NextResponse.json({ error: error.message || "No se pudo actualizar la vinculación." }, { status: 400 });
}

export async function GET() {
  try {
    await requireAdmin();
    const products = await prisma.product.findMany({
      where: { store: { active: true } },
      select: { id: true, name: true, sellType: true, active: true, storeId: true, catalogGroupId: true, store: { select: { name: true } }, catalogGroup: { select: { primaryProductId: true } } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return fail(error); }
}

export async function POST(req) {
  try {
    const user = await requireAdmin();
    const { primaryId, secondaryId } = await req.json();
    if (typeof primaryId !== "string" || typeof secondaryId !== "string" || primaryId === secondaryId) throw new Error("Selecciona dos productos diferentes.");
    await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: [primaryId, secondaryId] }, active: true, store: { active: true } }, select: { id: true, storeId: true, sellType: true, catalogGroupId: true } });
      if (products.length !== 2 || products.some((product) => product.catalogGroupId)) throw new Error("Uno de los productos ya está vinculado o no está disponible. Actualiza la lista.");
      if (products[0].storeId === products[1].storeId) throw new Error("Selecciona productos de sucursales diferentes.");
      if (products[0].sellType !== products[1].sellType) throw new Error("Los productos deben tener el mismo tipo de venta.");
      const group = await tx.catalogGroup.create({ data: { primaryProductId: primaryId } });
      const updated = await tx.product.updateMany({ where: { id: { in: [primaryId, secondaryId] }, catalogGroupId: null, active: true }, data: { catalogGroupId: group.id } });
      if (updated.count !== 2) throw new Error("Los productos cambiaron. Actualiza la lista e intenta de nuevo.");
      await logActivity({ userId: user.id, action: "CATALOG_PRODUCTS_LINKED", entityType: "CatalogGroup", entityId: group.id, details: { primaryId, secondaryId } }, tx);
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return fail(error); }
}

export async function DELETE(req) {
  try {
    const user = await requireAdmin();
    const { groupId } = await req.json();
    if (typeof groupId !== "string" || !groupId) throw new Error("Selecciona una vinculación válida.");
    await prisma.$transaction(async (tx) => {
      const group = await tx.catalogGroup.findUnique({ where: { id: groupId } });
      if (!group) throw new Error("La vinculación ya no existe.");
      await tx.catalogGroup.delete({ where: { id: groupId } });
      await logActivity({ userId: user.id, action: "CATALOG_PRODUCTS_UNLINKED", entityType: "CatalogGroup", entityId: groupId, details: {} }, tx);
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return fail(error); }
}
