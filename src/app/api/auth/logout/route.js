import { NextResponse } from "next/server";
import { destroyCurrentSession, getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await logActivity({
      userId: user.id,
      storeId: user.storeId,
      action: "LOGOUT",
      entityType: "User",
      entityId: user.id,
    });
  }
  await destroyCurrentSession();
  return NextResponse.json({ ok: true });
}
