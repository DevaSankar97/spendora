let activeCurrency = 'INR';

export function setActiveCurrency(code) {
  activeCurrency = code || 'INR';
}

const CURRENCY_LOCALES = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
  JPY: 'ja-JP',
  AUD: 'en-AU',
  CAD: 'en-CA',
  SGD: 'en-SG',
  AED: 'ar-AE',
  CNY: 'zh-CN',
};

export const SUPPORTED_CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
];

export function formatCurrency(amount, currency) {
  const value = Number(amount) || 0;
  const code = currency || activeCurrency;
  const locale = CURRENCY_LOCALES[code] || 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactNumber(value) {
  return new Intl.NumberFormat('en-US', { notation: 'compact' }).format(value || 0);
}

export const CATEGORY_COLORS = [
  '#0F6E6E', '#E8A33D', '#14213D', '#D64545', '#3D7CE8',
  '#1E8E5A', '#9B59B6', '#E67E22', '#2C9AA0', '#C2185B',
];

export function colorForIndex(i) {
  return CATEGORY_COLORS[i % CATEGORY_COLORS.length];
}
