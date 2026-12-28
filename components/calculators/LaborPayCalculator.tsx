"use client";

import {
  type ChangeEvent,
  type FormEvent,
  useRef,
  useState,
} from "react";
import {
  calculateLaborPay,
  MAX_DAILY_SCHEDULED_HOURS,
  MAX_WEEKLY_SCHEDULED_HOURS,
  MAX_HOURLY_WAGE,
  type LaborPayInput,
  type LaborPayInputField,
  type LaborPayResult,
  type LaborPayValidationError,
} from "@/lib/calculators/labor-pay/laborPay";
import {
  buildLaborPayResultText,
  formatLaborPayHours,
  formatLaborPayWon,
  initialLaborPayInput,
  parseLaborPayInput,
  type LaborPayRawInputs,
} from "./laborPayClientUtils";
import { CalculatorLayout } from "@/components/ui/CalculatorLayout";
import { CalculatorPanel } from "@/components/ui/CalculatorPanel";
import { FieldShell } from "@/components/ui/FieldShell";
import styles from "./LaborPayCalculator.module.css";
import { LABOR_PAY_POLICIES } from "@/lib/calculators/labor-pay/policy";
import { useLaborPayYear } from "./LaborPayYearProvider";

interface FieldDefinition {
  name: Exclude<LaborPayInputField, "isFullAttendance" | "policyYear">;
  label: string;
  unit: "원" | "시간" | "일" | "주";
  helper?: string;
}

const fields: FieldDefinition[] = [
  { name: "hourlyWage", label: "시급", unit: "원" },
  {
    name: "weeklyScheduledHours",
    label: "1주 소정근로시간",
    unit: "시간",
    helper:
      "일반적인 근로기준법 제50조 기준 근무형태만 안내합니다. 1주 40시간 이하, 1일 평균 8시간 이하로 입력해 주세요.",
  },
  { name: "weeklyActualHours", label: "1주 실제 근로시간", unit: "시간" },
  {
    name: "averageWeeklyScheduledHours",
    label: "4주 평균 주 소정근로시간 (선택)",
    unit: "시간",
    helper: "비워두면 1주 소정근로시간으로 판정합니다.",
  },
  {
    name: "weeklyWorkDays",
    label: "통상근로자 기준 주 근로일 수",
    unit: "일",
    helper:
      "간편 계산은 통상근로자가 주 5일 근무한다고 가정합니다. 실제 근로일 수가 달라도 이 값을 통상근로자의 주 근무일 수로 입력하세요.",
  },
  { name: "fourWeekScheduledHours", label: "4주간 본인 총 소정근로시간 (상세)", unit: "시간", helper: "불규칙 일정이면 계약상 4주 총 시간을 입력하세요." },
  { name: "ordinaryWorkerFourWeekWorkDays", label: "통상근로자 4주 총 소정근로일 수 (상세)", unit: "일", helper: "주 5일이면 20일, 주 6일이면 24일입니다." },
  { name: "employmentWeeks", label: "근로기간 (주, 상세)", unit: "주", helper: "4주 미만은 현재 근거로 계산하지 않습니다." },
];

const labels: Record<LaborPayInputField, string> = {
  policyYear: "적용 연도",
  hourlyWage: "시급",
  weeklyScheduledHours: "1주 소정근로시간",
  weeklyActualHours: "실제 근로시간",
  isFullAttendance: "소정근로일 개근 여부",
  averageWeeklyScheduledHours: "4주 평균 주 소정근로시간",
  weeklyWorkDays: "통상근로자 기준 주 근로일 수",
  fourWeekScheduledHours: "4주간 본인 총 소정근로시간",
  ordinaryWorkerFourWeekWorkDays: "통상근로자 4주 총 소정근로일 수",
  employmentWeeks: "근로기간",
};

function getErrorMessage(error: LaborPayValidationError) {
  const label = labels[error.field];

  switch (error.code) {
    case "REQUIRED":
    case "INVALID_NUMBER":
      return `${label} 값을 숫자로 입력해 주세요.`;
    case "MUST_BE_POSITIVE":
      return `${label}은 0보다 큰 값으로 입력해 주세요.`;
    case "MUST_BE_NON_NEGATIVE":
      return `${label}은 0 이상으로 입력해 주세요.`;
    case "AMOUNT_OUT_OF_RANGE":
      return `${label}은 ${MAX_HOURLY_WAGE.toLocaleString("ko-KR")}원 이하로 입력해 주세요.`;
    case "HOURS_OUT_OF_RANGE":
      return error.field === "weeklyScheduledHours"
        ? `${label}은 ${MAX_WEEKLY_SCHEDULED_HOURS}시간 이하로 입력해 주세요.`
        : `${label}은 168시간 이하로 입력해 주세요.`;
    case "DAILY_SCHEDULED_HOURS_EXCEED_STANDARD_LIMIT":
      return `1일 평균 소정근로시간은 ${MAX_DAILY_SCHEDULED_HOURS}시간 이하로 입력해 주세요. 탄력적·교대제 등 특수 근무형태는 이 계산기의 안내 범위에 포함되지 않습니다.`;
    case "WORK_DAYS_OUT_OF_RANGE":
      return "통상근로자 기준 주 근로일 수는 1일부터 7일 사이로 입력해 주세요.";
    case "MUST_BE_BOOLEAN":
      return "소정근로일 개근 여부를 선택해 주세요.";
  }
}

