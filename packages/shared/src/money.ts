/**
 * Pure integer monetary utilities (no floating-point arithmetic).
 * XAF uses 0 decimals (stored as integer francs).
 * EUR uses 2 decimals (stored as integer cents).
 */

export function assertSafeNonNegativeInt(value: number, label = "amount"): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer`);
  }
}

export function formatXaf(amountXaf: number): string {
  assertSafeNonNegativeInt(amountXaf, "amountXaf");
  return `${amountXaf.toLocaleString("fr-FR")} FCFA`;
}

export function formatEurFromCents(amountCents: number): string {
  assertSafeNonNegativeInt(amountCents, "amountCents");
  const euros = Math.floor(amountCents / 100);
  const cents = String(amountCents % 100).padStart(2, "0");
  return `${euros},${cents} €`;
}

export function calculateDiscountedYearlyAmount(
  monthlyAmount: number,
  monthsCharged = 10
): number {
  assertSafeNonNegativeInt(monthlyAmount, "monthlyAmount");
  assertSafeNonNegativeInt(monthsCharged, "monthsCharged");
  return monthlyAmount * monthsCharged;
}
