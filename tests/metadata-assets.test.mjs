import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const layoutSource = await readFile("app/layout.tsx", "utf8");
const publicPageMetadataCases = [
  {
    path: "/",
    imageFile: "home",
    modulePath: "../app/page.tsx",
    title: "계산박스 - 계산 기준과 결과 해석을 함께 확인하는 서비스",
    description:
      "부가세, 연봉, 대출, 퇴직금, 육아휴직급여, 전세·월세 비교 등 실생활에 필요한 계산기를 한곳에서 확인할 수 있습니다.",
  },
  {
    path: "/calculators/",
    imageFile: "calculators",
    modulePath: "../app/calculators/page.tsx",
    title: "계산기 모음 - 부가세·연봉·4대보험·대출 계산",
    description:
      "계산박스에서 제공하는 생활 계산기 목록입니다. 필요한 계산기를 선택해 빠르게 확인해보세요.",
  },
  {
    path: "/about/",
    imageFile: "about",
    modulePath: "../app/about/page.tsx",
    title: "계산박스 소개 - 생활 계산을 쉽게",
    description:
      "계산박스는 실생활 계산의 기준·공식·근거와 결과 해석을 함께 제공하는 정보 서비스입니다.",
  },
  {
    path: "/contact/",
    imageFile: "contact",
    modulePath: "../app/contact/page.tsx",
    title: "문의하기 - 계산박스",
    description:
      "계산박스 서비스 관련 문의와 제안은 문의 페이지에서 확인할 수 있습니다.",
  },
  {
    path: "/privacy-policy/",
    imageFile: "policy",
    modulePath: "../app/privacy-policy/page.tsx",
    title: "개인정보처리방침 - 계산박스",
    description: "계산박스의 개인정보처리방침 안내 페이지입니다.",
  },
  {
    path: "/terms/",
    imageFile: "policy",
    modulePath: "../app/terms/page.tsx",
    title: "이용약관 - 계산박스",
    description: "계산박스 서비스 이용약관 안내 페이지입니다.",
  },
  {
    path: "/disclaimer/",
    imageFile: "policy",
    modulePath: "../app/disclaimer/page.tsx",
    title: "면책사항 - 계산박스",
    description:
      "계산박스의 계산 결과와 정보 제공 범위에 대한 면책 안내 페이지입니다.",
  },
];
const calculatorMetadataCases = [
  {
    slug: "seller-margin",
    modulePath: "../app/calculators/seller-margin/page.tsx",
    title: "판매자 마진 계산기 | 판매금액에서 비용을 뺀 예상 순이익",
    description:
      "판매가와 수량을 입력하고 원가·할인·배송비·수수료·광고비·기타 비용을 반영해 예상 정산금액, 순이익과 순이익률을 계산합니다.",
  },
  {
    slug: "vat-profit",
    modulePath: "../app/calculators/vat-profit/page.tsx",
    title: "부가세 계산기 - 공급가액·합계금액 부가가치세 계산",
    description:
      "공급가액 또는 부가세 포함 합계금액을 입력해 매출세액, 합계금액, 매입세액 차감 후 예상 납부세액을 계산합니다.",
    imageSlug: "vat-profit-hero",
  },
  {
    slug: "salary",
    modulePath: "../app/calculators/salary/page.tsx",
    title: "2026 연봉 실수령액 계산기 | 월급·4대보험·세금 공제 후 예상액",
    description:
      "연봉을 입력하면 월급으로 환산하고 월 비과세액·가족·자녀 수를 반영해 4대보험과 소득세·지방소득세 공제 후 예상 월·연 실수령액을 확인하세요.",
  },
  {
    slug: "social-insurance",
    modulePath: "../app/calculators/social-insurance/page.tsx",
    title: "2026 국민연금 납부액·4대보험 계산기 | 월급 기준 근로자 부담액",
    description:
      "월 급여와 비과세 금액을 입력하면 2026년 국민연금·건강보험(장기요양 포함)·고용보험의 근로자 부담액과 월 총 공제액을 계산합니다.",
    imageSlug: "social-insurance-hero",
  },
  {
    slug: "labor-pay",
    modulePath: "../app/calculators/labor-pay/page.tsx",
    title: "주휴수당 계산기 | 2026·2027 알바 주급·주 15시간 기준",
    description:
      "시급과 계약상·실제 근무시간, 개근 여부를 입력해 예상 주휴수당과 주휴 포함 알바 주급을 계산하세요. 주 15시간 기준과 4주 평균 입력 예시를 확인할 수 있습니다.",
    imageSlug: "labor-pay-hero",
  },
  {
    slug: "loan",
    modulePath: "../app/calculators/loan/page.tsx",
    title: "대출 이자 계산기·원리금 계산기 | 월 납입액·총이자 비교",
    description:
      "대출원금과 연이율, 기간을 입력해 원리금균등·원금균등·만기일시상환의 예상 월 납입액과 총이자를 비교하고 월별 상환 일정을 확인하세요.",
  },
  {
    slug: "severance",
    modulePath: "../app/calculators/severance/page.tsx",
    title: "퇴직금 계산기 - 평균임금 기준 예상 퇴직금 확인",
    description:
      "입사일, 퇴사일, 임금 정보를 입력하면 평균임금 기준의 예상 퇴직금을 계산할 수 있습니다.",
  },
  {
    slug: "unemployment",
    modulePath: "../app/calculators/unemployment/page.tsx",
    title: "실업급여 계산기 - 구직급여 예상 금액·수급기간 확인",
    description:
      "퇴사 전 임금과 고용보험 가입 기간을 기준으로 실업급여 예상 금액과 수급기간을 확인할 수 있습니다.",
  },
];

