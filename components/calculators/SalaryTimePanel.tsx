"use client";

import { type FormEvent, useId, useRef, useState } from "react";
import {
  calculateSalaryTime, parseSalaryTimeForm, salaryTimeFields,
  type SalaryTimeField, type SalaryTimeRaw, type SalaryTimeResult,
} from "@/lib/calculators/salary-time/salaryTime";
import { CalculatorPanel } from "@/components/ui/CalculatorPanel";
import { FieldShell } from "@/components/ui/FieldShell";
import styles from "./SalaryTimePanel.module.css";

const labels: Record<SalaryTimeField, string> = {
  workMinutes: "월 유급 근무시간 (분)", fixedCosts: "월 고정비", monthlySavingsGoal: "월 목표 저축액",
  spendingA: "월 선택지출 A", spendingB: "월 선택지출 B", totalSavingsGoal: "누적 저축 목표액 (선택)",
};
const help: Record<SalaryTimeField, string> = {
  workMinutes: "실제 유급시간을 분으로 입력하세요. 시간 × 60 + 분, 예: 160시간은 9,600분. 범위 1~44,640분.",
  fixedCosts: "월세·통신비 등 반복 지출의 합계예요. 여기에 포함한 항목을 선택지출에 다시 넣지 마세요.",
  monthlySavingsGoal: "한 달에 모으고 싶은 돈이에요. 고정비·선택지출과 분리해 입력하세요. 목표가 없으면 0원.",
  spendingA: "고정비·목표저축을 제외한 한 달 선택지출 전체 합계예요.",
  spendingB: "A와 서로 대체하는 지출 합계예요. A와 B를 합산하지 않아요.",
  totalSavingsGoal: "몇 개월이 필요한지 비교할 누적 목표예요. 월 목표저축액과 별개이며 빈칸·0은 목표 없음이에요.",
};
const emptyInputs = (): SalaryTimeRaw => ({ workMinutes: "", fixedCosts: "", monthlySavingsGoal: "", spendingA: "", spendingB: "", totalSavingsGoal: "" });
const won = (value: number) => `${value.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}원`;
function time(minutes: number): string {
  const hours = Math.floor(minutes / 60), remainder = minutes % 60;
  return hours ? `${hours.toLocaleString("ko-KR")}시간${remainder ? ` ${remainder}분` : ""}` : `${remainder}분`;
}
interface Props { monthlyNet: number; policyYear: number; sourceRevision: number; salaryStale: boolean }
export function SalaryTimePanel({ monthlyNet, policyYear, sourceRevision, salaryStale }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState<SalaryTimeRaw>(emptyInputs);
  const [errors, setErrors] = useState<Partial<Record<SalaryTimeField, string>>>({});
  const [comparison, setComparison] = useState<{ data: SalaryTimeResult; sourceRevision: number; workMinutes: number } | null>(null);
  const [notice, setNotice] = useState("");
  const refs = useRef<Partial<Record<SalaryTimeField, HTMLInputElement>>>({});
  const sourceChanged = comparison !== null && comparison.sourceRevision !== sourceRevision;
  const visible = !salaryStale && !sourceChanged ? comparison : null;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salaryStale) return;
    const parsed = parseSalaryTimeForm(raw);
    const response = parsed.success ? calculateSalaryTime({ monthlyNet, ...parsed.data }) : parsed;
    if (!response.success) {
      const next: Partial<Record<SalaryTimeField, string>> = {};
      for (const error of response.errors) if (error.field !== "monthlyNet") next[error.field] = error.message;
      setErrors(next); setComparison(null); setNotice("입력값을 확인해 주세요.");
      const first = salaryTimeFields.find(field => next[field]); if (first) refs.current[first]?.focus();
      return;
    }
    if (parsed.success) {
      setErrors({}); setNotice("");
      setComparison({ data: response.data, sourceRevision, workMinutes: parsed.data.workMinutes });
    }
  }
  return (
    <CalculatorPanel as="section" className={styles.panel} aria-labelledby={`${id}-title`}>
      <div className={styles.heading}>
        <div><h2 id={`${id}-title`}>월급의 시간표</h2><p>같은 월급으로 두 지출안과 저축 목표를 비교해 보세요.</p></div>
        <button type="button" className={styles.toggle} aria-expanded={open} aria-controls={`${id}-form`} onClick={() => setOpen(!open)}>{open ? "접기" : "예산과 시간 비교하기"}</button>
      </div>
      <p className={styles.source}>{`위 연봉 계산 결과: 월 예상 실수령액 ${won(monthlyNet)} · ${policyYear}년 정책 기준`}</p>
      {open && <div id={`${id}-form`}>
        <p className={styles.help}>통근·무급 휴식은 기본 제외하세요. 유급휴가·주휴 등의 포함 여부는 직접 정하고 매달 같은 기준으로 산정하세요. 입력한 예산은 이 페이지에서만 사용하며 저장·전송·복사·공유하지 않아요.</p>
        <form onSubmit={submit} noValidate>
          <fieldset disabled={salaryStale} className={styles.fields}>
            <legend className={styles.legend}>근무시간과 월 예산</legend>
            {salaryTimeFields.map(field => <div key={field} className={styles.field}>
              <label htmlFor={`${id}-${field}`}>{labels[field]}</label>
              <FieldShell invalid={Boolean(errors[field])} className={styles.inputShell}>
                <input id={`${id}-${field}`} name={field} type="text" inputMode="numeric" autoComplete="off"
                  ref={element => { refs.current[field] = element ?? undefined; }} value={raw[field]}
                  aria-invalid={Boolean(errors[field])} required={field !== "totalSavingsGoal"}
                  aria-describedby={`${id}-${field}-help${errors[field] ? ` ${id}-${field}-error` : ""}`}
                  onChange={event => { setRaw({ ...raw, [field]: event.currentTarget.value }); setErrors({}); setComparison(null); setNotice("예산 입력이 변경됐어요. 다시 비교해 주세요."); }} />
                <span aria-hidden="true">{field === "workMinutes" ? "분" : "원"}</span>
              </FieldShell>
              <p id={`${id}-${field}-help`} className={styles.help}>{help[field]}{field !== "workMinutes" && " 최대 10억원."}</p>
              {errors[field] && <p id={`${id}-${field}-error`} className={styles.error}>{errors[field]}</p>}
            </div>)}
          </fieldset>
          {salaryStale ? <p className={styles.notice} role="status">연봉 입력이 변경됐어요. 위에서 실수령액을 다시 계산해 주세요.</p>
            : sourceChanged ? <p className={styles.notice} role="status">급여가 재계산됐어요. 예산 입력은 유지했으니 새 실수령액으로 다시 비교해 주세요.</p>
              : notice && <p className={styles.notice} role={Object.keys(errors).length ? "alert" : "status"}>{notice}</p>}
          <div className={styles.actions}>
            <button type="submit" disabled={salaryStale} className={styles.calculate}>월간 예산 비교하기</button>
            <button type="button" className={styles.reset} onClick={() => { setRaw(emptyInputs()); setErrors({}); setComparison(null); setNotice(""); refs.current.workMinutes?.focus(); }}>예산 입력 지우기</button>
          </div>
        </form>
        {visible && <div className={styles.results} aria-live="polite">
          <p>{`${time(visible.workMinutes)} 기준 · 시간당 대응 금액 약 ${won(visible.data.hourlyEquivalent)}`}</p>
          <p className={styles.help}>{`고정비 대응시간 ${time(visible.data.fixedCostMinutes)} · 월 목표저축 대응시간 ${time(visible.data.monthlySavingsGoalMinutes)}`}</p>
          <div className={styles.alternatives}>
            {(["a", "b"] as const).map(key => { const data = visible.data[key]; const label = key.toUpperCase(); return <section key={key} className={styles.alternative} aria-label={`선택지 ${label} 결과`}>
              <h3>선택지 {label}</h3>
              <p className={styles.balance}>{data.targetBalance > 0 ? "목표저축 후 여유" : data.targetBalance < 0 ? "목표저축에 부족" : "목표저축과 균형"} <strong>{won(Math.abs(data.targetBalance))}</strong></p>
              <dl>
                <div><dt>{data.remaining < 0 ? "월 예산 부족액" : "월 저축 가능액"}</dt><dd>{won(Math.abs(data.remaining))}</dd></div>
                <div><dt>필요한 지출 절감액</dt><dd>{won(data.neededReduction)}</dd></div>
                <div><dt>선택지출 대응시간</dt><dd>{time(data.spendingMinutes)}</dd></div>
                {data.goalMonths !== null && <div><dt>누적 저축 목표까지</dt><dd>{data.goalMonths.toLocaleString("ko-KR")}개월</dd></div>}
              </dl>
            </section>; })}
          </div>
          <p className={styles.difference}>{visible.data.differenceFromBToA.amount === 0 ? "B → A: 선택지출 차이 없음 · 0분" : `B → A: 선택지출 ${won(Math.abs(visible.data.differenceFromBToA.amount))} ${visible.data.differenceFromBToA.amount > 0 ? "증가" : "감소"} · 기준 시간 ${time(visible.data.differenceFromBToA.minutes)}`}</p>
          <p className={styles.help}>대응시간은 월급에 대한 금액의 비율이에요. 실제 근로·출근시간 감소나 추가 소득을 의미하지 않아요. 항목별 분 단위 올림으로 표시시간 합이 독립 총시간과 다를 수 있어요. 기간은 저축 가능액을 매달 전액 모으고 월수입·지출이 같다는 가정이며 이자·수익률·물가 변동은 반영하지 않아요.</p>
        </div>}
        <details className={styles.example}><summary>계산 방법과 가상 예시</summary>
          <p>대응시간 = 금액 × 월 유급 근무분 ÷ 월 예상 실수령액(분 단위 올림). 저축 가능액 = 실수령액 − 고정비 − 해당 선택지출. 목표저축 후 차액 = 저축 가능액 − 월 목표저축액.</p>
          <p>누적 목표까지 기간 = 누적 저축 목표액 ÷ 월 저축 가능액(개월 단위 올림). 목표액이 없거나 저축 가능액이 0원 이하이면 기간을 표시하지 않아요.</p>
          <p>월 240만원·160시간, 고정비 160만원·목표저축 40만원일 때 선택지출 A 55만원은 15만원 부족, B 40만원은 균형이에요. 누적 목표 200만원이면 A 8개월, B 5개월이에요.</p>
          <p>고정비 안의 월세 60만원은 40시간, 통신비 6만원은 4시간에 대응해요. 설명용 항목이므로 고정비에 다시 더하지 않아요. 선택지출이 12만원인 대안은 8시간에 대응해요.</p>
        </details>
      </div>}
    </CalculatorPanel>
  );
}
