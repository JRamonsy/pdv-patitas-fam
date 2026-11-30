import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession, normalizeUsername, safeUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export async function POST(req) {
  const body = await req.json();
  const username = normalizeUsername(body.username);
  const password = String(body.password || "");

  if (!username || !password || password.length > 200) {
    return NextResponse.json({ error: "Escribe tu usuario y contraseña." }, { status: 400 });
  }

  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });

  const user = await prisma.user.findUnique({
    where: { username },
    include: { store: true },
  });

  if (!user || !user.active) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return NextResponse.json(
      { error: "Cuenta bloqueada temporalmente. Intenta nuevamente en 15 minutos." },
      { status: 429 },
    );
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    const attempts = (user.lockedUntil && user.lockedUntil <= new Date() ? 0 : user.failedLoginAttempts) + 1;
    const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: lockedUntil ? 0 : attempts, lockedUntil },
      });
      await logActivity({
        userId: user.id,
        storeId: user.storeId,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        details: { locked: Boolean(lockedUntil) },
      }, tx);
    });

    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await logActivity({
      userId: user.id,
      storeId: user.storeId,
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
    }, tx);
  });

  await createSession(user.id, req);
  return NextResponse.json({ user: safeUser(user) });
}
