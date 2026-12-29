ALTER TABLE "Product" ADD COLUMN "imageUrl" TEXT,
ADD COLUMN "catalogGroupId" TEXT;

CREATE TABLE "CatalogGroup" (
    "id" TEXT NOT NULL,
    "primaryProductId" TEXT NOT NULL,
    CONSTRAINT "CatalogGroup_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Product_catalogGroupId_storeId_key" ON "Product"("catalogGroupId", "storeId");
ALTER TABLE "Product" ADD CONSTRAINT "Product_catalogGroupId_fkey" FOREIGN KEY ("catalogGroupId") REFERENCES "CatalogGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