export function LaborPayCalculator() {
  const { year, selectYear } = useLaborPayYear();
  const policy = LABOR_PAY_POLICIES[year];
  const [rawInput, setInput] = useState<LaborPayRawInputs>(initialLaborPayInput);
  const [isCustomWage, setIsCustomWage] = useState(false);
  const input = {
    ...rawInput,
    policyYear: year,
    hourlyWage: isCustomWage ? rawInput.hourlyWage : String(policy.minimumHourlyWage),
  };
  const [errors, setErrors] = useState<LaborPayValidationError[]>([]);
  const [result, setResult] = useState<LaborPayResult | null>(null);
  const [calculatedInput, setCalculatedInput] = useState<LaborPayInput | null>(
    null,
  );
  const [hasInputChanged, setIsResultStale] = useState(false);
  const isResultStale = hasInputChanged || (result !== null && result.policyYear !== year);
  const [actionMessage, setActionMessage] = useState("");
  const inputRefs = useRef<Partial<Record<LaborPayInputField, HTMLInputElement>>>(
    {},
  );

  const errorsByField = errors.reduce<
    Partial<Record<LaborPayInputField, LaborPayValidationError[]>>
  >((grouped, error) => {
    grouped[error.field] = [...(grouped[error.field] ?? []), error];
    return grouped;
  }, {});

  function markStale() {
    setErrors([]);
    setActionMessage("");

    if (result) {
      setIsResultStale(true);
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget.name as keyof LaborPayRawInputs;
    if (field === "hourlyWage") setIsCustomWage(true);
    const value =
      event.currentTarget.type === "checkbox"
        ? event.currentTarget.checked
        : event.currentTarget.value;

    setInput((current) => ({ ...current, [field]: value }));
    markStale();
  }

  function handleAttendanceChange(value: "true" | "false") {
    setInput((current) => ({ ...current, isFullAttendance: value }));
    markStale();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = parseLaborPayInput(input);
    const response = calculateLaborPay(parsed as LaborPayInput);

    if (!response.success) {
      setErrors(response.errors);
      setResult(null);
      setCalculatedInput(null);
      setIsResultStale(false);

      const firstError = response.errors[0];
      if (firstError) {
        inputRefs.current[firstError.field]?.focus();
      }

      return;
    }

    setErrors([]);
    setResult(response.data);
    setCalculatedInput(parsed as LaborPayInput);
    setIsResultStale(false);
  }

  function handleReset() {
    setInput(initialLaborPayInput);
    setIsCustomWage(false);
    setErrors([]);
    setResult(null);
    setCalculatedInput(null);
    setIsResultStale(false);
    setActionMessage("");
  }

  async function handleCopy() {
    if (!result || !calculatedInput || isResultStale) {
      return;
    }

    const text = buildLaborPayResultText(calculatedInput, result);

    try {
      await navigator.clipboard.writeText(text);
      setActionMessage("계산 결과를 복사했습니다.");
    } catch {
      setActionMessage(
        "클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.",
      );
    }
  }

  async function handleShare() {
    if (!result || !calculatedInput || isResultStale) {
      return;
    }

    const text = buildLaborPayResultText(calculatedInput, result);

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "주휴수당 계산 결과", text });
        setActionMessage("공유 창을 열었습니다.");
        return;
      } catch {
        // Fallback to clipboard below.
      }
    }

    await handleCopy();
  }

  return (
    <CalculatorLayout className={styles.calculator}>
      <CalculatorPanel as="form" className={styles.formCard} onSubmit={handleSubmit} noValidate>
        <div className={styles.cardHeading}>
          <div>
            <p className={styles.step}>Step 1</p>
            <h2>근무 조건 입력</h2>
          </div>
          <p>소수 시간 입력이 가능합니다.</p>
        </div>

        <fieldset className={styles.yearField}>
          <legend className={styles.fieldLegend}>적용 연도</legend>
          <div className={styles.segmented}>
            {([2026, 2027] as const).map((value) => (
              <button key={value} type="button" aria-pressed={year === value}
                className={`${styles.segmentButton} ${year === value ? styles.segmentButtonActive : ""}`}
                onClick={() => { selectYear(value); markStale(); }}>
                {value}년
              </button>
            ))}
          </div>
          <p className={styles.helper}>{year}년 최저임금 {formatLaborPayWon(policy.minimumHourlyWage)} · {year}년 1월 1일부터 적용</p>
        </fieldset>

        <div className={styles.segmented} role="group" aria-label="계산 방식">
          <button type="button" className={`${styles.segmentButton} ${input.mode === "quick" ? styles.segmentButtonActive : ""}`} aria-pressed={input.mode === "quick"} onClick={() => { setInput((v) => ({ ...v, mode: "quick" })); markStale(); }}>간편 계산 (주 5일 가정)</button>
          <button type="button" className={`${styles.segmentButton} ${input.mode === "detailed" ? styles.segmentButtonActive : ""}`} aria-pressed={input.mode === "detailed"} onClick={() => { setInput((v) => ({ ...v, mode: "detailed" })); markStale(); }}>상세 계산 (4주 기준)</button>
        </div>

        <div className={styles.fieldGrid}>
          {fields.map(({ name, label, unit, helper }) => {
            if (name === "fourWeekScheduledHours" || name === "ordinaryWorkerFourWeekWorkDays" || name === "employmentWeeks") {
              if (input.mode !== "detailed") return null;
            } else if (input.mode === "detailed" && name === "weeklyWorkDays") return null;
            const fieldErrors = errorsByField[name] ?? [];
            const errorId = `${name}-error`;

            return (
              <div className={styles.field} key={name}>
                <label htmlFor={name}>{label}</label>
                <FieldShell className={styles.inputShell} invalid={fieldErrors.length > 0}>
                  <input
                    ref={(node) => {
                      if (node) {
                        inputRefs.current[name] = node;
                      }
                    }}
                    id={name}
                    name={name}
                    inputMode="decimal"
                    value={input[name]}
                    onChange={handleInputChange}
                    aria-invalid={fieldErrors.length > 0}
                    aria-describedby={
                      fieldErrors.length > 0 ? errorId : undefined
                    }
                  />
                  <span>{unit}</span>
                </FieldShell>
                {name === "hourlyWage" ? (
                  <button
                    className={styles.smallButton}
                    type="button"
                    onClick={() => {
                      setIsCustomWage(false);
                      setInput((current) => ({
                        ...current,
                        hourlyWage: String(policy.minimumHourlyWage),
                      }));
                      markStale();
                    }}
                  >
                    {year} 최저임금 적용
                  </button>
                ) : null}
                {helper ? <p className={styles.helper}>{helper}</p> : null}
                {fieldErrors.map((error) => (
                  <p
                    className={styles.fieldError}
                    id={errorId}
                    key={error.code}
                    role="alert"
                  >
                    {getErrorMessage(error)}
                  </p>
                ))}
              </div>
            );
          })}

          <fieldset className={`${styles.field} ${styles.fieldFull}`}>
            <legend className={styles.fieldLegend}>소정근로일 개근 여부</legend>
            <div className={styles.segmented}>
              <button
                className={`${styles.segmentButton} ${
                  input.isFullAttendance === "true"
                    ? styles.segmentButtonActive
                    : ""
                }`}
                type="button"
                onClick={() => handleAttendanceChange("true")}
                aria-pressed={input.isFullAttendance === "true"}
              >
                개근
              </button>
              <button
                className={`${styles.segmentButton} ${
                  input.isFullAttendance === "false"
                    ? styles.segmentButtonActive
                    : ""
                }`}
                type="button"
                onClick={() => handleAttendanceChange("false")}
                aria-pressed={input.isFullAttendance === "false"}
              >
                개근 아님
              </button>
            </div>
            {(errorsByField.isFullAttendance ?? []).map((error) => (
              <p
                className={styles.fieldError}
                key={error.code}
                role="alert"
              >
                {getErrorMessage(error)}
              </p>
            ))}
          </fieldset>

          {input.mode === "detailed" ? <fieldset className={`${styles.field} ${styles.fieldFull}`}>
            <legend className={styles.fieldLegend}>비교 가능한 통상근로자</legend>
            <div className={styles.segmented}>
              <button type="button" className={`${styles.segmentButton} ${input.hasComparableWorker ? styles.segmentButtonActive : ""}`} aria-pressed={input.hasComparableWorker} onClick={() => setInput((v) => ({ ...v, hasComparableWorker: true }))}>있음</button>
              <button type="button" className={`${styles.segmentButton} ${!input.hasComparableWorker ? styles.segmentButtonActive : ""}`} aria-pressed={!input.hasComparableWorker} onClick={() => setInput((v) => ({ ...v, hasComparableWorker: false }))}>없음</button>
            </div>
            <label className={styles.checkboxRow}><input type="checkbox" checked={input.employmentContinuesThroughHoliday} onChange={(e) => setInput((v) => ({ ...v, employmentContinuesThroughHoliday: e.target.checked }))} /> 산정 대상 주의 주휴일 시점까지 근로관계 유지</label>
          </fieldset> : null}

          <label className={`${styles.checkboxRow} ${styles.fieldFull}`}>
            <input
              name="includeMonthlyEstimate"
              type="checkbox"
              checked={input.includeMonthlyEstimate}
              onChange={handleInputChange}
            />
            월 환산 표시
          </label>
        </div>

        <div className={styles.actions}>
          <button className={styles.calculateButton} type="submit">
            주휴수당 계산하기
          </button>
          <button
            className={styles.resetButton}
            type="button"
            onClick={handleReset}
          >
            다시 계산
          </button>
        </div>
      </CalculatorPanel>

      <CalculatorPanel
        as="section"
        className={styles.resultCard}
        aria-label="주휴수당 계산 결과"
        aria-live="polite"
      >
        <div className={styles.cardHeading}>
          <div>
            <p className={styles.step}>Step 2</p>
            <h2>결과 요약</h2>
          </div>
          <p>기본 근로임금과 주휴수당을 합산한 예상 주급</p>
        </div>

        <div className={styles.resultLive}>
          {!result ? (
            <div className={styles.emptyResult}>
              <span aria-hidden="true">₩</span>
              <p>근무 조건을 입력하고 계산하면 결과가 표시됩니다.</p>
            </div>
          ) : (
            <div>
              {isResultStale ? (
                <p className={styles.staleNotice}>
                  입력값이 바뀌었습니다. 다시 계산하면 최신 결과로 갱신됩니다.
                </p>
              ) : null}

              {result.warnings.map((warning) => (
                <p className={styles.warning} key={warning}>
                  {warning}
                </p>
              ))}

              <div className={styles.primaryResult}>
                <span
                  className={`${styles.status} ${
                    result.isEligible ? styles.eligible : styles.ineligible
                  }`}
                >
                  {result.requiresManualReview ? "추가 확인 필요" : result.isEligible ? "지급 요건 충족 가능" : "지급 요건 미충족"}
                </span>
                <p>예상 주휴수당</p>
                <strong>{result.requiresManualReview ? "산정 불가" : formatLaborPayWon(result.weeklyHolidayPay)}</strong>
              </div>

              <dl className={styles.resultList}>
                <div><dt>계산 적용 연도</dt><dd>{result.policyYear}년</dd></div>
                <div>
                  <dt>예상 주휴시간</dt>
                  <dd>{result.requiresManualReview ? "산정 불가" : formatLaborPayHours(result.weeklyHolidayHours)}</dd>
                </div>
                <div>
                  <dt>기본 근로임금</dt>
                  <dd>{formatLaborPayWon(result.baseWeeklyPay)}</dd>
                </div>
                <div>
                  <dt>예상 주급 (주휴 포함)</dt>
                  <dd>{result.requiresManualReview ? "기본 근로임금만 표시" : formatLaborPayWon(result.weeklyPayIncludingHoliday)}</dd>
                </div>
              <div>
                <dt>판정 기준 시간</dt>
                <dd>{formatLaborPayHours(result.eligibilityBasisHours)}</dd>
              </div>
              <div>
                <dt>적용 소정근로일 수</dt>
                  <dd>{result.calculationMode === "detailed" ? `${input.ordinaryWorkerFourWeekWorkDays}일 / 4주` : `${result.effectiveWorkDays}일 / 주`}</dd>
              </div>
                {result.monthlyEstimate !== null ? (
                  <div>
                    <dt>참고용 월 환산액</dt>
                    <dd>{formatLaborPayWon(result.monthlyEstimate)}</dd>
                  </div>
                ) : null}
              </dl>

              {result.reasons.length > 0 ? (
                <ul className={styles.reasonList}>
                  {result.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              ) : null}

              <dl className={styles.detailList} aria-label="상세 계산 내역">
                <div>
                  <dt>주휴시간 계산식</dt>
                  <dd>
                    {result.appliedFormula}
                  </dd>
                </div>
                <div>
                  <dt>주휴수당 계산식</dt>
                  <dd>주휴시간 × 시급</dd>
                </div>
              </dl>

              <div className={styles.resultActions}>
                <button
                  className={styles.textButton}
                  type="button"
                  onClick={handleCopy}
                  disabled={isResultStale}
                >
                  결과 복사
                </button>
                <button
                  className={styles.textButton}
                  type="button"
                  onClick={handleShare}
                  disabled={isResultStale}
                >
                  공유
                </button>
              </div>
              {actionMessage ? (
                <p className={styles.actionMessage}>{actionMessage}</p>
              ) : null}
            </div>
          )}
        </div>
      </CalculatorPanel>
    </CalculatorLayout>
  );
}
