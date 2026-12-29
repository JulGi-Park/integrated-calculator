import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { metadata } from "../app/calculators/savings/page.tsx";
import {
  calculateSavings,
  GENERAL_INCOME_TAX_RATE,
  GENERAL_TOTAL_TAX_RATE,
  LOCAL_INCOME_TAX_RATE_ON_INCOME_TAX,
  MAX_SAVINGS_AMOUNT,
  validateSavingsInput,
} from "../lib/calculators/savings/savings.ts";

test("예금·적금 계산기는 전용 OG/Twitter 이미지를 사용한다", () => {
  const image = "https://gyesanbox.kr/og/savings.png";
  const png = readFileSync("public/og/savings.png");
  assert.equal(metadata.openGraph.url, "https://gyesanbox.kr/calculators/savings/");
  assert.deepEqual(metadata.openGraph.images, [{ url: image, width: 1200, height: 630, alt: metadata.title }]);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.twitter.images, [image]);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

const baseInput = {
  productType: "deposit",
  amount: 10_000_000,
  termMonths: 12,
  annualInterestRate: 4,
  taxType: "general",
  interestType: "simple",
};

function assertSuccess(response) {
  assert.equal(response.success, true);
  return response.data;
}

function assertHasError(response, field, code) {
  assert.equal(response.success, false);
  assert.ok(
    response.errors.some(
      (error) => error.field === field && error.code === code,
    ),
    `${field} 필드에 ${code} 오류가 있어야 합니다.`,
  );
}

test("예금의 원금, 세전 이자, 세금, 세후 만기 수령액을 계산한다", () => {
  const data = assertSuccess(calculateSavings(baseInput));

  assert.deepEqual(data, {
    productType: "deposit",
    principalTotal: 10_000_000,
    grossInterest: 400_000,
    incomeTax: 56_000,
    localIncomeTax: 5_600,
    totalTax: 61_600,
    netInterest: 338_400,
    maturityAmount: 10_338_400,
    appliedTaxRate: GENERAL_TOTAL_TAX_RATE,
    appliedIncomeTaxRate: GENERAL_INCOME_TAX_RATE,
    appliedLocalIncomeTaxRate: LOCAL_INCOME_TAX_RATE_ON_INCOME_TAX,
    termMonths: 12,
    annualInterestRate: 4,
    depositAmount: 10_000_000,
    monthlyPayment: undefined,
    interestType: "simple",
    taxType: "general",
    installmentInterestMonthSum: undefined,
    resultType: "savings",
    summaryMessageKey: "maturityAmountEstimated",
  });
});

test("정기적금은 기간 합산식을 반영해 세전 이자를 계산한다", () => {
  const data = assertSuccess(
    calculateSavings({
      ...baseInput,
      productType: "installment",
      amount: 300_000,
      termMonths: 12,
      annualInterestRate: 4,
    }),
  );

  assert.equal(data.principalTotal, 3_600_000);
  assert.equal(data.installmentInterestMonthSum, 78);
  assert.equal(data.grossInterest, 78_000);
  assert.equal(data.incomeTax, 10_920);
  assert.equal(data.localIncomeTax, 1_092);
  assert.equal(data.totalTax, 12_012);
  assert.equal(data.netInterest, 65_988);
  assert.equal(data.maturityAmount, 3_665_988);
  assert.equal(data.monthlyPayment, 300_000);
});

test("비과세는 세금을 0원으로 계산한다", () => {
  const data = assertSuccess(
    calculateSavings({ ...baseInput, taxType: "taxFree" }),
  );

  assert.equal(data.incomeTax, 0);
  assert.equal(data.localIncomeTax, 0);
  assert.equal(data.totalTax, 0);
  assert.equal(data.netInterest, 400_000);
  assert.equal(data.maturityAmount, 10_400_000);
  assert.equal(data.appliedTaxRate, 0);
});

test("기간 1개월 예금과 적금을 정상 계산한다", () => {
  const deposit = assertSuccess(
    calculateSavings({ ...baseInput, termMonths: 1 }),
  );
  const installment = assertSuccess(
    calculateSavings({
      ...baseInput,
      productType: "installment",
      amount: 100_000,
      termMonths: 1,
    }),
  );

  assert.equal(deposit.grossInterest, 33_333);
  assert.equal(installment.grossInterest, 333);
  assert.equal(installment.installmentInterestMonthSum, 1);
});

test("연 이율 0%는 이자를 0원으로 계산한다", () => {
  const data = assertSuccess(
    calculateSavings({ ...baseInput, annualInterestRate: 0 }),
  );

  assert.equal(data.grossInterest, 0);
  assert.equal(data.totalTax, 0);
  assert.equal(data.maturityAmount, data.principalTotal);
});

test("원 단위 반올림을 일관되게 적용한다", () => {
  const data = assertSuccess(
    calculateSavings({
      ...baseInput,
      amount: 123_456,
      termMonths: 7,
      annualInterestRate: 3.33,
    }),
  );

  assert.equal(data.grossInterest, 2398);
  assert.equal(data.incomeTax, 336);
  assert.equal(data.localIncomeTax, 34);
  assert.equal(data.totalTax, 370);
  assert.equal(data.netInterest, 2028);
});

test("금액 0원과 음수 금액을 거부한다", () => {
  assertHasError(
    calculateSavings({ ...baseInput, amount: 0 }),
    "amount",
    "MUST_BE_POSITIVE",
  );
  assertHasError(
    calculateSavings({ ...baseInput, amount: -1 }),
    "amount",
    "MUST_BE_POSITIVE",
  );
});

test("금액은 원 단위 정수와 서비스 최대 범위를 검증한다", () => {
  assert.equal(
    validateSavingsInput({ ...baseInput, amount: MAX_SAVINGS_AMOUNT }).length,
    0,
  );
  assertHasError(
    calculateSavings({ ...baseInput, amount: 1000.5 }),
    "amount",
    "MUST_BE_INTEGER",
  );
  assertHasError(
    calculateSavings({ ...baseInput, amount: Number.MAX_SAFE_INTEGER + 1 }),
    "amount",
    "MUST_BE_SAFE_INTEGER",
  );
  assertHasError(
    calculateSavings({ ...baseInput, amount: MAX_SAVINGS_AMOUNT + 1 }),
    "amount",
    "AMOUNT_TOO_LARGE",
  );
});

test("숫자가 아닌 값과 NaN, Infinity를 거부한다", () => {
  assertHasError(
    calculateSavings({ ...baseInput, amount: "1000" }),
    "amount",
    "INVALID_NUMBER",
  );

  for (const invalidValue of [Number.NaN, Infinity, -Infinity]) {
    assertHasError(
      calculateSavings({ ...baseInput, annualInterestRate: invalidValue }),
      "annualInterestRate",
      "INVALID_NUMBER",
    );
  }
});

test("기간 경계값을 검증한다", () => {
  assert.equal(validateSavingsInput({ ...baseInput, termMonths: 600 }).length, 0);
  assertHasError(
    calculateSavings({ ...baseInput, termMonths: 0 }),
    "termMonths",
    "MUST_BE_POSITIVE",
  );
  assertHasError(
    calculateSavings({ ...baseInput, termMonths: 12.5 }),
    "termMonths",
    "MUST_BE_INTEGER",
  );
  assertHasError(
    calculateSavings({ ...baseInput, termMonths: Number.MAX_SAFE_INTEGER + 1 }),
    "termMonths",
    "MUST_BE_SAFE_INTEGER",
  );
  assertHasError(
    calculateSavings({ ...baseInput, termMonths: 601 }),
    "termMonths",
    "TERM_TOO_LARGE",
  );
});

test("연 이율 경계값을 검증한다", () => {
  assertHasError(
    calculateSavings({ ...baseInput, annualInterestRate: -0.01 }),
    "annualInterestRate",
    "MUST_BE_NON_NEGATIVE",
  );
  assertHasError(
    calculateSavings({ ...baseInput, annualInterestRate: 100 }),
    "annualInterestRate",
    "RATE_TOO_LARGE",
  );
});

test("지원하지 않는 상품, 과세, 이자 방식을 거부한다", () => {
  assertHasError(
    calculateSavings({ ...baseInput, productType: "free" }),
    "productType",
    "INVALID_PRODUCT_TYPE",
  );
  assertHasError(
    calculateSavings({ ...baseInput, taxType: "custom" }),
    "taxType",
    "INVALID_TAX_TYPE",
  );
  assertHasError(
    calculateSavings({ ...baseInput, interestType: "compound" }),
    "interestType",
    "INVALID_INTEREST_TYPE",
  );
});

test("계산 함수는 입력 객체를 변경하지 않는다", () => {
  const input = { ...baseInput };
  const snapshot = structuredClone(input);

  calculateSavings(input);

  assert.deepEqual(input, snapshot);
});

test("예금 적금 엔진은 React와 브라우저 API에 의존하지 않는다", () => {
  const source = readFileSync(
    new URL("../lib/calculators/savings/savings.ts", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /\b(?:React|window|document|navigator|localStorage)\b/,
  );
});

// R21 P2b: only gross interest is corrected; tax stages and output schema stay unchanged.
test("deposit exact half-won boundary and unchanged tax/maturity stages", () => {
  for (const [amount, grossInterest, netInterest, maturityAmount] of [
    [100624,3300,2792,103416], [100625,3301,2793,103418], [100626,3301,2793,103419],
  ]) {
    for (const taxType of ["general","taxFree"]) {
      const input = {...baseInput, amount, annualInterestRate: 3.28, taxType};
      const result = assertSuccess(calculateSavings(input));
      assert.equal(result.grossInterest, grossInterest);
      assert.equal(result.incomeTax, taxType === "general" ? 462 : 0);
      assert.equal(result.localIncomeTax, taxType === "general" ? 46 : 0);
      assert.equal(result.netInterest, taxType === "general" ? netInterest : grossInterest);
      assert.equal(result.maturityAmount, taxType === "general" ? maturityAmount : amount + grossInterest);
    }
  }
});
test("installment interest month-sum exact half-won boundary", () => {
  for (const [amount, grossInterest, netInterest, maturityAmount] of [
    [100199,68386,57855,1260243], [100200,68387,57856,1260256], [100201,68387,57856,1260268],
  ]) {
    const result = assertSuccess(calculateSavings({
      ...baseInput, productType: "installment", amount, annualInterestRate: 10.5,
    }));
    assert.equal(result.installmentInterestMonthSum, 78);
    assert.equal(result.principalTotal, amount * 12);
    assert.equal(result.grossInterest, grossInterest);
    assert.equal(result.incomeTax, 9574);
    assert.equal(result.localIncomeTax, 957);
    assert.equal(result.netInterest, netInterest);
    assert.equal(result.maturityAmount, maturityAmount);
  }
});
test("gross-interest grid matches independent integer quotient oracle and preserves tax stages", () => {
  for (const amount of [1, 100, 100125, 100500, 100625, 100200, 100000, 500000]) {
    for (const months of [1, 7, 12, 60, 600]) {
      for (const cents of [0,1,33,280,328,410,1050,9999]) {
        for (const productType of ["deposit", "installment"]) {
          for (const taxType of ["general", "taxFree"]) {
            const input = {...baseInput, amount, termMonths: months, annualInterestRate: cents / 100, productType, taxType};
            const m = productType === "deposit" ? months : months * (months + 1) / 2;
            const numerator = amount * cents * m;
            assert.ok(Number.isSafeInteger(numerator));
            const gross = Math.floor(numerator / 120000) + ((numerator % 120000) >= 60000 ? 1 : 0);
            // Deliberately retain existing tax stages and rounding: this task excludes tax changes.
            const income = taxType === "general" ? Math.round(gross * 0.14) : 0;
            const local = taxType === "general" ? Math.round(income * 0.1) : 0;
            const result = assertSuccess(calculateSavings(input));
            const principal = productType === "deposit" ? amount : amount * months;
            assert.equal(result.grossInterest, gross, JSON.stringify(input));
            assert.equal(result.incomeTax, income);
            assert.equal(result.localIncomeTax, local);
            assert.equal(result.totalTax, income + local);
            assert.equal(result.netInterest, gross - income - local);
            assert.equal(result.maturityAmount, principal + gross - income - local);
          }
        }
      }
    }
  }
});
test("gross interest with high-precision, tiny and maximum valid inputs", () => {
  for (const rate of [3.2799999999999994,3.28,3.2800000000000002]) {
    const result = assertSuccess(calculateSavings({...baseInput, amount:100625, annualInterestRate:rate}));
    assert.equal(result.annualInterestRate, rate);
    assert.equal(result.grossInterest, rate < 3.28 ? 3300 : 3301);
  }
  for (const rate of [Number.MIN_VALUE,1e-15,0]) {
    const result = assertSuccess(calculateSavings({...baseInput, productType:"installment",
      amount:MAX_SAVINGS_AMOUNT, termMonths:600, annualInterestRate:rate}));
    assert.equal(result.grossInterest,0);
    assert.equal(result.maturityAmount, MAX_SAVINGS_AMOUNT*600);
  }
  const result = assertSuccess(calculateSavings({...baseInput, productType:"installment",
    amount:MAX_SAVINGS_AMOUNT, termMonths:600, annualInterestRate:99.99}));
  assert.equal(result.grossInterest,150234975000000);
  assert.ok(Number.isSafeInteger(result.maturityAmount));
  assert.equal(result.maturityAmount, result.principalTotal+result.netInterest);
});
