// Canonical finite Number decimal comparison, not the rounded displayed ratio.
// Values are the already computed annual debt payment and existing validated inputs.
interface Decimal {
  coefficient: bigint;
  exponent: number;
}

function decimal(value: number): Decimal {
  const [mantissa, scientific = "0"] = value.toString().split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  const exponent = Number(scientific) - fraction.length;
  if (!Number.isFinite(value) || !Number.isInteger(exponent) || Math.abs(exponent) > 340) {
    throw new RangeError("DSR canonical decimal exponent is out of range.");
  }
  return { coefficient: BigInt(whole + fraction), exponent };
}

function scaled(value: Decimal, exponent: number): bigint {
  return value.coefficient * BigInt(10) ** BigInt(value.exponent - exponent);
}

function lessThan(a: Decimal, b: Decimal): boolean {
  const exponent = Math.min(a.exponent, b.exponent);
  return scaled(a, exponent) < scaled(b, exponent);
}

export function compareDsrLimit(totalAnnualDebtPayment: number, annualIncome: number, limitRate: number) {
  const total = decimal(totalAnnualDebtPayment);
  const income = decimal(annualIncome);
  const limit = decimal(limitRate);
  const scaledTotal = { coefficient: total.coefficient, exponent: total.exponent + 2 };
  const incomeLimit = { coefficient: income.coefficient * limit.coefficient, exponent: income.exponent + limit.exponent };
  const exponent = Math.min(scaledTotal.exponent, incomeLimit.exponent);
  const difference = scaled(incomeLimit, exponent) - scaled(scaledTotal, exponent);
  const magnitude = { coefficient: difference < BigInt(0) ? -difference : difference, exponent };
  // Exact rate gap: |IL - 100T| / I; exact annual won gap: |IL - 100T| / 100.
  return {
    direction: difference === BigInt(0) ? "equal" : difference > BigInt(0) ? "below" : "above",
    lessThanHundredthPercentPoint: lessThan({ ...magnitude, exponent: exponent + 2 }, income),
    lessThanOneWon: lessThan(magnitude, { coefficient: BigInt(1), exponent: 2 }),
  } as const;
}
