-- Migration script to update all USD values to USDT
-- Run this script BEFORE restarting the application to allow TypeORM to update enum types

-- Update users.preferredCurrency
UPDATE "users" 
SET "preferredCurrency" = 'USDT' 
WHERE "preferredCurrency" = 'USD';

-- Update banks.currency
UPDATE "banks" 
SET "currency" = 'USDT' 
WHERE "currency" = 'USD';

-- Update manual_payments.currency
UPDATE "manual_payments" 
SET "currency" = 'USDT' 
WHERE "currency" = 'USD';

-- Update wallet_transactions.currency
UPDATE "wallet_transactions" 
SET "currency" = 'USDT' 
WHERE "currency" = 'USD';

-- Update payments.currency (if it exists and uses enum)
UPDATE "payments" 
SET "currency" = 'USDT' 
WHERE "currency" = 'USD';

-- Note: After running this script, restart the application
-- TypeORM will then be able to update the enum types successfully
