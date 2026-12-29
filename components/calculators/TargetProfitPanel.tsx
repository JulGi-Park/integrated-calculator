"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { parseTargetProfit, searchTargetProfit, type TargetProfitResult, type TargetProfitPoint } from "@/lib/calculators/seller-margin/targetProfit";
import { type SellerMarginRawInputs, formatSellerMarginWon } from "./sellerMarginClientUtils";
import styles from "./TargetProfitPanel.module.css";

const zeroCheck = { goal: "0", cap: "1" };

function PricePoint({ label, row }: { label: string; row: TargetProfitPoint }) {
  return (
    <div className={styles.point}>
      <p className={styles.pointLabel}>{label}</p>
      <strong>{formatSellerMarginWon(row.price)}</strong>
      <p className={row.passes ? styles.pass : styles.fail}>{row.passes ? "목표 달성" : "목표 미달"}</p>
      <dl>
        <div><dt>예상 순이익</dt><dd>{formatSellerMarginWon(row.result.estimatedNetProfit)}</dd></div>
        <div><dt>표시 순이익률</dt><dd>{row.result.netProfitMarginRate.toFixed(2)}%</dd></div>
        <div><dt>플랫폼 수수료</dt><dd>{formatSellerMarginWon(row.result.platformFee)}</dd></div>
        <div><dt>결제 수수료</dt><dd>{formatSellerMarginWon(row.result.paymentFee)}</dd></div>
      </dl>
    </div>
  );
}

export function TargetProfitPanel({ source }: { source: SellerMarginRawInputs }) {
  const id = useId();
  const supported = parseTargetProfit(source, zeroCheck.goal, zeroCheck.cap);
  const [goal, setGoal] = useState("");
  const [cap, setCap] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ examined: 0, cap: 0 });
  const [result, setResult] = useState<TargetProfitResult | null>(null);
  const [notice, setNotice] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => { controller.current?.abort(); controller.current = null; }, []);

  function invalidate() {
    controller.current?.abort();
    controller.current = null;
    setRunning(false);
    setResult(null);
    setProgress({ examined: 0, cap: 0 });
    setNotice("");
  }
  function cancel() {
    invalidate();
    setNotice("탐색을 취소했어요.");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    invalidate();
    const parsed = parseTargetProfit(source, goal, cap);
    if (!parsed.ok) { setNotice(parsed.message); return; }
    const current = new AbortController();
    controller.current = current;
    setRunning(true);
    setProgress({ examined: 0, cap: parsed.data.cap });
    try {
      const searched = await searchTargetProfit(parsed.data, {
        signal: current.signal,
        onProgress: examined => {
          if (controller.current === current && !current.signal.aborted) setProgress({ examined, cap: parsed.data.cap });
        },
      });
      if (controller.current !== current || current.signal.aborted) return;
      setResult(searched);
    } catch {
      if (controller.current === current && !current.signal.aborted) setNotice("탐색을 완료하지 못했어요. 입력 조건을 확인해 주세요.");
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setRunning(false);
      }
    }
  }
  return (
    <section aria-labelledby={id + "-title"} className={styles.panel}>
      <h2 id={id + "-title"}>목표 수익 방어판</h2>
      <p>위 주문의 원가·판매자 배송비·배분 광고비·기타 비용과 두 수수료율로 목표에 도달하는 판매가를 확인해요.</p>
      {!supported.ok ? <p className={styles.notice}>{supported.message}</p> : <>
        <p className={styles.help}>세전 예상값 · 1개 주문, 판매자 할인과 고객 배송비는 0원. 결제금액은 판매가와 같습니다. 목표와 탐색 상한은 저장하거나 전송하지 않아요.</p>
        <form onSubmit={submit} noValidate>
          <div className={styles.fields}>
            <div className={styles.field}><label htmlFor={id + "-goal"}>목표 순이익률</label>
              <span className={styles.inputWrap}><input id={id + "-goal"} type="text" inputMode="decimal" value={goal} autoComplete="off" onChange={event => { invalidate(); setGoal(event.target.value); }} required /><span aria-hidden="true">%</span></span>
            </div>
            <div className={styles.field}><label htmlFor={id + "-cap"}>탐색할 판매가 상한</label>
              <span className={styles.inputWrap}><input id={id + "-cap"} type="text" inputMode="numeric" value={cap} autoComplete="off" onChange={event => { invalidate(); setCap(event.target.value); }} required /><span aria-hidden="true">원</span></span>
            </div>
          </div>
          <p className={styles.help}>목표 0~100%(소수 둘째 자리까지), 탐색 상한 1~100,000원. 1원부터 순서대로 기존 계산기로 검증합니다.</p>
          <div className={styles.actions}>
            <button type="submit" disabled={running}>목표 판매가 찾기</button>
            {running && <button type="button" onClick={cancel}>탐색 취소</button>}
          </div>
        </form>
        {running && <div className={styles.progress}>
          <progress aria-label="탐색 진행률" max={progress.cap || 1} value={progress.examined} />
          <p>{progress.examined.toLocaleString("ko-KR")} / {progress.cap.toLocaleString("ko-KR")}원 확인 중</p>
        </div>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {result?.status === "invalid" && <p className={styles.notice} role="alert">{result.message}</p>}
        {result?.status === "cancelled" && <p className={styles.notice} role="status">탐색을 취소했어요.</p>}
        {result?.status === "not-found" && <p className={styles.notice} role="status"><strong>입력한 상한 내 목표 미달</strong><br />1~{formatSellerMarginWon(result.examined)} 순서대로 검증했어요. 다른 금액에서의 결과를 보장하지 않아요.</p>}
        {result?.status === "found" && <div className={styles.result} aria-live="polite">
          <p>입력한 상한에서 1원부터 {formatSellerMarginWon(result.examined)}까지 확인한 최초 달성 가격입니다.</p>
          <div className={styles.points}>
            {result.previous && <PricePoint label="직전 가격" row={result.previous} />}
            <PricePoint label="검증된 최소 가격" row={result.minimum} />
            {result.next && <PricePoint label="다음 가격" row={result.next} />}
          </div>
          <p className={styles.help}>판정은 순이익 원값 ÷ 결제금액과 목표를 정수 곱으로 정확히 비교해요. 표시 비율이 20.00%라도 정확히 달성하지 못하면 미달입니다. 두 수수료 반올림이 동시에 증가하면 다음 가격이 미달할 수 있어요. 탐색 범위 밖의 이웃은 표시하지 않아요.</p>
        </div>}
        <p className={styles.help}>부가세·소득세·반품·환불·쿠폰 분담과 실제 플랫폼별 요율은 자동 적용하지 않아요. 가격 권유나 수익 보장이 아닙니다.</p>
      </>}
    </section>
  );
}
