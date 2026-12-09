import {
  add,
  divide,
  fromNumber,
  multiply,
  representsScaled,
  roundedNumber,
  roundScaled,
  subtract,
  withinAbsoluteLimit,
  type Rational,
} from "./rational";
import type {
  AveragePriceCalculationResponse,
  AveragePriceInput,
  AveragePriceInputField,
  AveragePriceValidationError,
  AveragePriceValidationErrorCode,
  AveragePriceValidationField,
} from "./types";

const requiredFields: AveragePriceInputField[] = [
  "currentQuantity",
  "currentAveragePrice",
  "additionalQuantity",
  "additionalPrice",
];

export const AVERAGE_PRICE_MAX_INPUT = 1_000_000_000_000;
export const AVERAGE_PRICE_MAX_RESULT = Number.MAX_SAFE_INTEGER;
const maxResult = BigInt(AVERAGE_PRICE_MAX_RESULT);
const hundred = fromNumber(100);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function addError(
  errors: AveragePriceValidationError[],
  field: AveragePriceValidationField,
  code: AveragePriceValidationErrorCode,
  message: string,
) {
  errors.push({ field, code, message });
}

function validatePositiveNumber(
  errors: AveragePriceValidationError[],
  field: AveragePriceInputField,
  value: unknown,
  label: string,
  options: Readonly<{ optional?: boolean }> = {},
) {
  if (options.optional && typeof value === "undefined") {
    return;
  }

  if (!isFiniteNumber(value)) {
    addError(errors, field, "INVALID_NUMBER", `${label}은 숫자로 입력해 주세요.`);
    return;
  }

  if (value <= 0) {
    addError(
      errors,
      field,
      "MUST_BE_POSITIVE",
      `${label}은 0보다 큰 숫자로 입력해 주세요.`,
    );
    return;
  }

  if (value > AVERAGE_PRICE_MAX_INPUT) {
    addError(
      errors,
      field,
      "TOO_LARGE",
      `${label}이 너무 큽니다. 1조 이하의 값으로 입력해 주세요.`,
    );
  }
}

function hasValidInput(
  input: Record<string, unknown>,
): input is Record<string, unknown> & AveragePriceInput {
  return requiredFields.every((field) => isFiniteNumber(input[field]));
}

export function roundAveragePriceWon(value: number): number {
  if (!Number.isFinite(value)) {
    throw new TypeError("A finite number is required.");
  }
  const amount = fromNumber(value);
  return roundedNumber(amount, roundScaled(amount, 2), 2);
}

function percentage(part: Rational, base: Rational): Rational {
  return multiply(divide(part, base), hundred);
}

export function validateAveragePriceInput(
  input: unknown,
): AveragePriceValidationError[] {
  const errors: AveragePriceValidationError[] = [];

  if (!isRecord(input)) {
    return requiredFields.map((field) => ({
      field,
      code: "INVALID_NUMBER",
      message: `${field}은 숫자로 입력해 주세요.`,
    }));
  }

  validatePositiveNumber(
    errors,
    "currentQuantity",
    input.currentQuantity,
    "현재 보유 수량",
  );
  validatePositiveNumber(
    errors,
    "currentAveragePrice",
    input.currentAveragePrice,
    "현재 평균 단가",
  );
  validatePositiveNumber(
    errors,
    "additionalQuantity",
    input.additionalQuantity,
    "추가 매수 수량",
  );
  validatePositiveNumber(
    errors,
    "additionalPrice",
    input.additionalPrice,
    "추가 매수 단가",
  );
  validatePositiveNumber(errors, "targetPrice", input.targetPrice, "현재가 또는 목표 매도가", {
    optional: true,
  });

  return errors;
}

export function calculateAveragePrice(
  input: unknown,
): AveragePriceCalculationResponse {
  const errors = validateAveragePriceInput(input);

  if (errors.length > 0 || !isRecord(input) || !hasValidInput(input)) {
    return { success: false, errors };
  }

  const currentQuantity = fromNumber(input.currentQuantity);
  const currentPrice = fromNumber(input.currentAveragePrice);
  const additionalQuantity = fromNumber(input.additionalQuantity);
  const additionalPrice = fromNumber(input.additionalPrice);
  const existingCost = multiply(currentQuantity, currentPrice);
  const additionalCost = multiply(additionalQuantity, additionalPrice);
  const quantity = add(currentQuantity, additionalQuantity);
  const cost = add(existingCost, additionalCost);
  const average = divide(cost, quantity);
  const change = subtract(average, currentPrice);

  function finish(
    value: Rational,
    label: string,
    places = 2,
    field: AveragePriceValidationField = "result",
  ): number {
    if (!withinAbsoluteLimit(value, maxResult)) {
      addError(
        errors, field, "NON_FINITE_RESULT",
        `${label} 계산 결과가 유효하지 않습니다. 입력값을 줄여 주세요.`,
      );
      return 0;
    }

    const scaled = roundScaled(value, places);
    const output = roundedNumber(value, scaled, places);
    if ((field === "totalQuantity" && output === 0) || !representsScaled(output, scaled, places)) {
      addError(
        errors, field, "NON_FINITE_RESULT",
        `${label}을(를) 표시 정밀도에서 표현할 수 없습니다. 입력값을 조정해 주세요.`,
      );
    }
    return output;
  }

  const data = {
    existingInvestmentAmount: finish(existingCost, "기존 투자금액"),
    additionalInvestmentAmount: finish(additionalCost, "추가 투자금액"),
    totalQuantity: finish(quantity, "총 보유 수량", 8, "totalQuantity"),
    totalInvestmentAmount: finish(cost, "총 투자금액"),
    newAveragePrice: finish(average, "신규 평균 단가"),
    averagePriceChangeAmount: finish(change, "평균 단가 변화액"),
    averagePriceChangeRate: finish(percentage(change, currentPrice), "평균 단가 변화율"),
  };

  if (!isFiniteNumber(input.targetPrice)) {
    return errors.length > 0 ? { success: false, errors } : {
      success: true,
      data: {
        ...data,
        existingBreakEvenChangeRate: null,
        newBreakEvenChangeRate: null,
        expectedValuationAmount: null,
        expectedProfitLoss: null,
        expectedProfitRate: null,
      },
    };
  }

  const target = fromNumber(input.targetPrice);
  const valuation = multiply(quantity, target);
  const profitLoss = subtract(valuation, cost);
  const projection = {
    existingBreakEvenChangeRate: finish(
      percentage(subtract(currentPrice, target), target), "기존 평균 단가 도달 필요 변화율",
    ),
    newBreakEvenChangeRate: finish(
      percentage(subtract(average, target), target), "신규 평균 단가 도달 필요 변화율",
    ),
    expectedValuationAmount: finish(valuation, "예상 평가금액"),
    expectedProfitLoss: finish(profitLoss, "예상 손익"),
    expectedProfitRate: finish(percentage(profitLoss, cost), "예상 수익률"),
  };

  return errors.length > 0 ? { success: false, errors } : {
    success: true,
    data: { ...data, ...projection },
  };
}
