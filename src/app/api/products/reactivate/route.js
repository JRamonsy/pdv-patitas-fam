import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { authErrorResponse, requireAdmin, resolveStore } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function PUT(req) {
  try {
    const user = await requireAdmin();
    const body = await req.json();
    if (!body.id) throw new Error("Falta el producto que deseas reactivar.");
    const storeId = await resolveStore(req, user, body.storeId);
    const existing = await prisma.product.findFirst({ where: { id: body.id, storeId } });
    if (!existing) return NextResponse.json({ error: "Producto no encontrado en esta sucursal." }, { status: 404 });

    const product = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({ where: { id: body.id }, data: { active: true } });
      await logActivity({ userId: user.id, storeId, action: "PRODUCT_REACTIVATED", entityType: "Product", entityId: body.id, details: { name: existing.name } }, tx);
      return updated;
    });
    return NextResponse.json(product);
  } catch (error) {
    return authErrorResponse(error) || NextResponse.json({ error: error.message || "No se pudo reactivar el producto." }, { status: 400 });
  }
}
