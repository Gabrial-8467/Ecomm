-- CreateTable
CREATE TABLE "UnserviceablePincodeDemand" (
    "id" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "city" TEXT,
    "state" TEXT,
    "requestCount" INTEGER NOT NULL DEFAULT 1,
    "checkCount" INTEGER NOT NULL DEFAULT 0,
    "checkoutCount" INTEGER NOT NULL DEFAULT 0,
    "lastRequestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnserviceablePincodeDemand_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UnserviceablePincodeDemand_pincode_key" ON "UnserviceablePincodeDemand"("pincode");

-- CreateIndex
CREATE INDEX "UnserviceablePincodeDemand_requestCount_lastRequestedAt_idx" ON "UnserviceablePincodeDemand"("requestCount", "lastRequestedAt");
