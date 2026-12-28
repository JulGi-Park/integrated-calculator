/** Session-only budget comparison. Does not calculate salary, tax or insurance. */
export interface SalaryTimeInput {
  monthlyNet: number;
  workMinutes: number;
  fixedCosts: number;
  monthlySavingsGoal: number;
  spendingA: number;
  spendingB: number;
  totalSavingsGoal?: number | null;
}
export type SalaryTimeField = Exclude<keyof SalaryTimeInput, "monthlyNet">;
export const salaryTimeFields: SalaryTimeField[] = [
  "workMinutes", "fixedCosts", "monthlySavingsGoal", "spendingA", "spendingB", "totalSavingsGoal",
];
export type SalaryTimeRaw = Record<SalaryTimeField, string>;
export interface SalaryTimeError { field: keyof SalaryTimeInput; message: string }
export interface SalaryTimeAlternative {
  remaining: number;
  targetBalance: number;
  neededReduction: number;
  spendingMinutes: number;
  goalMonths: number | null;
}
export interface SalaryTimeResult {
  hourlyEquivalent: number;
  fixedCostMinutes: number;
  monthlySavingsGoalMinutes: number;
  a: SalaryTimeAlternative;
  b: SalaryTimeAlternative;
  differenceFromBToA: { amount: number; minutes: number };
}
type Response<T> = { success: true; data: T } | { success: false; errors: SalaryTimeError[] };
const amountLimit = 1_000_000_000;
function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}
function validate(field: keyof SalaryTimeInput, value: unknown): SalaryTimeError | null {
  if (field === "totalSavingsGoal" && (value === null || value === undefined)) return null;
  const minimum = field === "monthlyNet" || field === "workMinutes" ? 1 : 0;
  const maximum = field === "workMinutes" ? 44_640 : amountLimit;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum
    ? null : { field, message: `${minimum.toLocaleString("ko-KR")}~${maximum.toLocaleString("ko-KR")} 범위의 정수를 입력해 주세요.` };
}
function ceilRatio(numerator: bigint, denominator: bigint): number {
  return Number((numerator + denominator - BigInt(1)) / denominator);
}
export function calculateSalaryTime(input: unknown): Response<SalaryTimeResult> {
  const record = isRecord(input) ? input : {};
  const errors = (["monthlyNet", ...salaryTimeFields] as (keyof SalaryTimeInput)[])
    .map(field => validate(field, record[field])).filter((error): error is SalaryTimeError => error !== null);
  if (errors.length) return { success: false, errors };
  const { monthlyNet, workMinutes, fixedCosts, monthlySavingsGoal, spendingA, spendingB, totalSavingsGoal } = record as unknown as SalaryTimeInput;
  const timeFor = (amount: number) => ceilRatio(BigInt(amount) * BigInt(workMinutes), BigInt(monthlyNet));
  function alternative(spending: number): SalaryTimeAlternative {
    const remaining = monthlyNet - fixedCosts - spending;
    const targetBalance = remaining - monthlySavingsGoal;
    return {
      remaining, targetBalance, neededReduction: Math.max(0, -targetBalance), spendingMinutes: timeFor(spending),
      goalMonths: totalSavingsGoal && remaining > 0 ? ceilRatio(BigInt(totalSavingsGoal), BigInt(remaining)) : null,
    };
  }
  return { success: true, data: {
    // Display only. Money is never derived from a rounded rate or rounded time.
    hourlyEquivalent: monthlyNet * 60 / workMinutes,
    fixedCostMinutes: timeFor(fixedCosts), monthlySavingsGoalMinutes: timeFor(monthlySavingsGoal),
    a: alternative(spendingA), b: alternative(spendingB),
    differenceFromBToA: { amount: spendingA - spendingB, minutes: timeFor(Math.abs(spendingA - spendingB)) },
  } };
}
export function parseSalaryTimeForm(input: unknown): Response<Omit<SalaryTimeInput, "monthlyNet">> {
  const record = isRecord(input) ? input : {};
  const data: Record<string, number | null> = {};
  const errors: SalaryTimeError[] = [];
  for (const field of salaryTimeFields) {
    const raw = record[field];
    if (field === "totalSavingsGoal" && raw === "") { data[field] = null; continue; }
    if (typeof raw !== "string" || !/^(?:\d+|[1-9]\d{0,2}(?:,\d{3})+)$/.test(raw.trim())) {
      errors.push({ field, message: "원 또는 분 단위 정수를 입력해 주세요. 소수·지수 표기는 사용할 수 없어요." });
      continue;
    }
    const value = Number(raw.replaceAll(",", ""));
    const error = validate(field, value);
    if (error) errors.push(error); else data[field] = value;
  }
  return errors.length ? { success: false, errors } : { success: true, data: data as unknown as Omit<SalaryTimeInput, "monthlyNet"> };
}
