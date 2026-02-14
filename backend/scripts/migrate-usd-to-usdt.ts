/**
 * Migration script to update all USD values to USDT in the database
 * Run this script before restarting the application to allow TypeORM to update enum types
 * 
 * Usage: npx ts-node scripts/migrate-usd-to-usdt.ts
 */

import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables
config({ path: resolve(__dirname, '../.env') });
config({ path: resolve(__dirname, '../.env.local') });

async function migrateUSDToUSDT() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'godwithme',
    database: process.env.DB_NAME || 'nexus_lms_db',
  });

  try {
    await dataSource.initialize();
    console.log('✅ Connected to database');

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    console.log('🔄 Starting migration: USD → USDT...');

    // Step 1: Add 'USDT' to all enum types (if not already present)
    console.log('  Step 1: Adding USDT to enum types...');
    
    try {
      await queryRunner.query(
        `ALTER TYPE "users_preferredcurrency_enum" ADD VALUE IF NOT EXISTS 'USDT'`,
      );
      console.log('    ✓ Added USDT to users_preferredcurrency_enum');
    } catch (error: any) {
      if (error.message?.includes('already exists')) {
        console.log('    ✓ USDT already exists in users_preferredcurrency_enum');
      } else {
        console.log('    ⚠ Could not add USDT to users_preferredcurrency_enum (may not exist)');
      }
    }

    try {
      await queryRunner.query(
        `ALTER TYPE "banks_currency_enum" ADD VALUE IF NOT EXISTS 'USDT'`,
      );
      console.log('    ✓ Added USDT to banks_currency_enum');
    } catch (error: any) {
      if (error.message?.includes('already exists')) {
        console.log('    ✓ USDT already exists in banks_currency_enum');
      } else {
        console.log('    ⚠ Could not add USDT to banks_currency_enum (may not exist)');
      }
    }

    try {
      await queryRunner.query(
        `ALTER TYPE "manual_payments_currency_enum" ADD VALUE IF NOT EXISTS 'USDT'`,
      );
      console.log('    ✓ Added USDT to manual_payments_currency_enum');
    } catch (error: any) {
      if (error.message?.includes('already exists')) {
        console.log('    ✓ USDT already exists in manual_payments_currency_enum');
      } else {
        console.log('    ⚠ Could not add USDT to manual_payments_currency_enum (may not exist)');
      }
    }

    try {
      await queryRunner.query(
        `ALTER TYPE "wallet_transactions_currency_enum" ADD VALUE IF NOT EXISTS 'USDT'`,
      );
      console.log('    ✓ Added USDT to wallet_transactions_currency_enum');
    } catch (error: any) {
      if (error.message?.includes('already exists')) {
        console.log('    ✓ USDT already exists in wallet_transactions_currency_enum');
      } else {
        console.log('    ⚠ Could not add USDT to wallet_transactions_currency_enum (may not exist)');
      }
    }

    // Step 2: Update all USD values to USDT
    console.log('  Step 2: Updating USD values to USDT...');
    
    const usersResult = await queryRunner.query(
      `UPDATE "users" SET "preferredCurrency" = 'USDT' WHERE "preferredCurrency" = 'USD'`,
    );
    console.log(`    ✓ Updated ${usersResult[1] || 0} users`);

    const banksResult = await queryRunner.query(
      `UPDATE "banks" SET "currency" = 'USDT' WHERE "currency" = 'USD'`,
    );
    console.log(`    ✓ Updated ${banksResult[1] || 0} banks`);

    const manualPaymentsResult = await queryRunner.query(
      `UPDATE "manual_payments" SET "currency" = 'USDT' WHERE "currency" = 'USD'`,
    );
    console.log(`    ✓ Updated ${manualPaymentsResult[1] || 0} manual payments`);

    const walletTransactionsResult = await queryRunner.query(
      `UPDATE "wallet_transactions" SET "currency" = 'USDT' WHERE "currency" = 'USD'`,
    );
    console.log(`    ✓ Updated ${walletTransactionsResult[1] || 0} wallet transactions`);

    // Update payments.currency (if it exists and uses enum)
    try {
      const paymentsResult = await queryRunner.query(
        `UPDATE "payments" SET "currency" = 'USDT' WHERE "currency" = 'USD'`,
      );
      console.log(`    ✓ Updated ${paymentsResult[1] || 0} payments`);
    } catch (error) {
      console.log(`    ⚠ Payments table update skipped (may not exist or use different format)`);
    }

    await queryRunner.release();
    console.log('✅ Migration completed successfully!');
    console.log('📝 You can now restart the application. TypeORM will update the enum types.');

    await dataSource.destroy();
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrateUSDToUSDT();
