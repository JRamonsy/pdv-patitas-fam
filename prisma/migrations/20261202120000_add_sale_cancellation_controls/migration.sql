-- AlterTable
ALTER TABLE "Store"
ADD COLUMN "sellerCanCancelSales" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Sale"
ADD COLUMN "cancellationReason" TEXT,
ADD COLUMN "cancelledAt" TIMESTAMP(3);