function readPngDimensions(buffer) {
  assert.equal(buffer.readUInt32BE(0), 0x89504e47);
  assert.equal(buffer.readUInt32BE(4), 0x0d0a1a0a);
  assert.equal(buffer.toString("ascii", 12, 16), "IHDR");
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

test("루트 layout metadata에 아이콘과 기본 공유 이미지가 연결되어 있다", () => {
  assert.match(layoutSource, /icons:\s*\{\s*icon:\s*"\/icon\.png",\s*apple:\s*"\/apple-icon\.png"/s);
  assert.match(layoutSource, /openGraph:\s*\{\s*images:\s*\[\s*\{\s*url:\s*"\/og-default\.png"/s);
  assert.match(layoutSource, /card:\s*"summary_large_image"/);
  assert.match(layoutSource, /images:\s*\["\/og-default\.png"\]/);
});

test("아이콘과 OG 이미지는 정적 파일로 존재하고 권장 크기를 따른다", async () => {
  const [icon, appleIcon, ogImage] = await Promise.all([
    readFile("app/icon.png"),
    readFile("app/apple-icon.png"),
    readFile("public/og-default.png"),
  ]);

  assert.deepEqual(readPngDimensions(icon), {
    width: 512,
    height: 512,
  });
  assert.deepEqual(readPngDimensions(appleIcon), {
    width: 180,
    height: 180,
  });
  assert.deepEqual(readPngDimensions(ogImage), {
    width: 1200,
    height: 630,
  });
});

test("기존 공개 계산기 8개는 지정된 Open Graph와 Twitter 이미지를 사용한다", async () => {
  for (const item of calculatorMetadataCases) {
    const pageModule = await import(item.modulePath);
    const metadata = pageModule.metadata;
    const url = `https://gyesanbox.kr/calculators/${item.slug}/`;
    const image = `https://gyesanbox.kr/og/${item.imageSlug ?? item.slug}.png`;

    assert.equal(metadata.alternates.canonical, url);
    assert.equal(metadata.openGraph.type, "website");
    assert.equal(metadata.openGraph.title, item.title);
    assert.equal(metadata.openGraph.description, item.description);
    assert.equal(metadata.openGraph.url, url);
    assert.deepEqual(metadata.openGraph.images, [
      {
        url: image,
        width: 1200,
        height: 630,
        alt: item.title,
      },
    ]);
    assert.equal(metadata.twitter.card, "summary_large_image");
    assert.equal(metadata.twitter.title, item.title);
    assert.equal(metadata.twitter.description, item.description);
    assert.deepEqual(metadata.twitter.images, [image]);
  }
});

test("공개 계산기 OG 이미지는 1200x630 정적 PNG로 존재한다", async () => {
  const images = await Promise.all(
    calculatorMetadataCases.map((item) =>
      readFile(`public/og/${item.imageSlug ?? item.slug}.png`),
    ),
  );

  for (const image of images) {
    assert.deepEqual(readPngDimensions(image), {
      width: 1200,
      height: 630,
    });
  }
});

test("육아휴직급여 계산기는 검증된 공용 OG 이미지를 사용한다", async () => {
  const pageModule = await import("../app/calculators/parental-leave/page.tsx");
  const metadata = pageModule.metadata;
  const url = "https://gyesanbox.kr/calculators/parental-leave/";
  const image = "https://gyesanbox.kr/og/parental-leave-hero.png";

  assert.equal(metadata.alternates.canonical, url);
  assert.equal(metadata.openGraph.url, url);
  assert.deepEqual(metadata.openGraph.images, [
    { url: image, width: 1200, height: 630, alt: metadata.title },
  ]);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.twitter.images, [image]);
});

test("전세 vs 월세 계산기는 검증된 공용 OG 이미지를 사용한다", async () => {
  const pageModule = await import("../app/calculators/rent-vs-jeonse/page.tsx");
  const metadata = pageModule.metadata;
  const url = "https://gyesanbox.kr/calculators/rent-vs-jeonse/";
  const image = "https://gyesanbox.kr/og/rent-vs-jeonse-hero.png";

  assert.equal(metadata.alternates.canonical, url);
  assert.equal(metadata.openGraph.url, url);
  assert.deepEqual(metadata.openGraph.images, [
    { url: image, width: 1200, height: 630, alt: metadata.title },
  ]);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.twitter.images, [image]);
});

test("공개 일반 페이지 7개는 지정된 Open Graph와 Twitter 이미지를 사용한다", async () => {
  for (const item of publicPageMetadataCases) {
    const pageModule = await import(item.modulePath);
    const metadata = pageModule.metadata;
    const url = `https://gyesanbox.kr${item.path}`;
    const image = `https://gyesanbox.kr/og/${item.imageFile}.png`;

    assert.equal(metadata.alternates.canonical, url);
    assert.equal(metadata.openGraph.type, "website");
    assert.equal(metadata.openGraph.title, item.title);
    assert.equal(metadata.openGraph.description, item.description);
    assert.equal(metadata.openGraph.url, url);
    assert.deepEqual(metadata.openGraph.images, [
      {
        url: image,
        width: 1200,
        height: 630,
        alt: item.title,
      },
    ]);
    assert.equal(metadata.twitter.card, "summary_large_image");
    assert.equal(metadata.twitter.title, item.title);
    assert.equal(metadata.twitter.description, item.description);
    assert.deepEqual(metadata.twitter.images, [image]);
  }
});

test("공개 일반 페이지 OG 이미지는 1200x630 정적 PNG로 존재한다", async () => {
  const imageFiles = ["home", "calculators", "about", "contact", "policy"];
  const images = await Promise.all(
    imageFiles.map((file) => readFile(`public/og/${file}.png`)),
  );

  for (const image of images) {
    assert.deepEqual(readPngDimensions(image), {
      width: 1200,
      height: 630,
    });
  }
});
