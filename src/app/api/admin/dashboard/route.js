import { NextResponse } from "next/server";
import { authErrorResponse, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req) {
  try {
    await requireAdmin();
    const params = new URL(req.url).searchParams;
    const from = params.get("from");
    const to = params.get("to");
    const start = from ? new Date(from) : null;
    const end = to ? new Date(to) : null;
    if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime())) || (start && end && start >= end)) {
      return NextResponse.json({ error: "El periodo de actividad no es válido." }, { status: 400 });
    }
    const page = Math.max(1, Math.min(10000, Number.parseInt(params.get("page"), 10) || 1));
    const where = {
      ...(start || end ? { createdAt: { ...(start ? { gte: start } : {}), ...(end ? { lt: end } : {}) } } : {}),
      ...(params.get("storeId") ? { storeId: params.get("storeId") } : {}),
      ...(params.get("action") ? { action: params.get("action") } : {}),
    };
    const [stores, users, activities, activityCount] = await Promise.all([
      prisma.store.findMany({ where: { active: true }, select: { id: true, name: true, sellerCanCancelSales: true }, orderBy: { name: "asc" } }),
      prisma.user.findMany({ include: { store: { select: { name: true } }, _count: { select: { sessions: true } } }, orderBy: { createdAt: "asc" } }),
      prisma.activityLog.findMany({ where, take: 30, skip: (page - 1) * 30, orderBy: { createdAt: "desc" }, include: { user: { select: { displayName: true, username: true } }, store: { select: { name: true } } } }),
      prisma.activityLog.count({ where }),
    ]);
    return NextResponse.json({ stores, users: users.map(({ passwordHash: _passwordHash, ...user }) => user), activities, activityCount });
  } catch (error) {
    return authErrorResponse(error) || NextResponse.json({ error: "No se pudo cargar el panel." }, { status: 500 });
  }
}
