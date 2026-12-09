export interface Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

const zero = BigInt(0);
const one = BigInt(1);
const two = BigInt(2);
const ten = BigInt(10);

export function fromNumber(value: number): Rational {
  // Interpret the Number's shortest decimal as the calculator input, including
  // scientific notation for very small values.
  const [coefficient, exponent = "0"] = value.toString().split("e");
  const [integer, fraction = ""] = coefficient.split(".");
  const digits = BigInt(integer + fraction);
  const places = fraction.length - Number(exponent);
  return places < 0
    ? { numerator: digits * ten ** BigInt(-places), denominator: one }
    : { numerator: digits, denominator: ten ** BigInt(places) };
}

export function add(left: Rational, right: Rational): Rational {
  return {
    numerator: left.numerator * right.denominator + right.numerator * left.denominator,
    denominator: left.denominator * right.denominator,
  };
}

export function subtract(left: Rational, right: Rational): Rational {
  return add(left, { numerator: -right.numerator, denominator: right.denominator });
}

export function multiply(left: Rational, right: Rational): Rational {
  return {
    numerator: left.numerator * right.numerator,
    denominator: left.denominator * right.denominator,
  };
}

export function divide(left: Rational, right: Rational): Rational {
  // Both quantity and price divisors used by this calculator are positive.
  return {
    numerator: left.numerator * right.denominator,
    denominator: left.denominator * right.numerator,
  };
}

export function withinAbsoluteLimit(value: Rational, limit: bigint): boolean {
  const bound = limit * value.denominator;
  return value.numerator >= -bound && value.numerator <= bound;
}

export function roundScaled(value: Rational, places: number): bigint {
  const scaled = value.numerator * ten ** BigInt(places);
  const whole = scaled / value.denominator;
  const twiceRemainder = (scaled % value.denominator) * two;
  // Match Math.round: exact ties go toward positive infinity.
  if (twiceRemainder >= value.denominator) return whole + one;
  if (twiceRemainder < -value.denominator) return whole - one;
  return whole;
}

export function roundedNumber(value: Rational, scaled: bigint, places: number): number {
  if (scaled === zero && value.numerator < zero) return -0;
  // Parse the final decimal in one conversion so that a large scaled integer
  // never passes through Number before its decimal point is restored.
  return Number(`${scaled}e-${places}`);
}

export function representsScaled(value: number, scaled: bigint, places: number): boolean {
  const decimal = fromNumber(value);
  return decimal.numerator * ten ** BigInt(places) === scaled * decimal.denominator;
}
