ALTER TABLE "SaleItem"
ALTER COLUMN "productId" DROP NOT NULL,
ADD COLUMN "customName" TEXT,
ADD COLUMN "description" TEXT,
ADD COLUMN "sellType" TEXT;
