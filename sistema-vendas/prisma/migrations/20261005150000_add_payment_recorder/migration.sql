ALTER TABLE "Payment" ADD COLUMN "recordedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Payment_recordedById_idx" ON "Payment"("recordedById");