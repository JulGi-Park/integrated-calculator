"use client";

import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { calculateAveragePrice } from "@/lib/calculators/average-price/average-price";
import { ResultDecisionLayer } from "./ResultDecisionLayer";
import type {
  AveragePriceInput,
  AveragePriceInputField,
  AveragePriceResult,
  AveragePriceValidationError,
} from "@/lib/calculators/average-price/types";
import {
  AVERAGE_PRICE_STORAGE_KEY,
  buildAveragePriceResultText,
  formatAveragePriceQuantity,
  formatAveragePriceRate,
  formatAveragePriceWon,
  initialAveragePriceInput,
  parseAveragePriceStoredInputs,
  serializeAveragePriceInputs,
  type AveragePriceRawInputs,
} from "./averagePriceClientUtils";
import { CalculatorLayout } from "@/components/ui/CalculatorLayout";
import { CalculatorPanel } from "@/components/ui/CalculatorPanel";
import { FieldShell } from "@/components/ui/FieldShell";
import styles from "./AveragePriceCalculator.module.css";

interface FieldDefinition {
  name: keyof AveragePriceRawInputs;
  label: string;
  unit: "주/개" | "원";
  optional?: boolean;
  description?: string;
}

const baseFields: FieldDefinition[] = [
  {
    name: "currentQuantity",
    label: "현재 보유 수량",
    unit: "주/개",
    description: "소수 수량 입력 가능",
  },
  { name: "currentAveragePrice", label: "현재 평균 단가", unit: "원" },
  {
    name: "additionalQuantity",
    label: "추가 매수 수량",
    unit: "주/개",
    description: "코인·해외주식 소수 수량 가능",
  },
  { name: "additionalPrice", label: "추가 매수 단가", unit: "원" },
];

const scenarioAFields = baseFields.slice(2);
const holdingFields = baseFields.slice(0, 2);
const optionalFields: FieldDefinition[] = [
  {
    name: "targetPrice",
    label: "현재가",
    unit: "원",
    optional: true,
    description: "입력하면 각 평균단가까지 필요한 가격 변화율을 비교",
  },
];
const fields = [...holdingFields, ...scenarioAFields, ...optionalFields];

const labels = Object.fromEntries(
  [...baseFields, ...optionalFields].map(({ name, label }) => [name, label]),
) as Record<keyof AveragePriceRawInputs, string>;

function parseInput(input: AveragePriceRawInputs): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input)
      .filter(([field]) => !field.startsWith("scenarioB"))
      .map(([field, value]) => [
      field,
      value.trim() === "" ? undefined : Number(value),
    ]),
  );
}

function getErrorMessage(error: AveragePriceValidationError) {
  const label =
    error.field in labels
      ? labels[error.field as keyof AveragePriceRawInputs]
      : "입력값";

  switch (error.code) {
    case "INVALID_NUMBER":
      return `${label}은 숫자로 입력해 주세요.`;
    case "MUST_BE_POSITIVE":
      return `${label}은 0보다 큰 숫자로 입력해 주세요.`;
    case "TOO_LARGE":
      return `${label}이 너무 큽니다. 1조 이하의 값으로 입력해 주세요.`;
    case "NON_FINITE_RESULT":
      return error.message;
  }
}

function getResultStatus(result: AveragePriceResult) {
  if (result.averagePriceChangeRate < 0) {
    return { label: "평균단가 하락", tone: styles.profit };
  }

  if (result.averagePriceChangeRate > 0) {
    return { label: "평균단가 상승", tone: styles.loss };
  }

  return { label: "평균단가 동일", tone: styles.neutral };
}

