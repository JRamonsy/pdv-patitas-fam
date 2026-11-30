import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { authErrorResponse, normalizeUsername, requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export async function PATCH(req) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "Selecciona un usuario." }, { status: 400 });

    const target = await prisma.user.findUnique({ where: { id: body.id } });
    if (!target) return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });

    const data = {};
    const changed = [];
    if (body.username !== undefined) {
      const username = normalizeUsername(body.username);
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
        return NextResponse.json({ error: "El usuario debe tener entre 3 y 40 caracteres: letras, números, punto, guion o guion bajo." }, { status: 400 });
      }
      data.username = username;
      changed.push("username");
    }
    if (body.displayName !== undefined) {
      const displayName = String(body.displayName).trim();
      if (displayName.length < 3 || displayName.length > 100) {
        return NextResponse.json({ error: "El nombre debe tener entre 3 y 100 caracteres." }, { status: 400 });
      }
      data.displayName = displayName;
      changed.push("displayName");
    }
    if (body.password) {
      const password = String(body.password);
      if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
        return NextResponse.json({ error: "La contraseña debe tener al menos 12 caracteres, una letra, un número y un símbolo." }, { status: 400 });
      }
      data.passwordHash = await bcrypt.hash(password, 12);
      changed.push("password");
    }
    if (body.active !== undefined) {
      if (target.role === "admin" && body.active === false) {
        return NextResponse.json({ error: "No puedes desactivar la cuenta administradora." }, { status: 400 });
      }
      data.active = Boolean(body.active);
      changed.push("active");
    }
    if (!changed.length) return NextResponse.json({ error: "No hay cambios para guardar." }, { status: 400 });

    const revokeSessions = changed.includes("password") || data.active === false;
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id: target.id }, data, include: { store: true } });
      if (revokeSessions) await tx.session.deleteMany({ where: { userId: target.id } });
      await logActivity({
        userId: admin.id,
        storeId: target.storeId,
        action: "USER_CREDENTIALS_UPDATED",
        entityType: "User",
        entityId: target.id,
        details: { changed, sessionsRevoked: revokeSessions },
      }, tx);
      return user;
    });

    const { passwordHash: _passwordHash, ...safe } = updated;
    return NextResponse.json({ user: safe, sessionRevoked: revokeSessions && target.id === admin.id });
  } catch (error) {
    if (error.code === "P2002") return NextResponse.json({ error: "Ese nombre de usuario ya está en uso." }, { status: 409 });
    return authErrorResponse(error) || NextResponse.json({ error: error.message || "No se pudo actualizar el usuario." }, { status: 400 });
  }
}
