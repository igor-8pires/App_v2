ALTER TABLE "QuantityDiscount"
ADD COLUMN "categoryId" TEXT REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "QuantityDiscount"
ADD COLUMN "productId" TEXT REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "QuantityDiscount"
ADD COLUMN "baseUnit" TEXT;

ALTER TABLE "QuantityDiscount"
ADD COLUMN "unit" TEXT;

CREATE INDEX "QuantityDiscount_sellerId_categoryId_baseUnit_unit_idx"
ON "QuantityDiscount"("sellerId", "categoryId", "baseUnit", "unit");

CREATE INDEX "QuantityDiscount_sellerId_productId_idx"
ON "QuantityDiscount"("sellerId", "productId");