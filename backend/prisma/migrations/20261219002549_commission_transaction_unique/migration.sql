/*
  Warnings:

  - A unique constraint covering the columns `[transaction_id]` on the table `referral_commisions` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "referral_commisions_transaction_id_key" ON "referral_commisions"("transaction_id");