export function AveragePriceCalculator() {
  const [input, setInput] = useState<AveragePriceRawInputs>(
    initialAveragePriceInput,
  );
  const [errors, setErrors] = useState<AveragePriceValidationError[]>([]);
  const [result, setResult] = useState<AveragePriceResult | null>(null);
  const [scenarioBResult, setScenarioBResult] =
    useState<AveragePriceResult | null>(null);
  const [scenarioBError, setScenarioBError] = useState("");
  const [calculatedInput, setCalculatedInput] =
    useState<AveragePriceInput | null>(null);
  const [isResultStale, setIsResultStale] = useState(false);
  const [isShareSupported, setIsShareSupported] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const hasRestoredInputs = useRef(false);
  const inputRefs = useRef<
    Partial<Record<AveragePriceInputField, HTMLInputElement>>
  >({});

  useEffect(() => {
    let isCancelled = false;

    queueMicrotask(() => {
      if (isCancelled) {
        return;
      }

      setIsShareSupported(typeof navigator.share === "function");

      try {
        const storedValue = window.localStorage.getItem(
          AVERAGE_PRICE_STORAGE_KEY,
        );

        if (storedValue !== null) {
          const restoredInput = parseAveragePriceStoredInputs(storedValue);

          if (restoredInput) {
            setInput(restoredInput);
          } else {
            window.localStorage.removeItem(AVERAGE_PRICE_STORAGE_KEY);
          }
        }
      } catch {
        // Storage is optional; calculation remains available.
      } finally {
        hasRestoredInputs.current = true;
      }
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  const errorsByField = errors.reduce<
    Partial<Record<AveragePriceInputField, AveragePriceValidationError[]>>
  >((grouped, error) => {
    if (error.field in initialAveragePriceInput) {
      const field = error.field as AveragePriceInputField;
      grouped[field] = [...(grouped[field] ?? []), error];
    }

    return grouped;
  }, {});

  const generalErrors = errors.filter(
    (error) => !(error.field in initialAveragePriceInput),
  );

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget.name as keyof AveragePriceRawInputs;
    const nextInput = { ...input, [field]: event.currentTarget.value };

    setInput(nextInput);
    setErrors([]);
    setScenarioBError("");
    setActionMessage("");

    if (result) {
      setIsResultStale(true);
    }

    if (hasRestoredInputs.current) {
      try {
        window.localStorage.setItem(
          AVERAGE_PRICE_STORAGE_KEY,
          serializeAveragePriceInputs(nextInput),
        );
      } catch {
        // Storage failure must not block input.
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedInput = parseInput(input);
    const response = calculateAveragePrice(parsedInput);
    const hasScenarioBQuantity = input.scenarioBQuantity.trim() !== "";
    const hasScenarioBPrice = input.scenarioBPrice.trim() !== "";

    if (hasScenarioBQuantity !== hasScenarioBPrice) {
      setScenarioBError("시나리오 B는 추가 매수 수량과 단가를 모두 입력해 주세요.");
      setScenarioBResult(null);
      return;
    }

    if (!response.success) {
      setErrors(response.errors);
      setResult(null);
      setScenarioBResult(null);
      setCalculatedInput(null);
      setIsResultStale(false);
      setActionMessage("");

      const firstInputError = response.errors.find(
        (error) => error.field in inputRefs.current,
      );

      if (firstInputError) {
        inputRefs.current[
          firstInputError.field as AveragePriceInputField
        ]?.focus();
      }

      return;
    }

    let nextScenarioBResult: AveragePriceResult | null = null;
    if (hasScenarioBQuantity && hasScenarioBPrice) {
      const scenarioBResponse = calculateAveragePrice({
        ...parsedInput,
        additionalQuantity: Number(input.scenarioBQuantity),
        additionalPrice: Number(input.scenarioBPrice),
      });

      if (!scenarioBResponse.success) {
        setScenarioBError(
          scenarioBResponse.errors.map(getErrorMessage).join(" "),
        );
        setScenarioBResult(null);
        setResult(null);
        setCalculatedInput(null);
        return;
      }

      nextScenarioBResult = scenarioBResponse.data;
    }

    setErrors([]);
    setScenarioBError("");
    setResult(response.data);
    setScenarioBResult(nextScenarioBResult);
    setCalculatedInput(parsedInput as unknown as AveragePriceInput);
    setIsResultStale(false);
    setActionMessage("");
  }

  function handleReset() {
    try {
      window.localStorage.removeItem(AVERAGE_PRICE_STORAGE_KEY);
    } catch {
      // Reset continues even if storage deletion is unavailable.
    }

    setInput(initialAveragePriceInput);
    setErrors([]);
    setResult(null);
    setScenarioBResult(null);
    setScenarioBError("");
    setCalculatedInput(null);
    setIsResultStale(false);
    setActionMessage("");
    inputRefs.current.currentQuantity?.focus();
  }

  async function copyWithFallback(text: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to the document-based copy attempt.
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();

    try {
      return typeof document.execCommand === "function"
        ? document.execCommand("copy")
        : false;
    } catch {
      return false;
    } finally {
      textarea.remove();
    }
  }

  function getCurrentResultText() {
    if (!result || !calculatedInput || isResultStale || errors.length > 0) {
      return null;
    }

    try {
      return buildAveragePriceResultText(calculatedInput, result);
    } catch {
      return null;
    }
  }

  async function handleCopy() {
    const text = getCurrentResultText();

    if (!text) {
      setActionMessage("최신 계산 결과가 없습니다. 다시 계산해 주세요.");
      return;
    }

    const copied = await copyWithFallback(text);
    setActionMessage(
      copied
        ? "계산 결과를 복사했습니다."
        : "결과를 복사하지 못했습니다. 브라우저 권한을 확인해 주세요.",
    );
  }

  async function handleShare() {
    const text = getCurrentResultText();

    if (!text) {
      setActionMessage("최신 계산 결과가 없습니다. 다시 계산해 주세요.");
      return;
    }

    if (typeof navigator.share !== "function") {
      const copied = await copyWithFallback(text);
      setActionMessage(
        copied
          ? "공유 기능을 지원하지 않아 결과를 복사했습니다."
          : "공유 기능을 지원하지 않습니다. 결과 복사를 다시 시도해 주세요.",
      );
      return;
    }

    try {
      const shareData: ShareData = {
        title: "물타기 계산 결과",
        text,
      };

      if (window.location.protocol === "http:" || window.location.protocol === "https:") {
        shareData.url = window.location.href;
      }

      await navigator.share(shareData);
      setActionMessage("계산 결과를 공유했습니다.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setActionMessage("공유가 취소되었습니다.");
      } else {
        setActionMessage("공유하지 못해 결과 복사를 이용해 주세요.");
      }
    }
  }

  const resultStatus = result ? getResultStatus(result) : null;

  return (
    <CalculatorLayout className={styles.calculator}>
      <CalculatorPanel as="form" className={styles.formCard} onSubmit={handleSubmit} noValidate>
        <div className={styles.cardHeading}>
          <div>
            <p className={styles.step}>01 · 입력</p>
            <h2>보유 수량과 추가 매수 조건</h2>
          </div>
          <p>원화 기준</p>
        </div>

        <div className={styles.fieldGrid}>
          {fields.map(({ name, label, unit, optional, description }) => {
            const fieldErrors = errorsByField[name as AveragePriceInputField] ?? [];
            const errorId = `${name}-error`;

            return (
              <div className={styles.field} key={name}>
                <label htmlFor={name}>
                  {label}
                  {optional ? " (선택)" : ""}
                </label>
                <FieldShell
                  className={`${styles.inputShell} ${
                    fieldErrors.length > 0 ? styles.inputShellError : ""
                  }`}
                  invalid={fieldErrors.length > 0}
                >
                  <input
                    ref={(element) => {
                      if (element) {
                        inputRefs.current[name as AveragePriceInputField] = element;
                      }
                    }}
                    id={name}
                    name={name}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={input[name]}
                    onChange={handleChange}
                    aria-invalid={fieldErrors.length > 0}
                    aria-describedby={
                      fieldErrors.length > 0 ? errorId : undefined
                    }
                  />
                  <span aria-hidden="true">{unit}</span>
                </FieldShell>
                {description && <small>{description}</small>}
                {fieldErrors.length > 0 && (
                  <p className={styles.fieldError} id={errorId}>
                    {fieldErrors.map(getErrorMessage).join(" ")}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <fieldset className={styles.scenarioFieldset}>
          <legend>시나리오 B (선택 비교)</legend>
          <p>다른 추가매수 조건을 직접 입력하면 시나리오 A와 나란히 비교합니다.</p>
          <div className={styles.fieldGrid}>
            <div className={styles.field}>
              <label htmlFor="scenarioBQuantity">추가 매수 수량</label>
              <FieldShell className={styles.inputShell}>
                <input
                  id="scenarioBQuantity"
                  name="scenarioBQuantity"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={input.scenarioBQuantity}
                  onChange={handleChange}
                />
                <span aria-hidden="true">주/개</span>
              </FieldShell>
            </div>
            <div className={styles.field}>
              <label htmlFor="scenarioBPrice">추가 매수 단가</label>
              <FieldShell className={styles.inputShell}>
                <input
                  id="scenarioBPrice"
                  name="scenarioBPrice"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={input.scenarioBPrice}
                  onChange={handleChange}
                />
                <span aria-hidden="true">원</span>
              </FieldShell>
            </div>
          </div>
          {scenarioBError && <p className={styles.fieldError}>{scenarioBError}</p>}
        </fieldset>

        {errors.length > 0 && (
          <div className={styles.errorSummary} role="alert">
            입력값을 확인해 주세요.
            {generalErrors.map((error) => (
              <span key={`${error.field}-${error.code}-${error.message}`}>
                {getErrorMessage(error)}
              </span>
            ))}
          </div>
        )}

        <p className={styles.calculationNotice}>
          수수료, 세금, 환율 등은 반영하지 않은 단순 계산값입니다.
        </p>

        <div className={styles.actions}>
          <button className={styles.calculateButton} type="submit">
            계산하기
          </button>
          <button
            className={styles.resetButton}
            type="button"
            onClick={handleReset}
          >
            초기화
          </button>
        </div>
      </CalculatorPanel>

      <CalculatorPanel as="section" className={styles.resultCard} aria-labelledby="result-heading">
        <div className={styles.cardHeading}>
          <div>
            <p className={styles.step}>02 · 결과</p>
            <h2 id="result-heading">추가매수 전후와 시나리오 비교</h2>
          </div>
        </div>

        <div className={styles.resultLive} aria-live="polite">
          {!result && errors.length === 0 && (
            <div className={styles.emptyResult}>
              <span aria-hidden="true">₩</span>
              <p>입력값을 입력한 후 계산해 주세요.</p>
            </div>
          )}

          {errors.length > 0 && (
            <div className={styles.emptyResult}>
              <span aria-hidden="true">!</span>
              <p>오류를 수정하면 결과를 확인할 수 있습니다.</p>
            </div>
          )}

          {result && resultStatus && (
            <div className={isResultStale ? styles.staleResult : undefined}>
              {isResultStale && (
                <p className={styles.staleNotice} role="status">
                  입력값이 변경되었습니다. 다시 계산해 주세요.
                </p>
              )}

              <div className={styles.primaryResult}>
                <span className={`${styles.status} ${resultStatus.tone}`}>
                  {resultStatus.label}
                </span>
                <p>신규 평균 단가</p>
                <strong>{formatAveragePriceWon(result.newAveragePrice)}</strong>
                <span>
                  총 보유 수량 {formatAveragePriceQuantity(result.totalQuantity)}
                </span>
              </div>

              <dl className={styles.resultList}>
                <div>
                  <dt>평균단가 변화</dt>
                  <dd>
                    {formatAveragePriceWon(result.averagePriceChangeAmount)}
                    {" · "}{formatAveragePriceRate(result.averagePriceChangeRate)}
                  </dd>
                </div>
                <div>
                  <dt>추가 투입금</dt>
                  <dd>{formatAveragePriceWon(result.additionalInvestmentAmount)}</dd>
                </div>
                <div>
                  <dt>총 원금 변화</dt>
                  <dd>+{formatAveragePriceWon(result.additionalInvestmentAmount)}</dd>
                </div>
                <div>
                  <dt>보유수량 변화</dt>
                  <dd>+{formatAveragePriceQuantity(calculatedInput?.additionalQuantity ?? 0)}</dd>
                </div>
                <div>
                  <dt>현재가 → 기존 평단 필요 변화율</dt>
                  <dd>
                    {result.existingBreakEvenChangeRate === null
                      ? "현재가 미입력"
                      : formatAveragePriceRate(result.existingBreakEvenChangeRate)}
                  </dd>
                </div>
                <div>
                  <dt>현재가 → 새 평단 필요 변화율</dt>
                  <dd>
                    {result.newBreakEvenChangeRate === null
                      ? "현재가 미입력"
                      : formatAveragePriceRate(result.newBreakEvenChangeRate)}
                  </dd>
                </div>
                <div>
                  <dt>현재가 기준 예상 평가금액</dt>
                  <dd>{result.expectedValuationAmount === null ? "현재가 미입력" : formatAveragePriceWon(result.expectedValuationAmount)}</dd>
                </div>
                <div>
                  <dt>현재가 기준 예상 손익</dt>
                  <dd>{result.expectedProfitLoss === null ? "현재가 미입력" : formatAveragePriceWon(result.expectedProfitLoss)}</dd>
                </div>
                <div>
                  <dt>현재가 기준 예상 수익률</dt>
                  <dd>{result.expectedProfitRate === null ? "현재가 미입력" : formatAveragePriceRate(result.expectedProfitRate)}</dd>
                </div>
              </dl>

              <h3 className={styles.subheading}>추가매수 전후</h3>
              <dl className={styles.detailList}>
                <div>
                  <dt>전: 수량 · 평단 · 총 원금</dt>
                  <dd>
                    {formatAveragePriceQuantity(calculatedInput?.currentQuantity ?? 0)} · {formatAveragePriceWon(calculatedInput?.currentAveragePrice ?? 0)} · {formatAveragePriceWon(result.existingInvestmentAmount)}
                  </dd>
                </div>
                <div>
                  <dt>후: 수량 · 평단 · 총 원금</dt>
                  <dd>
                    {formatAveragePriceQuantity(result.totalQuantity)} · {formatAveragePriceWon(result.newAveragePrice)} · {formatAveragePriceWon(result.totalInvestmentAmount)}
                  </dd>
                </div>
              </dl>

              {scenarioBResult && (
                <div className={styles.comparisonWrap}>
                  <h3 className={styles.subheading}>입력 순서 시나리오 비교</h3>
                  <table className={styles.comparisonTable}>
                    <thead>
                      <tr><th>항목</th><th>시나리오 A</th><th>시나리오 B</th></tr>
                    </thead>
                    <tbody>
                      <tr><th>추가 투입금</th><td>{formatAveragePriceWon(result.additionalInvestmentAmount)}</td><td>{formatAveragePriceWon(scenarioBResult.additionalInvestmentAmount)}</td></tr>
                      <tr><th>새 평균단가</th><td>{formatAveragePriceWon(result.newAveragePrice)}</td><td>{formatAveragePriceWon(scenarioBResult.newAveragePrice)}</td></tr>
                      <tr><th>평단 변화율</th><td>{formatAveragePriceRate(result.averagePriceChangeRate)}</td><td>{formatAveragePriceRate(scenarioBResult.averagePriceChangeRate)}</td></tr>
                      <tr><th>총 투입원금</th><td>{formatAveragePriceWon(result.totalInvestmentAmount)}</td><td>{formatAveragePriceWon(scenarioBResult.totalInvestmentAmount)}</td></tr>
                      <tr><th>현재가 → 새 평단</th><td>{result.newBreakEvenChangeRate === null ? "현재가 미입력" : formatAveragePriceRate(result.newBreakEvenChangeRate)}</td><td>{scenarioBResult.newBreakEvenChangeRate === null ? "현재가 미입력" : formatAveragePriceRate(scenarioBResult.newBreakEvenChangeRate)}</td></tr>
                    </tbody>
                  </table>
                </div>
              )}

              <ResultDecisionLayer
                meaning={`추가매수 후 평균매입단가는 ${formatAveragePriceRate(Math.abs(result.averagePriceChangeRate))} ${result.averagePriceChangeRate < 0 ? "낮아졌고" : result.averagePriceChangeRate > 0 ? "높아졌고" : "변하지 않았고"}, 총 투입원금은 ${formatAveragePriceWon(result.additionalInvestmentAmount)} 증가했습니다.`}
                appliedRules={[
                  "기존 총매입금액과 추가매입금액을 합산해 총 수량으로 나눴습니다.",
                  "시나리오는 사용자가 입력한 A, B 순서를 유지하며 좋음·나쁨 순위를 매기지 않습니다.",
                ]}
                drivers={[
                  `추가 매수 단가 ${formatAveragePriceWon(calculatedInput?.additionalPrice ?? 0)}`,
                  `추가 매수 수량 ${formatAveragePriceQuantity(calculatedInput?.additionalQuantity ?? 0)}`,
                ]}
                verificationHints={[
                  "현재 보유 수량과 평균매입단가를 거래 계좌에서 확인하세요.",
                  "현재가는 계속 변하므로 입력 시점과 실제 체결 가격을 구분하세요.",
                ]}
                differenceReasons={[
                  "거래 수수료, 세금, 환율과 체결 가격 차이는 포함하지 않았습니다.",
                  "이 비교는 투자 권유나 특정 추가매수 조건의 추천이 아닙니다.",
                ]}
              />

              {!isResultStale && calculatedInput && (
                <div className={styles.resultActions}>
                  <button type="button" onClick={handleCopy}>
                    결과 복사
                  </button>
                  <button type="button" onClick={handleShare}>
                    {isShareSupported ? "공유" : "공유 대체"}
                  </button>
                </div>
              )}

              <p className={styles.actionMessage} aria-live="polite">
                {actionMessage}
              </p>
            </div>
          )}
        </div>
      </CalculatorPanel>
    </CalculatorLayout>
  );
}
