import assert from "node:assert/strict";
import test from "node:test";
import { calculateLaborPay } from "../lib/calculators/labor-pay/laborPay.ts";
import { initialLaborPayInput, parseLaborPayInput, buildLaborPayResultText } from "../components/calculators/laborPayClientUtils.ts";

const input = {
  hourlyWage: 10_320, weeklyScheduledHours: 21, weeklyActualHours: 21,
  weeklyWorkDays: 5, isFullAttendance: true, includeMonthlyEstimate: true,
};

test("2027 시급 미만 경고는 선택한 정책 연도로 판단한다", () => {
  const result = calculateLaborPay({ ...input, policyYear: 2027 });
  assert.equal(result.success, true);
  assert.equal(result.data.isBelowMinimumWage, true);
  assert.match(result.data.warnings.join(" "), /2027년 최저임금 10,700원/);
});

test("지원하지 않는 연도는 2026으로 조용히 대체하지 않는다", () => {
  const result = calculateLaborPay({ ...input, policyYear: 2028 });
  assert.equal(result.success, false);
  assert.ok(result.errors.some((error) => error.field === "policyYear"));
});

test("한국 시간 2027 시행 직전과 직후에 기본 연도가 전환된다", async () => {
  const { getDefaultLaborPayYear } = await import("../lib/calculators/labor-pay/policy.ts");
  assert.equal(getDefaultLaborPayYear(new Date("2026-12-31T14:59:59.999Z")), 2026);
  assert.equal(getDefaultLaborPayYear(new Date("2026-12-31T15:00:00.000Z")), 2027);
  assert.equal(getDefaultLaborPayYear(new Date("2027-01-01T00:00:00-08:00")), 2027);
});

for (const [policyYear, hourlyWage, pay, monthly] of [[2026, 10320, 43344, 2156880], [2027, 10700, 44940, 2236300]]) {
  test(`${policyYear} 21시간 주휴와 월209시간 및 공유 연도가 일치한다`, () => {
    const parsed = parseLaborPayInput({ ...initialLaborPayInput, policyYear, hourlyWage: String(hourlyWage), weeklyScheduledHours: "21", weeklyActualHours: "21", isFullAttendance: "true", includeMonthlyEstimate: true });
    assert.equal(parsed.policyYear, policyYear);
    const result = calculateLaborPay(parsed);
    assert.equal(result.success, true);
    assert.equal(result.data.policyYear, policyYear);
    assert.equal(result.data.weeklyHolidayPay, pay);
    assert.equal(result.data.monthlyEstimate, monthly);
    assert.match(buildLaborPayResultText(parsed, result.data), new RegExp(`적용 연도: ${policyYear}년`));
  });

  test(`${policyYear} 15시간 직전·경계·결근·상세모드를 보존한다`, () => {
    for (const [hours, attendance, expected] of [[14.999, true, 0], [15, true, hourlyWage * 3], [21, false, 0]]) {
      const response = calculateLaborPay({ ...input, policyYear, hourlyWage, weeklyScheduledHours: hours, isFullAttendance: attendance });
      assert.equal(response.success, true);
      assert.equal(response.data.weeklyHolidayPay, expected);
    }
    const detailed = calculateLaborPay({ ...input, policyYear, hourlyWage, mode: "detailed", fourWeekScheduledHours: 84, ordinaryWorkerFourWeekWorkDays: 20, hasComparableWorker: true, employmentWeeks: 4, employmentContinuesThroughHoliday: true });
    assert.equal(detailed.success, true);
    assert.equal(detailed.data.weeklyHolidayPay, pay);
  });
}

test("연도 없는 기존 입력과 공유 호출은 2026으로 호환된다", () => {
  const parsed = parseLaborPayInput(initialLaborPayInput);
  const result = calculateLaborPay(input);
  assert.equal(parsed.policyYear, 2026);
  assert.equal(result.success, true);
  assert.equal(result.data.policyYear, 2026);
  assert.match(buildLaborPayResultText(input, result.data), /적용 연도: 2026년/);
});
