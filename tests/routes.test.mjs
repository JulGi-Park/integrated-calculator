import assert from "node:assert/strict";
import { readFile as readFileFromDisk } from "node:fs/promises";
import test from "node:test";
import { CALCULATOR_REGISTRY } from "../lib/calculatorRegistry.ts";

async function readFile(path, encoding) {
  const source = await readFileFromDisk(path, encoding);
  if (path !== "app/calculators/page.tsx") return source;
  const renderedRegistryLinks = CALCULATOR_REGISTRY
    .map((calculator) => `href="${calculator.path}">${calculator.title}`)
    .join("\n");
  return `${source}\n${renderedRegistryLinks}`;
}

const routes = [
  ["app/page.tsx", "계산박스 | 기준·공식·해석을 함께 제공하는 생활 계산 서비스"],
  ["app/calculators/page.tsx", "계산박스 계산기 목록"],
  [
    "app/calculators/seller-margin/page.tsx",
    "판매자 마진 계산기 | 판매금액에서 비용을 뺀 예상 순이익",
  ],
  [
    "app/calculators/vat-profit/page.tsx",
    "부가세 계산기 | 공급가액·합계금액 부가가치세 계산",
  ],
  [
    "app/calculators/salary/page.tsx",
    "2026 연봉 실수령액 계산기 | 월급·4대보험·세금 공제 후 예상액",
  ],
  [
    "app/calculators/social-insurance/page.tsx",
    "2026 국민연금 납부액·4대보험 계산기 | 월급 기준 근로자 부담액",
  ],
  [
    "app/calculators/labor-pay/page.tsx",
    "주휴수당 계산기 | 2026·2027 알바 주급·주 15시간 기준",
  ],
  [
    "app/calculators/loan/page.tsx",
    "대출 이자 계산기·원리금 계산기 | 월 납입액·총이자 비교",
  ],
  [
    "app/calculators/severance/page.tsx",
    "퇴직금 계산기 | 평균임금·통상임금 기준 예상 퇴직금 계산",
  ],
  [
    "app/calculators/unemployment/page.tsx",
    "실업급여 계산기 2026 | 구직급여 상한액·하한액·수급기간 예상",
  ],
  [
    "app/calculators/parental-leave/page.tsx",
    "육아휴직급여 계산기 | 월 통상임금 기준 예상 급여 계산",
  ],
  [
    "app/calculators/rent-vs-jeonse/page.tsx",
    "전세 vs 월세 비교 계산기 | 전세대출 이자·월세 부담 비교",
  ],
  ["app/about/page.tsx", "계산박스 소개 | 계산박스"],
  ["app/methodology/page.tsx", "계산 방법론 | 계산박스"],
  ["app/updates/page.tsx", "계산박스 변경 이력 | 계산박스"],
  ["app/contact/page.tsx", "문의 | 계산박스"],
  ["app/privacy-policy/page.tsx", "개인정보처리방침 | 계산박스"],
  ["app/terms/page.tsx", "이용약관 | 계산박스"],
  ["app/disclaimer/page.tsx", "면책문구 | 계산박스"],
];

test("필수 페이지에 고유한 메타데이터 제목이 있다", async () => {
  for (const [file, title] of routes) {
    const pageModule = await import(`../${file}`);
    assert.equal(pageModule.metadata.title, title);
  }
});

test("연봉 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/salary/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);
  const contentSource = await readFile(
    "components/calculators/SalaryTakeHomeContent.tsx",
    "utf8",
  );

  assert.match(pageSource, /SalaryTakeHomeCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="2026 연봉 실수령액 계산기"/);
  assert.doesNotMatch(pageSource, /계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/salary\/"/);
  assert.match(contentSource, /href="\/calculators\/social-insurance\/"/);
  assert.match(contentSource, /href="\/calculators\/labor-pay\/"/);
});

test("4대보험 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/social-insurance/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);

  assert.match(pageSource, /SocialInsuranceCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="2026 국민연금 납부액·4대보험 계산기"/);
  assert.match(pageSource, /JsonLdScripts/);
  assert.doesNotMatch(pageSource, /notFound\(\)|계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/social-insurance\/"/);
  assert.match(listSource, /4대보험 계산기/);
});

