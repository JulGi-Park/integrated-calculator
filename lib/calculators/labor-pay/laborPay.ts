import { LABOR_PAY_POLICIES, type LaborPayPolicyYear } from "./policy";

export const MINIMUM_HOURLY_WAGE_2026 = LABOR_PAY_POLICIES[2026].minimumHourlyWage;
export const MAX_HOURLY_WAGE = 10_000_000;
export const MONTHLY_STANDARD_HOURS = 209;
export const MAX_WEEKLY_SCHEDULED_HOURS = 40;
export const MAX_DAILY_SCHEDULED_HOURS = 8;
export const WEEKLY_ELIGIBILITY_HOURS = 15;

export type LaborPayInputField =
  | "policyYear"
  | "hourlyWage"
  | "weeklyScheduledHours"
  | "weeklyActualHours"
  | "isFullAttendance"
  | "averageWeeklyScheduledHours"
  | "weeklyWorkDays"
  | "fourWeekScheduledHours"
  | "ordinaryWorkerFourWeekWorkDays"
  | "employmentWeeks";

export type LaborPayMode = "quick" | "detailed";

export type LaborPayValidationCode =
  | "REQUIRED"
  | "INVALID_NUMBER"
  | "MUST_BE_POSITIVE"
  | "MUST_BE_NON_NEGATIVE"
  | "AMOUNT_OUT_OF_RANGE"
  | "HOURS_OUT_OF_RANGE"
  | "DAILY_SCHEDULED_HOURS_EXCEED_STANDARD_LIMIT"
  | "WORK_DAYS_OUT_OF_RANGE"
  | "MUST_BE_BOOLEAN";

export interface LaborPayInput {
  /** 생략된 기존 입력은 2026 정책으로 계산합니다. */
  policyYear?: LaborPayPolicyYear;
  hourlyWage: number;
  weeklyScheduledHours: number;
  weeklyActualHours: number;
  isFullAttendance: boolean;
  averageWeeklyScheduledHours?: number;
  weeklyWorkDays: number;
  includeMonthlyEstimate?: boolean;
  mode?: LaborPayMode;
  fourWeekScheduledHours?: number;
  ordinaryWorkerFourWeekWorkDays?: number;
  hasComparableWorker?: boolean;
  employmentWeeks?: number;
  employmentContinuesThroughHoliday?: boolean;
}

export interface LaborPayValidationError {
  field: LaborPayInputField;
  code: LaborPayValidationCode;
}

export interface LaborPayResult {
  policyYear: LaborPayPolicyYear;
  isEligible: boolean;
  eligibilityBasisHours: number;
  weeklyHolidayHours: number;
  effectiveWorkDays: number;
  weeklyHolidayPay: number;
  baseWeeklyPay: number;
  weeklyPayIncludingHoliday: number;
  monthlyEstimate: number | null;
  isBelowMinimumWage: boolean;
  reasons: string[];
  warnings: string[];
  calculationMode: LaborPayMode;
  requiresManualReview: boolean;
  appliedFormula: string;
}

export type LaborPayResponse =
  | { success: true; data: LaborPayResult }
  | { success: false; errors: LaborPayValidationError[] };

