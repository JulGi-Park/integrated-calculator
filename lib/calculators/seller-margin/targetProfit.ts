import {
  calculateSellerMargin,
  SELLER_MARGIN_SERVICE_LIMITS,
  type SellerMarginInput,
  type SellerMarginInputField,
  type SellerMarginResult,
} from "./seller-margin";

export const TARGET_PROFIT_MAX_PRICE = 100_000;
const MAX_CHUNK_SIZE = 250;
const MAX_CHUNK_MS = 8;
type Raw = Record<SellerMarginInputField, string>;
export type TargetProfitInput = { order: SellerMarginInput; targetBps: number; cap: number };
type Parsed = { ok: true; data: TargetProfitInput } | { ok: false; message: string };
export interface TargetProfitPoint {
  price: number;
  result: SellerMarginResult;
  passes: boolean;
}
export type TargetProfitResult =
  | { status: "found"; examined: number; minimum: TargetProfitPoint; previous: TargetProfitPoint | null; next: TargetProfitPoint | null }
  | { status: "not-found"; examined: number }
  | { status: "cancelled"; examined: number }
  | { status: "invalid"; examined: number; message: string };

type SearchOptions = { signal?: AbortSignal; onProgress?: (examined: number) => void };
const amountKeys = ["unitPrice", "quantity", "sellerDiscount", "customerShippingFee", "unitProductCost", "sellerShippingCost", "allocatedAdCost", "otherCost"] as const;

/** Strict decimal input only. Integer points above the approved search cap are never inspected. */
const readInteger = (raw: string, max: number): number | null => {
  if (typeof raw !== "string" || !/^\d{1,12}$/u.test(raw)) return null;
  const amount = Number(raw);
  return Number.isSafeInteger(amount) && amount <= max ? amount : null;
};
function readBps(raw: string): number | null {
  if (typeof raw !== "string" || !/^\d{1,3}(?:\.\d{1,2})?$/u.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const bps = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return bps <= 10_000 ? bps : null;
}

export function parseTargetProfit(raw: Raw, target: string, upperLimit: string): Parsed {
  const values = {} as Record<(typeof amountKeys)[number], number>;
  for (const key of amountKeys) {
    const max = key === "quantity" ? SELLER_MARGIN_SERVICE_LIMITS.maximumQuantity : SELLER_MARGIN_SERVICE_LIMITS.maximumAmount;
    const value = readInteger(raw[key], max);
    if (value === null) return { ok: false, message: "위 판매 조건의 금액과 수량을 지수·소수·쉼표 없이 정수로 입력하고 다시 계산해 주세요." };
    values[key] = value;
  }
  if (values.quantity !== 1 || values.sellerDiscount !== 0 || values.customerShippingFee !== 0) {
    return { ok: false, message: "1개 주문, 판매자 할인·고객 배송비 0원 조건에서만 탐색할 수 있어요." };
  }
  if (values.unitPrice === 0) return { ok: false, message: "위 주문의 판매단가는 1원 이상이어야 해요." };
  const platformBps = readBps(raw.platformFeeRate);
  const paymentBps = readBps(raw.paymentFeeRate);
  if (platformBps === null || paymentBps === null) return { ok: false, message: "두 수수료율은 각각 0~100%, 소수 둘째 자리까지만 입력할 수 있어요." };
  const targetBps = readBps(target);
  if (targetBps === null) return { ok: false, message: "목표 순이익률은 0~100%, 소수 둘째 자리까지만 입력해 주세요." };
  const cap = readInteger(upperLimit, TARGET_PROFIT_MAX_PRICE);
  if (cap === null || cap < 1) return { ok: false, message: "탐색 상한은 1~100,000원 정수로 입력해 주세요." };
  return { ok: true, data: { order: { ...values, platformFeeRate: platformBps / 100, paymentFeeRate: paymentBps / 100 }, targetBps, cap } };
}

function point(input: TargetProfitInput, price: number): TargetProfitPoint | null {
  const response = calculateSellerMargin({ ...input.order, unitPrice: price });
  if (!response.success) return null;
  const result = response.data;
  if (!Number.isSafeInteger(result.paymentAmount) || result.paymentAmount <= 0 || !Number.isSafeInteger(result.estimatedNetProfit)) return null;
  // Compare exact integer products, never the two-decimal display rate.
  const passes = BigInt(result.estimatedNetProfit) * BigInt(10_000) >= BigInt(result.paymentAmount) * BigInt(input.targetBps);
  return { price, result, passes };
}

const yieldToBrowser = () => new Promise<void>(resolve => setTimeout(resolve, 0));

/** Inspect the whole prefix 1..first pass, not a binary/continuous search. */
export async function searchTargetProfit(input: TargetProfitInput, options: SearchOptions = {}): Promise<TargetProfitResult> {
  if (!Number.isSafeInteger(input.cap) || input.cap < 1 || input.cap > TARGET_PROFIT_MAX_PRICE ||
      !Number.isSafeInteger(input.targetBps) || input.targetBps < 0 || input.targetBps > 10_000 ||
      input.order.quantity !== 1 || input.order.sellerDiscount !== 0 || input.order.customerShippingFee !== 0) {
    return { status: "invalid", examined: 0, message: "탐색 조건을 다시 확인해 주세요." };
  }
  let examined = 0;
  let previous: TargetProfitPoint | null = null;
  while (examined < input.cap) {
    if (options.signal?.aborted) return { status: "cancelled", examined };
    const start = performance.now();
    let chunk = 0;
    while (examined < input.cap && chunk < MAX_CHUNK_SIZE) {
      if (options.signal?.aborted) return { status: "cancelled", examined };
      const candidate = point(input, examined + 1);
      if (candidate === null) return { status: "invalid", examined, message: "기존 주문 계산으로 확인할 수 없는 입력값이에요." };
      examined += 1;
      chunk += 1;
      if (candidate.passes) {
        options.onProgress?.(examined);
        if (options.signal?.aborted) return { status: "cancelled", examined };
        const next = examined < input.cap ? point(input, examined + 1) : null;
        if (examined < input.cap && next === null) return { status: "invalid", examined, message: "이웃 가격을 정확하게 확인할 수 없어요." };
        return { status: "found", examined, minimum: candidate, previous, next };
      }
      previous = candidate;
      if (performance.now() - start >= MAX_CHUNK_MS) break;
    }
    options.onProgress?.(examined);
    if (options.signal?.aborted) return { status: "cancelled", examined };
    if (examined < input.cap) await yieldToBrowser();
  }
  return { status: "not-found", examined };
}