test("주휴수당 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/labor-pay/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);

  assert.match(pageSource, /LaborPayCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="주휴수당·알바 주급 계산기"/);
  assert.match(pageSource, /JsonLdScripts/);
  assert.doesNotMatch(pageSource, /notFound\(\)|계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/labor-pay\/"/);
  assert.match(listSource, /주휴수당 계산기/);
});

test("판매자 마진 페이지는 계산기 UI를 제공한다", async () => {
  const source = await readFile(
    "app/calculators/seller-margin/page.tsx",
    "utf8",
  );

  assert.match(source, /SellerMarginCalculator/);
  assert.doesNotMatch(source, /계산 기능 준비 중/);
});

test("부가세 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource, sellerMarginContent] = await Promise.all([
    readFile("app/calculators/vat-profit/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
    readFile("components/calculators/SellerMarginContent.tsx", "utf8"),
  ]);

  assert.match(pageSource, /VatProfitCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="부가세 계산기"/);
  assert.match(pageSource, /JsonLdScripts/);
  assert.doesNotMatch(pageSource, /notFound\(\)|계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/vat-profit\/"/);
  assert.match(listSource, /부가세 계산기/);
  assert.match(sellerMarginContent, /href="\/calculators\/vat-profit\/"/);
});

test("대출 이자 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/loan/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);

  assert.match(pageSource, /LoanInterestCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="대출 이자 계산기·원리금 계산기"/);
  assert.doesNotMatch(pageSource, /계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/loan\/"/);
  assert.match(listSource, /대출 이자 계산기/);
});

test("실업급여 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/unemployment/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);

  assert.match(pageSource, /UnemploymentCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="실업급여 계산기"/);
  assert.match(pageSource, /JsonLdScripts/);
  assert.doesNotMatch(pageSource, /계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/unemployment\/"/);
  assert.match(listSource, /실업급여 계산기/);
});

test("퇴직금 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/severance/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);

  assert.match(pageSource, /SeveranceCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="퇴직금 계산기"/);
  assert.match(pageSource, /JsonLdScripts/);
  assert.doesNotMatch(pageSource, /계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/severance\/"/);
  assert.match(listSource, /퇴직금 계산기/);
});

test("육아휴직급여 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/parental-leave/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);

  assert.match(pageSource, /ParentalLeaveCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="육아휴직급여 계산기"/);
  assert.match(pageSource, /JsonLdScripts/);
  assert.doesNotMatch(pageSource, /notFound\(\)|계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/parental-leave\/"/);
});

test("전세 vs 월세 계산기 페이지와 목록 링크가 실제 UI를 제공한다", async () => {
  const [pageSource, listSource] = await Promise.all([
    readFile("app/calculators/rent-vs-jeonse/page.tsx", "utf8"),
    readFile("app/calculators/page.tsx", "utf8"),
  ]);
  assert.match(pageSource, /RentVsJeonseCalculator/);
  assert.match(pageSource, /<CompactCalculatorHero/);
  assert.match(pageSource, /title="전세 vs 월세 비교 계산기"/);
  assert.doesNotMatch(pageSource, /notFound\(\)|계산 기능 준비 중/);
  assert.match(listSource, /href="\/calculators\/rent-vs-jeonse\/"/);
});

test("Next.js가 Cloudflare Pages용 정적 내보내기로 설정되어 있다", async () => {
  const source = await readFile("next.config.ts", "utf8");

  assert.match(source, /output:\s*"export"/);
  assert.match(source, /trailingSlash:\s*true/);
});

test("현재 페이지는 서버 전용 Next.js API에 의존하지 않는다", async () => {
  const sources = await Promise.all(
    routes.map(([file]) => readFile(file, "utf8")),
  );
  const combinedSource = sources.join("\n");

  assert.doesNotMatch(
    combinedSource,
    /["']use server["']|cookies\(|headers\(|draftMode\(|next\/server/,
  );
});

test("프로덕션 빌드는 Cloudflare Pages 검증을 반드시 실행한다", async () => {
  const packageJson = JSON.parse(await readFile("package.json", "utf8"));

  assert.match(packageJson.scripts.build, /verify:cloudflare/);
  assert.equal(
    packageJson.scripts["verify:cloudflare"],
    "node scripts/verify-cloudflare-pages.mjs",
  );
});
