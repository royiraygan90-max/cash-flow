-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "intervalMonths" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "isEstimate" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "source" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_userId_source_externalId_key" ON "Subscription"("userId", "source", "externalId");
