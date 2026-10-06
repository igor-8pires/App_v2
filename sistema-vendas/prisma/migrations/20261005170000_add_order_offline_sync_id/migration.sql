ALTER TABLE "Order" ADD COLUMN "offlineSyncId" TEXT;

CREATE UNIQUE INDEX "Order_offlineSyncId_key" ON "Order"("offlineSyncId");