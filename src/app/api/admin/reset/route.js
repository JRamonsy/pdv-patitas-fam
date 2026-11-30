import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { authErrorResponse, requireAdmin, resolveStore } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function POST(req) {
  try {
    const user = await requireAdmin();
    const body = await req.json().catch(() => ({}));
    const storeId = body.all ? null : await resolveStore(req, user, body.storeId);

    const deleted = await prisma.$transaction(async (tx) => {
      const sales = await tx.sale.findMany({
        where: storeId ? { storeId } : {},
        select: { id: true },
      });
      const saleIds = sales.map((sale) => sale.id);
      if (saleIds.length) {
        await tx.saleItem.deleteMany({ where: { saleId: { in: saleIds } } });
      }
      const result = await tx.sale.deleteMany({ where: storeId ? { storeId } : {} });
      await logActivity({
        userId: user.id,
        storeId,
        action: body.all ? "ALL_SALES_RESET" : "STORE_SALES_RESET",
        entityType: "Sale",
        details: { deleted: result.count },
      }, tx);
      return result.count;
    });

    return NextResponse.json({ message: "Ventas reiniciadas", deleted });
  } catch (error) {
    return authErrorResponse(error) || NextResponse.json({ error: error.message || "No se pudo reiniciar el historial." }, { status: 400 });
  }
}
