/*
  Warnings:

  - Made the column `sellType` on table `Product` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Product" ALTER COLUMN "sellType" SET NOT NULL;
