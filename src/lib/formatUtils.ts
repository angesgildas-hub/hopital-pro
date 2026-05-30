export function formatAmount(amount: number | string): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '0 F CFA';
  
  // Format with dot as thousand separator
  const formatted = num.toLocaleString('fr-FR').replace(/\s/g, '.');
  return `${formatted} F CFA`;
}
