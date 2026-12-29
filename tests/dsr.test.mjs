import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { metadata } from "../app/calculators/dsr/page.tsx";
import {
  calculateAnnualDsrDebtService,
  calculateDsr,
  calculateNewLoanPayment,
  DSR_DEBT_SERVICE_MATRIX,
  getDsrAssessmentMaturity,
} from "../lib/calculators/dsr/index.ts";
import { DSR_LEASE_LOAN_SCOPE_POLICY } from "../lib/calculators/dsr/debtServicePolicy.ts";
import {
  dsrExampleItems,
  dsrFaqJsonLd,
  dsrFaqs,
  dsrLeaseLoanExampleItems,
  dsrSources,
} from "../components/calculators/dsrContentData.ts";
import { buildDsrResultText } from "../components/calculators/dsrClientUtils.ts";

test("DSR 계산기는 전용 OG/Twitter 이미지를 사용한다", async () => {
  const image = "https://gyesanbox.kr/og/dsr.png";
  const png = await readFile("public/og/dsr.png");
  assert.equal(metadata.openGraph.url, "https://gyesanbox.kr/calculators/dsr/");
  assert.deepEqual(metadata.openGraph.images, [{ url: image, width: 1200, height: 630, alt: "DSR 계산기 2026" }]);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.twitter.images, [image]);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

const baseInput = {
  annualIncome: 60_000_000,
  existingAnnualDebtPayment: 8_000_000,
  newLoanPrincipal: 200_000_000,
  annualInterestRate: 4.5,
  termMonths: 360,
  loanType: "mortgage",
  repaymentType: "levelPayment",
  gracePeriodMonths: 0,
  balloonPrincipal: 0,
  creditInstallmentRatio: 100,
  creditRepaymentFrequency: "monthly",
  regionType: "capital",
  isRegulatedArea: false,
  interestRateType: "variable",
  fixedRatePeriodMonths: 60,
  rateResetPeriodMonths: 60,
  creditLoanTotalBalance: 100_000_000,
  stressInterestRate: 1.5,
  dsrLimitRate: 40,
};

test("원리금균등상환 DSR 대표 케이스를 계산한다", () => {
  const response = calculateDsr(baseInput);

  assert.equal(response.success, true);

  if (!response.success) {
    return;
  }

  assert.equal(response.data.base.newLoanPayment.monthlyPayment, 1_013_371);
  assert.equal(response.data.base.newLoanPayment.annualPaymentForDsr, 12_160_447);
  assert.equal(response.data.base.totalAnnualDebtPayment, 20_160_447);
  assert.equal(response.data.base.dsrRate, 33.6);
  assert.equal(response.data.base.status, "withinLimit");
  assert.equal(response.data.officialStressPolicy.finalStressRate, 3);
  assert.ok(response.data.officialStressed.dsrRate > response.data.stressed.dsrRate);
  assert.equal(response.data.stressed.newLoanPayment.monthlyPayment, 1_199_101);
  assert.equal(response.data.stressed.dsrRate, 37.32);
});

test("원금균등상환은 첫 달과 평균 월 상환액을 구분한다", () => {
  const payment = calculateNewLoanPayment(
    120_000_000,
    6,
    120,
    "equalPrincipal",
  );

  assert.equal(payment.firstMonthlyPayment, 1_600_000);
  assert.equal(payment.averageMonthlyPayment, 1_302_500);
  assert.equal(payment.contractAnnualPayment, 18_870_000);
  assert.equal(payment.annualPaymentForDsr, 18_870_000);
  assert.equal(payment.totalInterest, 36_300_000);
});

test("주담대 만기일시상환은 원금을 최대 10년 산정만기로 포함한다", () => {
  const payment = calculateNewLoanPayment(
    100_000_000,
    4.8,
    60,
    "bullet",
  );

  assert.equal(payment.monthlyPayment, 400_000);
  assert.equal(payment.annualPrincipalForDsr, 20_000_000);
  assert.equal(payment.annualInterestForDsr, 4_800_000);
  assert.equal(payment.annualPaymentForDsr, 24_800_000);
  assert.equal(payment.maturityPrincipal, 100_000_000);
});

test("0% 금리 원리금균등상환을 정상 처리한다", () => {
  const payment = calculateNewLoanPayment(
    120_000_000,
    0,
    120,
    "levelPayment",
  );

  assert.equal(payment.monthlyPayment, 1_000_000);
  assert.equal(payment.totalInterest, 0);
});

test("입력 검증과 NaN, Infinity 방어가 동작한다", () => {
  const response = calculateDsr({
    ...baseInput,
    annualIncome: 0,
    existingAnnualDebtPayment: -1,
    newLoanPrincipal: Number.NaN,
    annualInterestRate: -0.1,
    termMonths: Number.POSITIVE_INFINITY,
    repaymentType: "invalid",
    stressInterestRate: -1,
    dsrLimitRate: 0,
  });

  assert.equal(response.success, false);

  if (response.success) {
    return;
  }

  assert.match(
    response.errors.map((error) => error.message).join(" "),
    /연소득|기존 대출|신규 대출|금리|기간|상환 방식|스트레스|DSR 기준/,
  );
});

test("공식 정책 매트릭스는 주요 대출·상환·제외 유형을 포함한다", () => {
  const matrixText = JSON.stringify(DSR_DEBT_SERVICE_MATRIX);
  for (const value of [
    "mortgage",
    "credit",
    "officetelMortgage",
    "nonHousingMortgage",
    "leaseDepositSecured",
    "partialInstallment",
    "excluded",
  ]) {
    assert.match(matrixText, new RegExp(value));
  }
  assert.ok(DSR_DEBT_SERVICE_MATRIX.every((row) => row.source && row.effectiveFrom));
});

test("신용대출 일시상환은 5년 산정만기로 원금과 이자를 포함한다", () => {
  const payment = calculateAnnualDsrDebtService({
    ...baseInput,
    newLoanPrincipal: 100_000_000,
    annualInterestRate: 4.8,
    termMonths: 60,
    loanType: "credit",
    repaymentType: "bullet",
  });
  assert.equal(payment.assessmentMaturityMonths, 60);
  assert.equal(payment.annualPrincipalForDsr, 20_000_000);
  assert.equal(payment.annualInterestForDsr, 4_800_000);
  assert.equal(payment.annualPaymentForDsr, 24_800_000);
});

test("신용대출 분할상환 인정요건과 5·10년 경계를 적용한다", () => {
  const recognized = {
    ...baseInput,
    loanType: "credit",
    repaymentType: "equalPrincipal",
    termMonths: 120,
    gracePeriodMonths: 0,
    creditInstallmentRatio: 40,
    creditRepaymentFrequency: "quarterly",
  };
  assert.equal(getDsrAssessmentMaturity(recognized).months, 120);
  assert.equal(getDsrAssessmentMaturity({ ...recognized, termMonths: 60 }).months, 60);
  assert.equal(getDsrAssessmentMaturity({ ...recognized, termMonths: 121 }).months, 60);
  assert.equal(getDsrAssessmentMaturity({ ...recognized, creditInstallmentRatio: 39.99 }).months, 60);
  assert.equal(getDsrAssessmentMaturity({ ...recognized, gracePeriodMonths: 1 }).months, 60);
  assert.equal(getDsrAssessmentMaturity({ ...recognized, creditRepaymentFrequency: "other" }).months, 60);
});

test("주담대 분할상환과 일시상환 산정만기를 구분한다", () => {
  const installment = calculateAnnualDsrDebtService(baseInput);
  const bullet = calculateAnnualDsrDebtService({
    ...baseInput,
    newLoanPrincipal: 100_000_000,
    annualInterestRate: 4.8,
    repaymentType: "bullet",
  });
  assert.equal(installment.assessmentMaturityMonths, 360);
  assert.equal(installment.annualPaymentForDsr, installment.contractAnnualPayment);
  assert.equal(bullet.assessmentMaturityMonths, 120);
  assert.equal(bullet.annualPrincipalForDsr, 10_000_000);
  assert.equal(bullet.annualPaymentForDsr, 14_800_000);
});

test("주담대 일부 분할상환은 실제 분할원금과 만기상환분을 합산한다", () => {
  const payment = calculateAnnualDsrDebtService({
    ...baseInput,
    newLoanPrincipal: 100_000_000,
    annualInterestRate: 4.8,
    termMonths: 120,
    repaymentType: "partialInstallment",
    balloonPrincipal: 40_000_000,
  });
  assert.equal(payment.annualPrincipalForDsr, 10_000_000);
  assert.equal(payment.maturityPrincipal, 40_000_000);
  assert.ok(payment.annualInterestForDsr > 0);
});

test("일반 산정만기는 상환능력 입증 입력이 없으면 40년으로 제한한다", () => {
  const maturity = getDsrAssessmentMaturity({ ...baseInput, termMonths: 600 });
  assert.equal(maturity.months, 480);
  assert.match(maturity.reason, /40년/);
});

test("오피스텔·비주택·전세보증금담보 산정만기를 적용한다", () => {
  assert.equal(getDsrAssessmentMaturity({ ...baseInput, loanType: "nonHousingMortgage" }).months, 96);
  assert.equal(getDsrAssessmentMaturity({ ...baseInput, loanType: "leaseDepositSecured" }).months, 48);
  assert.equal(getDsrAssessmentMaturity({ ...baseInput, loanType: "officetelMortgage", repaymentType: "bullet" }).months, 96);
  assert.equal(getDsrAssessmentMaturity({ ...baseInput, loanType: "officetelMortgage", repaymentType: "partialInstallment", gracePeriodMonths: 13 }).months, 96);
});

test("0%·고액 안전범위와 비정상 입력 경계를 처리한다", () => {
  const zeroRate = calculateAnnualDsrDebtService({ ...baseInput, annualInterestRate: 0 });
  assert.equal(zeroRate.annualInterestForDsr, 0);
  assert.ok(zeroRate.annualPrincipalForDsr > 0);
  assert.equal(calculateDsr({
    ...baseInput,
    annualIncome: 10_000_000_000,
    newLoanPrincipal: 9_000_000_000,
    annualInterestRate: 1,
    termMonths: 480,
    stressInterestRate: 0,
    dsrLimitRate: 200,
  }).success, true);
  assert.equal(calculateDsr({ ...baseInput, newLoanPrincipal: 10_000_000_001 }).success, false);
  assert.equal(calculateDsr({ ...baseInput, annualIncome: 0 }).success, false);
});

test("복사 결과는 일반·공식 스트레스·사용자 시나리오를 구분한다", () => {
  const response = calculateDsr(baseInput);
  assert.equal(response.success, true);
  if (!response.success) return;
  const text = buildDsrResultText(response.data);
  assert.match(text, /계약상 향후 1년 납입액/);
  assert.match(text, /DSR 산정 연간 원금/);
  assert.match(text, /DSR 산정 연간 이자/);
  assert.match(text, /사용자 금리상승 시나리오/);
  assert.match(text, /공식 스트레스 DSR/);
  assert.match(text, /공식 최종 적용 스트레스 금리: 3%p/);
});

test("UI는 공식 산정 입력·결과와 안전한 스트레스 시나리오 명칭을 제공한다", async () => {
  const source = await readFile("components/calculators/DsrCalculator.tsx", "utf8");
  for (const phrase of ["신규 대출 종류", "DSR 산정 연간 원금", "DSR 산정 연간 이자", "DSR 산정만기", "사용자 금리상승 시나리오"]) {
    assert.match(source, new RegExp(phrase));
  }
});

test("라우트는 canonical을 가진 공개 페이지다", async () => {
  const source = await readFile("app/calculators/dsr/page.tsx", "utf8");

  assert.match(source, /canonical/);
  assert.doesNotMatch(source, /isDsrCalculatorEnabled|notFound\(\)|index:\s*false/);
});

test("sitemap, 목록, 홈에는 DSR 계산기를 노출한다", async () => {
  const files = [
    "lib/site/publicRoutes.ts",
    "app/page.tsx",
    "lib/calculatorRegistry.ts",
    "app/calculators/salary/page.tsx",
    "app/calculators/loan/page.tsx",
    "app/calculators/seller-margin/page.tsx",
    "app/calculators/severance/page.tsx",
    "app/calculators/unemployment/page.tsx",
  ];

  const sources = await Promise.all(files.map((file) => readFile(file, "utf8")));

  assert.match(sources[0], /\/calculators\/dsr/);
  assert.match(sources[1], /\/calculators\/dsr|DSR 계산기/);
  assert.match(sources[2], /\/calculators\/dsr|DSR 계산기/);
});

test("Cloudflare 검증은 DSR 산출물을 비공개 산출물로 차단한다", async () => {
  const source = await readFile("scripts/verify-cloudflare-pages.mjs", "utf8");

  assert.match(source, /out\/calculators\/dsr/);
  assert.match(source, /\/calculators\/dsr/);
});

test("FAQ 화면 데이터와 FAQPage JSON-LD 데이터가 일치한다", () => {
  assert.deepEqual(
    dsrFaqJsonLd.mainEntity.map((item) => ({
      question: item.name,
      answer: item.acceptedAnswer.text,
    })),
    dsrFaqs.map((faq) => ({
      question: faq.question,
      answer: faq.answer,
    })),
  );
});

test("전세대출 DSR 안내는 공식 적용대상·시행일·정책대출 제외·경과규정을 포함한다", () => {
  assert.equal(DSR_LEASE_LOAN_SCOPE_POLICY.effectiveFrom, "2025-10-29");
  assert.deepEqual(
    DSR_LEASE_LOAN_SCOPE_POLICY.sources.map(({ href }) => href),
    [
      "https://www.fsc.go.kr/po020201/85518",
      "https://www.fsc.go.kr/no010101/85432",
    ],
  );
  const faq = dsrFaqs.find(({ question }) => question === "전세대출 이자는 언제 DSR에 반영되나요?");
  assert.ok(faq);
  for (const phrase of ["1주택자", "수도권·규제지역", "원금은 제외", "정책 목적", "2025년 10월 28일", "증액 없이 연장"]) {
    assert.ok(faq.answer.includes(phrase), `Missing policy phrase: ${phrase}`);
  }
  assert.equal(
    dsrFaqJsonLd.mainEntity.find(({ name }) => name === faq.question)?.acceptedAnswer.text,
    faq.answer,
  );
  assert.equal(dsrSources.filter(({ category }) => category === "leaseLoanDsr").length, 2);
});

test("전세대출 예시는 4백만원 이자 반영으로 DSR 35%에서 43%로 바뀐다", () => {
  assert.deepEqual(dsrLeaseLoanExampleItems.map(({ label, value }) => [label, value]), [
    ["연소득", "50,000,000원"],
    ["기존 다른 연간 DSR액", "17,500,000원"],
    ["대상 전세대출 원금·금리", "1억원 · 연 4%"],
    ["연간 이자상환액", "4,000,000원"],
    ["반영 전 DSR", "35%"],
    ["반영 후 DSR", "43%"],
  ]);
});

test("DSR SEO 콘텐츠는 스트레스 DSR·40%·대출한도 의도를 정확히 구분한다", async () => {
  const pageSource = await readFile("app/calculators/dsr/page.tsx", "utf8");

  assert.match(pageSource, /스트레스 DSR·대출 원리금 계산/);
  assert.ok(dsrFaqs.some((faq) => faq.question === "DSR 40%는 무슨 뜻인가요?"));
  assert.ok(dsrFaqs.some((faq) => faq.question === "DSR 계산 결과로 대출 가능 금액을 알 수 있나요?"));
  assert.ok(dsrFaqs.some((faq) => faq.question === "DSR·DTI·LTV는 어떻게 다른가요?"));
  assert.ok(dsrExampleItems.some((item) => item.label === "최종 적용 스트레스 금리"));
});

test("공식 출처와 기준일, 면책 문구를 콘텐츠에 포함한다", async () => {
  const [contentSource, constantsSource, debtServicePolicySource] = await Promise.all([
    readFile("components/calculators/dsrContentData.ts", "utf8"),
    readFile("lib/calculators/dsr/constants.ts", "utf8"),
    readFile("lib/calculators/dsr/debtServicePolicy.ts", "utf8"),
  ]);

  assert.match(constantsSource, /2026-08-09/);
  assert.match(constantsSource, /금융위원회/);
  assert.match(contentSource, /실제 금융기관 심사 결과와 다를 수 있습니다/);
  assert.match(contentSource, /전세보증금담보대출과 전세자금대출은 같은 대출인가요\?/);
  assert.match(contentSource, /이미 포함되어 있다면 다시 더하지 마세요/);
  assert.match(debtServicePolicySource, /www\.fsc\.go\.kr\/po020201\/85518/);
  assert.match(debtServicePolicySource, /www\.fsc\.go\.kr\/no010101\/85432/);
});

test("DSR 콘텐츠와 결과 해석은 대출 승인 확정 표현을 사용하지 않는다", async () => {
  const files = [
    "app/calculators/dsr/page.tsx",
    "components/calculators/DsrCalculator.tsx",
    "components/calculators/DsrContent.tsx",
    "components/calculators/dsrContentData.ts",
    "lib/calculators/dsr/calculateDsr.ts",
  ];
  const source = (await Promise.all(files.map((file) => readFile(file, "utf8"))))
    .join("\n");

  assert.doesNotMatch(
    source,
    /대출 가능 확정|승인 가능|승인 보장|무조건 가능|은행 심사와 동일/,
  );
});

test("DSR exact canonical decimal threshold is independent of displayed ratio for all scenarios", () => {
  const same = {...baseInput, newLoanPrincipal:1, annualInterestRate:0, termMonths:12, interestRateType:"fixed", fixedRatePeriodMonths:12, rateResetPeriodMonths:12, stressInterestRate:0};
  for (const [income,total,limit,expected] of [
    [60000000,23999999,40,"withinLimit"],[60000000,24000000,40,"withinLimit"],[60000000,24000001,40,"exceedsLimit"],
    [60000000,24002999,40.005,"withinLimit"],[60000000,24003000,40.005,"withinLimit"],[60000000,24003001,40.005,"exceedsLimit"],
    [60000000,24003000,40.006,"withinLimit"],[100000000.5,40000000,40,"withinLimit"],[99999999.5,40000000,40,"exceedsLimit"],
    [1e10,4000000001,40,"exceedsLimit"],[1e10,4000000000,40,"withinLimit"]
  ]) {
    const r=calculateDsr({...same, annualIncome:income, existingAnnualDebtPayment:total-1, dsrLimitRate:limit});
    assert.equal(r.success,true);
    for (const key of ["base","officialStressed","stressed"]) {
      assert.equal(r.data[key].totalAnnualDebtPayment,total);
      assert.equal(r.data[key].status,expected,JSON.stringify({key,income,total,limit}));
    }
  }
  const zero=calculateDsr({...same,newLoanPrincipal:0.1,existingAnnualDebtPayment:0,dsrLimitRate:1e-300});
  assert.equal(zero.success,true);
  assert.equal(zero.data.base.totalAnnualDebtPayment,0);
  assert.equal(zero.data.base.status,"withinLimit");
});
test("DSR copy communicates exact limit, comparison and fractional gap without changing existing numbers", () => {
  const input={...baseInput, newLoanPrincipal:1, annualInterestRate:0, termMonths:12, interestRateType:"fixed", fixedRatePeriodMonths:12, rateResetPeriodMonths:12, stressInterestRate:0, existingAnnualDebtPayment:24003000-1, dsrLimitRate:40.005};
  const r=calculateDsr(input);
  assert.equal(r.success,true);
  const text=buildDsrResultText(r.data);
  assert.match(text,/DSR 기준: 40\.005%/);
  assert.ok(text.includes("한도와 일치"));
  assert.ok(text.includes("반올림 전"));
  const below=calculateDsr({...input, annualIncome:99999999.5, existingAnnualDebtPayment:39999999, dsrLimitRate:40});
  assert.equal(below.success,true);
  const near=buildDsrResultText(below.data);
  assert.ok(near.includes("한도 초과"));
  assert.ok(near.includes("0.01%p 미만"));
  assert.ok(near.includes("1원 미만"));
});

test("DSR copy shows a nonzero exact gap even when the legacy displayed room is zero", () => {
  const input={...baseInput, newLoanPrincipal:1, annualInterestRate:0, termMonths:12, interestRateType:"fixed", fixedRatePeriodMonths:12, rateResetPeriodMonths:12, stressInterestRate:0};
  const cases=[
    [17997000,30.005,"withinLimit","\ud55c\ub3c4 \uc774\ub0b4 \u00b7 \uc5ec\uc720"],
    [18003000,30.015,"withinLimit","\ud55c\ub3c4 \uc774\ub0b4 \u00b7 \uc5ec\uc720"],
    [18093000,30.145,"exceedsLimit","\ud55c\ub3c4 \ucd08\uacfc"],
  ];
  for (const [total,limit,expected,direction] of cases) {
    const r=calculateDsr({...input, annualIncome:60000000, existingAnnualDebtPayment:total-1, dsrLimitRate:limit});
    assert.equal(r.success,true);
    for (const key of ["base","officialStressed","stressed"]) {
      assert.equal(r.data[key].status,expected);
      assert.ok(r.data[key].remainingDsrRateRoom===0,"fixture must retain legacy rounded zero");
      assert.equal(Math.abs(r.data[key].remainingAnnualPaymentRoom),6000);
    }
    const text=buildDsrResultText(r.data);
    assert.equal(text.split(direction+" 0.01%p \uc774\uc0c1 (\ubc18\uc62c\ub9bc \uc804 \uae30\uc900)").length-1,3);
    assert.ok(!text.includes("\uc57d 0%p (\ud45c\uc2dc\uac12 \uae30\uc900)"));
  }
  const tie=calculateDsr({...input, annualIncome:60000000, existingAnnualDebtPayment:18008999, dsrLimitRate:30.015});
  assert.equal(tie.success,true);
  assert.equal(buildDsrResultText(tie.data).split("\ud55c\ub3c4\uc640 \uc77c\uce58").length-1,3);
});