export function roundToWon(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

export function roundToHours(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateLaborPayInput(
  input: Partial<LaborPayInput> | Record<string, unknown>,
): LaborPayValidationError[] {
  const errors: LaborPayValidationError[] = [];

  if (input.policyYear !== undefined && input.policyYear !== 2026 && input.policyYear !== 2027) {
    errors.push({ field: "policyYear", code: "INVALID_NUMBER" });
  }

  function requireNumber(
    field: "hourlyWage" | "weeklyScheduledHours" | "weeklyActualHours",
  ) {
    const value = input[field];

    if (typeof value === "undefined" || value === null) {
      errors.push({ field, code: "REQUIRED" });
      return undefined;
    }

    if (!isFiniteNumber(value)) {
      errors.push({ field, code: "INVALID_NUMBER" });
      return undefined;
    }

    return value;
  }

  const hourlyWage = requireNumber("hourlyWage");
  const weeklyScheduledHours = requireNumber("weeklyScheduledHours");
  const weeklyActualHours = requireNumber("weeklyActualHours");

  if (isFiniteNumber(hourlyWage) && hourlyWage <= 0) {
    errors.push({ field: "hourlyWage", code: "MUST_BE_POSITIVE" });
  } else if (isFiniteNumber(hourlyWage) && hourlyWage > MAX_HOURLY_WAGE) {
    errors.push({ field: "hourlyWage", code: "AMOUNT_OUT_OF_RANGE" });
  }

  if (isFiniteNumber(weeklyScheduledHours)) {
    if (weeklyScheduledHours <= 0) {
      errors.push({
        field: "weeklyScheduledHours",
        code: "MUST_BE_POSITIVE",
      });
    } else if (weeklyScheduledHours > MAX_WEEKLY_SCHEDULED_HOURS) {
      errors.push({
        field: "weeklyScheduledHours",
        code: "HOURS_OUT_OF_RANGE",
      });
    }
  }

  if (isFiniteNumber(weeklyActualHours)) {
    if (weeklyActualHours < 0) {
      errors.push({ field: "weeklyActualHours", code: "MUST_BE_NON_NEGATIVE" });
    } else if (weeklyActualHours > 168) {
      errors.push({ field: "weeklyActualHours", code: "HOURS_OUT_OF_RANGE" });
    }
  }

  if (typeof input.isFullAttendance !== "boolean") {
    errors.push({ field: "isFullAttendance", code: "MUST_BE_BOOLEAN" });
  }

  if (input.mode === "detailed") {
    const fourWeekHours = input.fourWeekScheduledHours;
    const comparatorDays = input.ordinaryWorkerFourWeekWorkDays;
    if (!isFiniteNumber(fourWeekHours) || fourWeekHours <= 0 || fourWeekHours > 160) {
      errors.push({ field: "fourWeekScheduledHours", code: "HOURS_OUT_OF_RANGE" });
    }
    if (!isFiniteNumber(comparatorDays) || comparatorDays < 1 || comparatorDays > 28) {
      errors.push({ field: "ordinaryWorkerFourWeekWorkDays", code: "WORK_DAYS_OUT_OF_RANGE" });
    }
    if (typeof input.hasComparableWorker !== "boolean") {
      errors.push({ field: "ordinaryWorkerFourWeekWorkDays", code: "MUST_BE_BOOLEAN" });
    }
    if (!isFiniteNumber(input.employmentWeeks) || input.employmentWeeks <= 0 || input.employmentWeeks > 52) {
      errors.push({ field: "fourWeekScheduledHours", code: "HOURS_OUT_OF_RANGE" });
    }
  }

  const averageWeeklyScheduledHours = input.averageWeeklyScheduledHours;
  if (
    typeof averageWeeklyScheduledHours !== "undefined" &&
    averageWeeklyScheduledHours !== null
  ) {
    if (!isFiniteNumber(averageWeeklyScheduledHours)) {
      errors.push({
        field: "averageWeeklyScheduledHours",
        code: "INVALID_NUMBER",
      });
    } else if (averageWeeklyScheduledHours < 0) {
      errors.push({
        field: "averageWeeklyScheduledHours",
        code: "MUST_BE_NON_NEGATIVE",
      });
    } else if (averageWeeklyScheduledHours > MAX_WEEKLY_SCHEDULED_HOURS) {
      errors.push({
        field: "averageWeeklyScheduledHours",
        code: "HOURS_OUT_OF_RANGE",
      });
    }
  }

  const weeklyWorkDays = input.weeklyWorkDays;
  if (input.mode !== "detailed") {
    if (typeof weeklyWorkDays === "undefined" || weeklyWorkDays === null) {
      errors.push({ field: "weeklyWorkDays", code: "REQUIRED" });
    } else if (!isFiniteNumber(weeklyWorkDays)) {
      errors.push({ field: "weeklyWorkDays", code: "INVALID_NUMBER" });
    } else if (weeklyWorkDays < 1 || weeklyWorkDays > 7) {
      errors.push({ field: "weeklyWorkDays", code: "WORK_DAYS_OUT_OF_RANGE" });
    } else if (isFiniteNumber(weeklyScheduledHours) && weeklyScheduledHours / weeklyWorkDays > MAX_DAILY_SCHEDULED_HOURS) {
      errors.push({ field: "weeklyScheduledHours", code: "DAILY_SCHEDULED_HOURS_EXCEED_STANDARD_LIMIT" });
    }
  }

  return errors;
}

export function calculateLaborPay(input: LaborPayInput): LaborPayResponse {
  const errors = validateLaborPayInput(input);

  if (errors.length > 0) {
    return { success: false, errors };
  }

  const mode = input.mode ?? "quick";
  const eligibilityBasisHours =
    mode === "detailed" && typeof input.fourWeekScheduledHours === "number"
      ? input.fourWeekScheduledHours / 4
      : typeof input.averageWeeklyScheduledHours === "number"
      ? input.averageWeeklyScheduledHours
      : input.weeklyScheduledHours;
  const reasons: string[] = [];
  const warnings: string[] = [];
  const policyYear = input.policyYear ?? 2026;
  const minimumHourlyWage = LABOR_PAY_POLICIES[policyYear].minimumHourlyWage;
  const isBelowMinimumWage = input.hourlyWage < minimumHourlyWage;

  if (eligibilityBasisHours < WEEKLY_ELIGIBILITY_HOURS) {
    reasons.push("4주 평균 또는 1주 소정근로시간이 15시간 미만입니다.");
  }

  if (!input.isFullAttendance) {
    reasons.push("소정근로일을 개근하지 않은 주로 입력되었습니다.");
  }

  if (isBelowMinimumWage) {
    warnings.push(
      `입력한 시급이 ${policyYear}년 최저임금 ${minimumHourlyWage.toLocaleString("ko-KR")}원보다 낮습니다. 실제 적용 여부는 근로계약과 법정 기준을 확인해 주세요.`,
    );
  }

  const unsupported = mode === "detailed" &&
    (!input.hasComparableWorker || input.employmentWeeks! < 4 || input.employmentContinuesThroughHoliday === false);
  if (mode === "detailed" && !input.hasComparableWorker) {
    warnings.push("비교 가능한 통상근로자가 없는 경우의 산정은 지원하지 않습니다. 고용노동부에 확인하세요.");
  }
  if (mode === "detailed" && input.employmentWeeks! < 4) {
    warnings.push("근로기간이 4주 미만인 경우의 산정은 지원하지 않습니다. 고용노동부에 확인하세요.");
  }
  if (mode === "detailed" && input.employmentContinuesThroughHoliday === false) {
    warnings.push("퇴사 주 및 근로관계 종료 시점은 이 계산기에서 판정하지 않습니다. 고용노동부에 확인하세요.");
  }
  const isEligible = reasons.length === 0 && !unsupported;
  const effectiveWorkDays = mode === "detailed"
    ? input.ordinaryWorkerFourWeekWorkDays! / 4
    : input.weeklyWorkDays;
  const calculatedHolidayHours = mode === "detailed"
    ? input.fourWeekScheduledHours! / input.ordinaryWorkerFourWeekWorkDays!
    : input.weeklyScheduledHours / effectiveWorkDays;
  const weeklyHolidayHours = isEligible
    ? roundToHours(calculatedHolidayHours)
    : 0;
  const weeklyHolidayPay = roundToWon(weeklyHolidayHours * input.hourlyWage);
  const baseWeeklyPay = roundToWon(input.weeklyActualHours * input.hourlyWage);
  const weeklyPayIncludingHoliday = baseWeeklyPay + weeklyHolidayPay;
  const monthlyEstimate = input.includeMonthlyEstimate
    ? roundToWon(input.hourlyWage * MONTHLY_STANDARD_HOURS)
    : null;

  return {
    success: true,
    data: {
      policyYear,
      isEligible,
      eligibilityBasisHours: roundToHours(eligibilityBasisHours),
      weeklyHolidayHours,
      effectiveWorkDays,
      weeklyHolidayPay,
      baseWeeklyPay,
      weeklyPayIncludingHoliday,
      monthlyEstimate,
      isBelowMinimumWage,
      reasons,
      warnings,
      calculationMode: mode,
      requiresManualReview: unsupported,
      appliedFormula: mode === "detailed"
        ? "4주간 본인 소정근로시간 ÷ 통상근로자의 같은 기간 총 소정근로일수"
        : `1주 소정근로시간 ÷ 통상근로자 기준 주 소정근로일 수(${input.weeklyWorkDays}일 가정)`,
    },
  };
}
