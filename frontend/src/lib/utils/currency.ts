/**
 * Currency formatting utilities
 */

const CURRENCY_SYMBOLS: Record<string, string> = {
  MMK: 'K',
  Baht: '฿',
  THB: '฿', // Legacy
  USDT: '₮',
  USD: '₮', // Legacy alias
};

const CURRENCY_FORMATS: Record<string, { symbol: string; position: 'before' | 'after' }> = {
  MMK: { symbol: 'K', position: 'after' },
  Baht: { symbol: '฿', position: 'before' },
  THB: { symbol: '฿', position: 'before' }, // Legacy
  USDT: { symbol: '₮', position: 'before' },
  USD: { symbol: '₮', position: 'before' }, // Legacy alias
};

export function formatCurrency(
  amount: number | string | undefined | null,
  currency: string = 'USDT',
  precision: number = 2,
): string {
  if (amount === undefined || amount === null) return '0';
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(numAmount)) return '0';

  const format = CURRENCY_FORMATS[currency] || CURRENCY_FORMATS.USDT;
  const formattedAmount = numAmount.toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });

  if (format.position === 'before') {
    return `${format.symbol}${formattedAmount}`;
  } else {
    return `${formattedAmount} ${format.symbol}`;
  }
}

export function getCurrencySymbol(currency: string = 'USDT'): string {
  return CURRENCY_SYMBOLS[currency] || '₮';
}

/**
 * Get course price in the specified currency
 */
export function getCoursePrice(
  course: { priceMMK?: number; priceBaht?: number; priceUSDT?: number; price?: number },
  currency: 'MMK' | 'Baht' | 'USDT' = 'USDT',
): number | undefined {
  switch (currency) {
    case 'MMK':
      return course.priceMMK;
    case 'Baht':
      return course.priceBaht;
    case 'USDT':
      return course.priceUSDT;
    default:
      return course.price; // Legacy fallback
  }
}
