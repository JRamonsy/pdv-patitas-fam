import { prisma } from "@/lib/prisma";

export async function logActivity({ userId, storeId, action, entityType, entityId, details }, client = prisma) {
  return client.activityLog.create({
    data: {
      userId: userId || null,
      storeId: storeId || null,
      action,
      entityType: entityType || null,
      entityId: entityId || null,
      details: details || undefined,
    },
  });
}
