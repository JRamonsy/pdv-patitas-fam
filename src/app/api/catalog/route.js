import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publicCatalog } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [stores, products] = await Promise.all([
      prisma.store.findMany({ where: { active: true, slug: "tercera-grande" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      prisma.product.findMany({
        where: { active: true, store: { active: true, slug: "tercera-grande" } },
        select: { id: true, name: true, imageUrl: true, sellType: true, stock: true, storeId: true, catalogGroupId: true, catalogGroup: { select: { primaryProductId: true } } },
        orderBy: { name: "asc" },
      }),
    ]);
    const items = publicCatalog(stores, products);
    return NextResponse.json({ products: items }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "No se pudo cargar el catálogo." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
