import { NextResponse } from "next/server";
import { authErrorResponse, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const [stores, sales, users, activities] = await Promise.all([
      prisma.store.findMany({
        where: { active: true },
        include: { _count: { select: { products: true, sales: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.sale.findMany({
        where: { status: "completed" },
        select: { storeId: true, total: true, totalCost: true, profit: true },
      }),
      prisma.user.findMany({
        include: { store: { select: { name: true } }, _count: { select: { sessions: true } } },
        orderBy: { createdAt: "asc" },
      }),
      prisma.activityLog.findMany({
        take: 30,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { displayName: true, username: true } }, store: { select: { name: true } } },
      }),
    ]);

    const storeSummaries = stores.map((store) => {
      const storeSales = sales.filter((sale) => sale.storeId === store.id);
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        sellerCanCancelSales: store.sellerCanCancelSales,
        products: store._count.products,
        sales: store._count.sales,
        completedSales: storeSales.length,
        total: storeSales.reduce((sum, sale) => sum + sale.total, 0),
        totalCost: storeSales.reduce((sum, sale) => sum + sale.totalCost, 0),
        profit: storeSales.reduce((sum, sale) => sum + sale.profit, 0),
      };
    });

    return NextResponse.json({
      stores: storeSummaries,
      totals: {
        total: sales.reduce((sum, sale) => sum + sale.total, 0),
        totalCost: sales.reduce((sum, sale) => sum + sale.totalCost, 0),
        profit: sales.reduce((sum, sale) => sum + sale.profit, 0),
      },
      users: users.map(({ passwordHash: _passwordHash, ...user }) => user),
      activities,
    });
  } catch (error) {
    return authErrorResponse(error) || NextResponse.json({ error: "No se pudo cargar el panel." }, { status: 500 });
  }
}
