export type LaborPayPolicyYear = 2026 | 2027;

export const LABOR_PAY_POLICIES = {
  2026: {
    minimumHourlyWage: 10_320,
    effectiveFrom: "2026-01-01T00:00:00+09:00",
  },
  2027: {
    minimumHourlyWage: 10_700,
    effectiveFrom: "2027-01-01T00:00:00+09:00",
  },
} as const;

export function getDefaultLaborPayYear(now = new Date()): LaborPayPolicyYear {
  return now.getTime() >= Date.parse(LABOR_PAY_POLICIES[2027].effectiveFrom)
    ? 2027
    : 2026;
}
