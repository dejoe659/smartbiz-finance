-- More payment channels
ALTER TYPE "PaymentChannel" ADD VALUE IF NOT EXISTS 'MOBILE_MONEY';
ALTER TYPE "PaymentChannel" ADD VALUE IF NOT EXISTS 'CHEQUE';
ALTER TYPE "PaymentChannel" ADD VALUE IF NOT EXISTS 'QR_CODE';

-- Bank accounts a business receives and pays money through (entered by the owner; no live bank link)
CREATE TABLE "BankAccount" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "nickname" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BankAccount_businessId_bankName_accountNumber_key" ON "BankAccount"("businessId", "bankName", "accountNumber");
CREATE INDEX "BankAccount_businessId_idx" ON "BankAccount"("businessId");
ALTER TABLE "BankAccount" ADD CONSTRAINT "BankAccount_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD COLUMN "bankAccountId" TEXT;
CREATE INDEX "Transaction_businessId_bankAccountId_idx" ON "Transaction"("businessId", "bankAccountId");
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BankStatementImport" ADD COLUMN "bankAccountId" TEXT;
ALTER TABLE "BankStatementImport" ADD CONSTRAINT "BankStatementImport_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
