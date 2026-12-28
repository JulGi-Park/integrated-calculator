"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getDefaultLaborPayYear, LABOR_PAY_POLICIES, type LaborPayPolicyYear } from "@/lib/calculators/labor-pay/policy";

const LaborPayYearContext = createContext<{
  year: LaborPayPolicyYear;
  selectYear: (year: LaborPayPolicyYear) => void;
} | null>(null);

export function LaborPayYearProvider({ children }: { children: ReactNode }) {
  // 정적 HTML과 최초 hydration은 같은 값으로 시작합니다.
  const [year, setYear] = useState<LaborPayPolicyYear>(2026);
  const explicitlySelected = useRef(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (active && !explicitlySelected.current) setYear(getDefaultLaborPayYear());
      clearTimeout(timer);
      const remaining = Date.parse(LABOR_PAY_POLICIES[2027].effectiveFrom) - Date.now();
      if (active && remaining > 0) timer = setTimeout(refresh, Math.min(remaining, 2_147_483_647));
    };
    queueMicrotask(refresh);
    // 장시간 열어 둔 화면과 절전 복귀 화면에서도 시행일을 확인합니다.
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  function selectYear(next: LaborPayPolicyYear) {
    explicitlySelected.current = true;
    setYear(next);
  }

  return <LaborPayYearContext.Provider value={{ year, selectYear }}>{children}</LaborPayYearContext.Provider>;
}

export function useLaborPayYear() {
  const context = useContext(LaborPayYearContext);
  if (!context) throw new Error("LaborPayYearProvider is required.");
  return context;
}
