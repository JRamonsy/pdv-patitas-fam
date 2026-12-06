import { NextResponse } from "next/server";
import { authErrorResponse, requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const stores = await prisma.store.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });
    return NextResponse.json({ stores });
  } catch (error) {
    return authErrorResponse(error) || NextResponse.json({ error: "No se pudieron cargar las sucursales." }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const user = await requireAdmin();
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "Falta la sucursal que deseas actualizar." }, { status: 400 });
    }
    if (typeof body.sellerCanCancelSales !== "boolean") {
      return NextResponse.json({ error: "El permiso de cancelación no es válido." }, { status: 400 });
    }

    const existing = await prisma.store.findFirst({ where: { id: body.id, active: true } });
    if (!existing) {
      return NextResponse.json({ error: "No se encontró la sucursal." }, { status: 404 });
    }

    const store = await prisma.$transaction(async (tx) => {
      const updated = await tx.store.update({
        where: { id: existing.id },
        data: { sellerCanCancelSales: body.sellerCanCancelSales },
        select: { id: true, name: true, sellerCanCancelSales: true },
      });
      await logActivity({
        userId: user.id,
        storeId: existing.id,
        action: "STORE_CANCELLATION_PERMISSION_UPDATED",
        entityType: "Store",
        entityId: existing.id,
        details: { sellerCanCancelSales: updated.sellerCanCancelSales },
      }, tx);
      return updated;
    });

    return NextResponse.json({ store });
  } catch (error) {
    return authErrorResponse(error) || NextResponse.json({ error: error.message || "No se pudo actualizar el permiso." }, { status: 400 });
  }
}
