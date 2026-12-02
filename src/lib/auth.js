import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const COOKIE_NAME = "patitas_session";
const SESSION_DAYS = 7;

export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

export function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function safeUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    storeId: user.storeId,
    store: user.store ? { id: user.store.id, name: user.store.name, slug: user.store.slug, sellerCanCancelSales: user.store.sellerCanCancelSales } : null,
  };
}

export async function getCurrentUser() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { store: true } } },
  });

  if (!session) return null;
  if (session.expiresAt <= new Date() || !session.user.active) {
    await prisma.session.deleteMany({ where: { tokenHash: session.tokenHash } });
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await prisma.session.update({
      where: { tokenHash: session.tokenHash },
      data: { lastSeenAt: new Date() },
    });
  }

  return safeUser(session.user);
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Inicia sesión para continuar.", 401);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new AuthError("No tienes permiso para realizar esta acción.", 403);
  return user;
}

export async function resolveStore(req, user, requestedStoreId) {
  if (user.role === "seller") {
    if (!user.storeId) throw new AuthError("Tu cuenta no tiene una sucursal asignada.", 403);
    return user.storeId;
  }

  const urlStoreId = req ? new URL(req.url).searchParams.get("storeId") : null;
  const storeId = requestedStoreId || urlStoreId;
  const store = storeId
    ? await prisma.store.findFirst({ where: { id: storeId, active: true } })
    : await prisma.store.findFirst({ where: { active: true }, orderBy: { slug: "asc" } });

  if (!store) throw new AuthError("Selecciona una sucursal válida.", 400);
  return store.id;
}

export async function createSession(userId, request) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const forwardedFor = request?.headers.get("x-forwarded-for");
  const forwardedProto = request?.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const requestProtocol = request?.url ? new URL(request.url).protocol.replace(":", "") : "";
  const secure = (forwardedProto || requestProtocol) === "https";

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt,
      ipAddress: forwardedFor?.split(",")[0]?.trim() || null,
      userAgent: request?.headers.get("user-agent")?.slice(0, 500) || null,
    },
  });

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  cookieStore.delete(COOKIE_NAME);
}

export function authErrorResponse(error) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return null;
}
