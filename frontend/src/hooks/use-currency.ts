'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';

export function useCurrency() {
  const { user } = useAuth();
  const [currency, setCurrency] = useState<'MMK' | 'Baht' | 'USDT'>('USDT');
  const [precision, setPrecision] = useState<number>(2);

  useEffect(() => {
    // Use student's preferred currency, default to USDT
    const preferredCurrency = user?.preferredCurrency || 'USDT';
    setCurrency(preferredCurrency);
    
    // Set precision based on currency
    if (preferredCurrency === 'MMK') {
      setPrecision(0); // MMK typically doesn't use decimals
    } else if (preferredCurrency === 'Baht') {
      setPrecision(2);
    } else {
      setPrecision(2); // USDT
    }
  }, [user?.preferredCurrency]);

  return { currency, precision };
}
