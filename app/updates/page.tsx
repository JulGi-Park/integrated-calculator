import type { Metadata } from "next";
import { JsonLdScripts } from "@/components/common/JsonLdScripts";
import { PolicyPageLayout } from "@/components/common/PolicyPageLayout";
import { knowledgeBuildGates } from "@/lib/knowledge/gates.mjs";
import { UpdatesHistory } from "@/components/updates/UpdatesHistory";

const canonical = "https://gyesanbox.kr/updates/";
const title = "계산박스 변경 이력 | 계산박스";
const description =
  "계산박스의 신규 계산기 추가, 계산 기준 변경, 기능 개선, 디자인 개편 및 사용자 편의성 향상 등 주요 서비스 변경 사항을 기록합니다.";
const ogImage = "https://gyesanbox.kr/og/policy.png";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical },
  openGraph: {
    title,
    description,
    url: canonical,
    type: "website",
    images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
  },
  twitter: { card: "summary_large_image", title, description, images: [ogImage] },
};

const jsonLdItems = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "계산박스", item: "https://gyesanbox.kr/" },
      { "@type": "ListItem", position: 2, name: "계산박스 변경 이력", item: canonical },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    url: canonical,
    description,
  },
];

const trainingCertificateCostReleaseUpdate = {
  date: "2026년 8월 12일",
  target: "국비지원 자격증 취득비용 계산기 공개",
  change:
    "훈련비 본인부담금과 시험 응시료, 교재·재료·교통비 등 추가 비용을 합산하고 재응시 횟수별 예상비용을 비교하는 계산기를 추가했습니다.",
  reason:
    "내일배움카드 과정의 지원 자격을 판정하지 않고, 사용자가 확인한 훈련비와 자격증 취득 과정의 추가 비용을 한 번에 비교할 수 있도록 하기 위해서입니다.",
  evidence:
    "계산기 페이지에서 입력 항목, 총 본인부담 예상액, 국비지원 예상액, 재응시 비용 비교와 공식 출처를 확인할 수 있습니다.",
  href: "/calculators/training-certificate-cost/",
} as const;

const recentUpdates = [
  {
    date: "2026년 12월 15일",
    target: "DSR 계산기 전세대출 적용 범위 안내",
    change: "1주택자가 수도권·규제지역에서 임차 목적으로 이용하는 전세대출의 이자 산입 기준과 정책대출·경과규정 등 예외 안내를 보완했습니다.",
    reason: "전세자금대출과 전세보증금담보대출을 구분하고 연간 DSR액에 이자를 중복 합산하지 않도록 하기 위해서입니다.",
    evidence: "금융위원회 2025년 10월 29일 시행 기준과 예외를 안내합니다. 기존 계산 산식은 유지하며, 산입 대상 이자를 기존 연간 DSR액에 포함할 때의 예시를 확인할 수 있습니다.",
    href: "/calculators/dsr/",
  },
  {
    date: "2026년 12월 15일",
    target: "전세 vs 월세 비교 계산기 기준금리·전환율 갱신",
    change: "기준금리를 연 2.75%에서 3.25%로, 법정 참고 전환율을 연 4.75%에서 5.25%로 갱신했습니다.",
    reason: "2026년 11월 26일 한국은행 기준금리 결정과 주택임대차보호법 시행령의 가산 이율을 반영하기 위해서입니다.",
    evidence: "계산기에서 공식 출처와 기준일을 확인할 수 있습니다. 가산 이율 2%와 상한율 10%, 기존 비용 비교 산식 및 사용자 지정 금리 입력은 유지했습니다.",
    href: "/calculators/rent-vs-jeonse/",
  },
  {
    date: "2026년 12월 11일",
    target: "연봉 실수령액 계산기 건강보험료 보정",
    change: "일반 직장가입자의 건강보험료 하한을 적용하고, 상·하한이 반영된 건강보험료를 기준으로 장기요양보험료를 계산하도록 보정했습니다.",
    reason: "낮은 보수에서도 보험료 하한을 반영하고 일반 직장가입자 기준이 적용되지 않는 조건을 구분하기 위해서입니다.",
    evidence: "2026년 근로자 건강보험료 하한 10,080원과 장기요양보험료 산정 기준, 실제 신고 보수에 따라 달라지는 조건을 계산기에서 확인할 수 있습니다.",
    href: "/calculators/salary/",
  },
  {
    date: "2026년 12월 11일",
    target: "퇴직금 계산기 근무시간 확인",
    change: "근무시간이 변동되거나 근무 형태를 확인하지 않은 경우에는 퇴직금 자격과 금액을 확정해 표시하지 않도록 보완했습니다.",
    reason: "전체 근속기간에 같은 주당 소정근로시간을 적용할 수 있는지 먼저 확인하기 위해서입니다.",
    evidence: "일정한 근무 조건의 계산 결과와 변동·미확인 조건에서 추가 확인이 필요한 안내를 구분해 확인할 수 있습니다.",
    href: "/calculators/severance/",
  },
  {
    date: "2026년 12월 10일",
    target: "물타기(평단가) 계산기 정확도 개선",
    change: "소수점 단가 계산 및 반올림 정확도, 대량 보유 수량의 합산 정밀도, 표시할 수 없는 극소 수량의 오류 안내를 개선했습니다.",
    reason: "소수 단가와 보유 수량이 큰 경우에도 계산 결과를 정확히 안내하기 위해서입니다.",
    evidence: "물타기 계산기에서 소수 단가의 평균, 합산한 총 보유 수량, 표시 정밀도를 벗어난 입력의 오류 안내를 확인할 수 있습니다.",
    href: "/calculators/average-price/",
  },
  {
    date: "2026년 11월 27일",
    target: "계산박스 웹사이트 디자인 개편",
    change: "메인페이지와 계산기 목록의 탐색 UI, 공개 계산기 21종의 주요 화면 디자인을 개선하고, 공통 헤더·푸터를 정리했습니다. 소개·계산 방법론·변경 이력·문의·개인정보처리방침·이용약관·면책문구 7개 안내 페이지와 지식센터 목록·상세·질문 작성 화면에도 같은 디자인 체계를 적용했습니다. 페이지 배경을 #f5f7fa로 통일하고 모바일 화면의 읽기와 이동 흐름을 다듬었습니다.",
    reason: "계산 정보를 읽고 다른 안내 페이지로 이동하는 흐름을 분명하게 하고, 지식센터에서도 질문과 답변을 편하게 살펴볼 수 있도록 하기 위해서입니다.",
    evidence: "메인페이지·계산기 목록·계산기 상세, 소개·정책 페이지의 공통 안내 메뉴와 본문, 지식센터의 검색·질문 목록·상세·작성 화면에서 확인할 수 있습니다. 320·390·768·1440px 화면에서 배경색과 반응형 배치를 확인했습니다.",
    href: "/knowledge/",
  },
  {
    date: "2026년 10월 12일",
    target: "홈페이지 지식센터 최신 질문과 로딩 안내",
    change: "홈페이지 소개 문구 아래에 최신 공개 질문 5건을 추가했습니다. 질문 제목, 카테고리, 등록일과 답변 상태를 표시하고, 조회 중·등록된 질문 없음·조회 실패 상태를 구분합니다.",
    reason: "새 질문과 답변을 홈페이지에서 바로 찾고, 조회 중에도 지식센터 영역과 전체 질문 보기 링크를 이용할 수 있도록 하기 위해서입니다.",
    evidence: "홈페이지에서 최신 질문 목록, 질문 상세 링크, 전체 질문 보기와 조회 중 안내를 확인할 수 있습니다. 기존 계산기 목록 보기 버튼과 계산기 바로가기는 유지했습니다.",
    href: "/",
  },
  {
    date: "2026년 10월 8일",
    target: "지식센터 메뉴와 공개 질문 검색 경로",
    change: "PC·모바일 공통 메뉴에 지식센터를 추가하고, 공개 질문별 주소·검색 정보·관련 질문 링크와 지식센터 사이트맵의 발견 경로를 연결했습니다.",
    reason: "계산기 이용 중 궁금한 내용을 질문·답변으로 찾아보고, 공개된 질문 상세로 이동하기 쉽게 하기 위해서입니다.",
    evidence: "상단 지식센터 메뉴, 공개 질문 상세의 제목·설명·관련 질문, robots.txt의 지식센터 사이트맵 안내에서 확인할 수 있습니다. 사이트맵 등록이 검색 노출을 보장하지는 않습니다.",
    href: "/knowledge/",
  },
  {
    date: "2026년 10월 7일",
    target: "지식센터 질문 등록 검증과 목록 복귀",
    change: "질문 본문 3,000자 한도와 글자수 표시를 맞추고, 관련 계산기를 선택하지 않아도 질문을 등록할 수 있도록 보완했습니다. 등록 성공 후 최신 질문 목록으로 이동합니다.",
    reason: "입력 오류를 등록 요청 전에 확인하고, 선택 입력 때문에 등록이 막히거나 등록 결과를 확인하기 어려운 상황을 줄이기 위해서입니다.",
    evidence: "지식센터 질문 등록 화면에서 본문 글자수, 필수 입력 안내와 관련 계산기 선택사항을 확인할 수 있습니다. 글자수는 줄바꿈·유니코드 정규화와 앞뒤 공백 제거 후 코드포인트 기준으로 계산합니다.",
    href: "/knowledge/",
  },
  {
    date: "2026년 10월 5일",
    target: "지식센터 질문 목록·상세와 작성 화면 개선",
    change: "공개 질문 목록에서 검색·카테고리 선택·페이지 이동을 제공하고, 질문 상세에서 공식답변과 관련 계산기·관련 질문을 확인할 수 있도록 화면을 정리했습니다. 질문 작성 화면의 입력 안내와 사용 흐름도 보완했습니다.",
    reason: "질문을 찾고 답변과 연결된 계산기를 살펴보는 과정을 단순하게 하고, 새 질문을 작성할 때 입력 기준을 이해하기 쉽게 안내하기 위해서입니다.",
    evidence: "지식센터 목록의 검색·카테고리·페이지 이동, 공개 질문 상세의 공식답변·관련 링크, 질문 작성 화면의 입력 안내에서 확인할 수 있습니다.",
    href: "/knowledge/",
  },
  {
    date: "2026년 9월 16일",
    target: "사이트 저작권자 표기 통일",
    change: "공통 푸터의 저작권자 표기를 줄기Dev로 통일했습니다. 서비스 이름은 계산박스를 유지합니다.",
    reason: "운영 주체와 서비스 이름을 구분하고, 소개·이용약관·푸터의 안내를 일관되게 제공하기 위해서입니다.",
    evidence: "홈페이지와 계산기 페이지의 공통 푸터, 이용약관의 저작권 안내에서 확인할 수 있습니다.",
    href: "/terms/",
  },
] as const;

const baseUpdates = [
  {
    date: "2026년 8월 24일",
    target: "물타기·평단가 추가매수 시나리오 비교",
    change: "추가매수 전후의 보유수량·평균단가·총 투입원금 변화와 두 가지 사용자 입력 조건을 비교하는 기능을 추가했습니다.",
    reason: "새 평균단가 하나뿐 아니라 추가 투입금과 평균단가 변화율을 함께 확인할 수 있도록 하기 위해서입니다.",
    evidence: "물타기·평단가 계산기 결과에서 전후 비교, 입력 순서의 시나리오 A·B, 현재가 기준 평균단가 도달 필요 변화율을 확인할 수 있습니다.",
    href: "/calculators/average-price/",
  },
  {
    date: "2026년 8월 24일",
    target: "계산기 검색과 핵심 결과 판단 안내",
    change: "21개 계산기를 이름·분류·사용 상황으로 찾는 로컬 검색을 추가하고, 핵심 계산기 8개의 결과 화면에 실제 입력과 계산 결과에 따른 적용 조건·변동 요인·확인 자료를 연결했습니다.",
    reason: "필요한 계산기를 빠르게 찾고, 계산값을 받은 뒤 실제 자료와 비교하거나 다음 판단에 활용할 수 있도록 하기 위해서입니다.",
    evidence: "계산기 목록의 검색·초기화·결과 없음 화면과 연봉, 4대보험, 대출, DSR, 예금·적금, 퇴직금, 실업급여, 근로·자녀장려금 결과 화면에서 확인할 수 있습니다.",
    href: "/calculators/",
  },
  {
    date: "2026년 8월 13일",
    target: "계산박스 상표등록출원 및 브랜드 식별 신호",
    change: "계산박스 상표등록출원을 완료하고, 홈페이지의 브랜드·공식 도메인 안내와 WebSite·Organization 구조화 데이터를 정리했습니다.",
    reason: "계산박스와 공식 웹사이트 gyesanbox.kr의 관계를 일관되게 안내하고 검색 서비스가 사이트의 브랜드 식별 신호를 이해하는 데 참고할 수 있도록 하기 위해서입니다.",
    evidence: "홈페이지·소개·이용약관의 브랜드 안내와 상표 출원 중 표시, 홈페이지 구조화 데이터에서 확인할 수 있습니다. 이 변경은 검색 노출 또는 사이트명 반영을 보장하지 않습니다.",
    href: "/",
  },
  {
    date: "2026년 8월 9일",
    target: "신규 계산기 10개 공개",
    change: "ROAS, 예금·적금, 물타기·평단가, 카드 할부, 부동산 중개보수, 자동차 유지비, 연장·야간·휴일근로수당, 청년미래적금, DSR, 근로·자녀장려금 계산기를 공개해 당시 제공 계산기를 총 20개로 확대했습니다.",
    reason: "생활·금융·근로·사업·주거 영역에서 자주 찾는 계산을 공개 계산기 목록과 사이트맵에서 바로 이용할 수 있도록 공개 범위를 확장했습니다.",
    evidence: "해당 공개 시점의 계산기 목록과 각 페이지에서 20개 계산기의 입력·결과·기준 설명을 확인했습니다. 이후 국비지원 자격증 취득비용 계산기가 추가되어 현재 공개 수는 21개입니다.",
    href: "/calculators/",
  },
  {
    date: "2026년 8월 9일",
    target: "DSR 공식 부채 산정·스트레스 DSR 정책",
    change: "대출별 공식 부채 산정 방식과 2026년 하반기 스트레스 DSR 정책 기준을 계산기에 반영했습니다.",
    reason: "기존·신규 대출의 산정만기와 스트레스 금리를 구분해 예상 DSR 결과의 계산 전제를 명확히 하기 위해서입니다.",
    evidence: "DSR 계산기 페이지의 정책 기준일, 적용 범위와 공식 출처, 대출별 부채 산정 결과를 확인할 수 있습니다.",
    href: "/calculators/dsr/",
  },
  {
    date: "2026년 8월 9일",
    target: "연장·야간·휴일근로수당 가산수당 합계",
    change: "가산수당 합계에서 통상임금 기본분을 제외하고 실제 법정 가산분만 표시하도록 계산을 수정했습니다.",
    reason: "총 예상 지급액과 가산수당 합계를 구분해 중복·과대 표시를 제거하기 위해서입니다.",
    evidence: "연장·야간·휴일근로 중복 입력 대표 fixture에서 총 예상 지급액 200,000원, 가산수당 합계 80,000원을 확인할 수 있습니다.",
    href: "/calculators/overtime-pay/",
  },
  {
    date: "2026년 8월 9일",
    target: "부동산 중개보수 공식 출처·적용 범위",
    change: "거래 유형과 중개사무소 소재지 관할 시·도 기준, 상한보수·실제 지급액·부가세 구분과 공식 출처를 보강했습니다.",
    reason: "지역별 조례와 거래 유형에 따라 달라지는 중개보수 계산의 적용 범위를 결과와 함께 확인할 수 있도록 하기 위해서입니다.",
    evidence: "중개보수 계산기에서 거래 유형별 상한액, 부가세 안내와 공식 출처 링크를 확인할 수 있습니다.",
    href: "/calculators/brokerage-fee/",
  },
  {
    date: "2026년 7월 27일",
    target: "전세 vs 월세 비교 계산기 기준금리·전환율",
    change: "한국은행 기준금리 기본값을 연 2.50%에서 2.75%로, 법정 참고 전환율을 연 4.50%에서 4.75%로 갱신했습니다.",
    reason: "2026년 7월 16일 한국은행 통화정책방향 결정과 시행령상 가산 이율·법정 상한 구조를 현재 기준으로 반영하기 위해서입니다.",
    evidence: "사이트 기준 확인일은 2026년 7월 27일이며, 한국은행 기준금리 결정일은 2026년 7월 16일입니다. 시행령상 가산 이율 2.00%와 법정 상한율 10.00%는 유지했고, 비교 계산 구조와 사용자가 입력하는 전세대출금리는 변경하지 않았습니다.",
    href: "/calculators/rent-vs-jeonse/",
  },
  {
    date: "2026년 7월 13일",
    target: "4대보험 국민연금 절사·보험료율 표시",
    change: "국민연금 기준소득월액 산정과 보험료율 표시를 보완했습니다.",
    reason: "계산 결과와 기준 설명이 적용 규칙 및 표시 수치와 일치하도록 하기 위해서입니다.",
    evidence: "신고 소득월액 1,000원 미만 절사와 근로자 국민연금 보험료 10원 미만 절사를 적용하고, 2026년 7월 기준 하한 410,000원·상한 6,590,000원을 확인했습니다. 장기요양보험료율은 13.14%, 고용보험 근로자 부담률은 0.9%로 표시하도록 정규화했습니다.",
    href: "/calculators/social-insurance/",
  },
  {
    date: "2026년 7월 12일",
    target: "육아휴직급여 계산기",
    change: "육아휴직급여 계산기와 일반·특례 조건, 공식 출처 및 제외 범위를 공개 목록에 반영했습니다.",
    reason: "월 통상임금과 휴직 기간에 따른 예상액의 계산 전제를 함께 확인할 수 있도록 했습니다.",
    evidence: "계산기 페이지에 2026-07-01 기준일과 공식 출처가 기록되어 있습니다.",
    href: "/calculators/parental-leave/",
  },
  {
    date: "2026년 7월 12일",
    target: "전세 vs 월세 비교 계산기",
    change: "전세·월세 비교 계산기와 기준 설명, 공식 출처를 공개 목록에 반영했습니다.",
    reason: "보증금 기회비용과 대출 이자·월세·관리비를 같은 기간 기준으로 비교할 수 있도록 했습니다.",
    evidence: "현재 페이지에 2026-07-12 기준일과 확인한 공식 자료가 표시됩니다.",
    href: "/calculators/rent-vs-jeonse/",
  },
  {
    date: "2026년 7월 12일",
    target: "소개·문의 등 신뢰 페이지",
    change: "계산 기준, 참고용 결과, 오류 제보와 운영 범위를 설명하는 콘텐츠를 보강했습니다.",
    reason: "계산 결과의 전제와 수정 요청 경로를 공개 페이지에서 확인할 수 있도록 하기 위해서입니다.",
    evidence: "현재 소개·문의 페이지에서 계산 기준, 오류 제보 방법과 운영 범위를 확인할 수 있습니다.",
    href: "/about/",
  },
  {
    date: "2026년 7월 11일",
    target: "연봉 실수령액 계산기",
    change: "국민연금 기준소득월액 하한 41만원과 상한 659만원, 2026-07-01~2027-06-30 적용 기간을 갱신했습니다.",
    reason: "2026년 7월 적용 기간에 맞춰 공제액 계산과 화면 설명을 일치시켰습니다.",
    evidence: "현재 계산 기준과 계산기 본문에 같은 상·하한, 적용 기간 및 확인일이 기록되어 있습니다.",
    href: "/calculators/salary/",
  },
  {
    date: "2026년 7월 11일",
    target: "실업급여 계산기",
    change: "계산 결과를 복사하고 공유할 때 결과 조건·기준일·안내를 함께 전달하도록 보완했습니다.",
    reason: "결과를 다시 확인하거나 공유할 때 계산의 전제를 잃지 않도록 하기 위해서입니다.",
    evidence: "현재 결과 화면에서 복사·공유 내용에 입력 조건, 계산 결과, 기준일과 공개 페이지 주소가 포함되는 것을 확인했습니다.",
    href: "/calculators/unemployment/",
  },
  {
    date: "2026년 7월 10일",
    target: "2026 4대보험 계산기",
    change: "공개 계산기 페이지와 계산 기준 설명을 추가했습니다.",
    reason: "월 급여와 비과세 금액으로 근로자 부담 보험료를 확인할 수 있도록 공개 범위를 정리했습니다.",
    evidence: "계산기에 적용된 2026년 보험료 기준과 페이지의 공식 출처·기준 확인일 표시를 함께 확인했습니다.",
    href: "/calculators/social-insurance/",
  },
  {
    date: "2026년 7월 10일",
    target: "주휴수당 계산기",
    change: "공개 계산기와 주휴시간·주휴수당 기준 설명을 추가했습니다.",
    reason: "시급과 소정근로 조건을 입력해 예상 주휴 관련 금액을 확인할 수 있도록 했습니다.",
    evidence: "페이지의 2026-07-10 기준일과 공식 출처, 14시간·15시간 경계 및 주휴시간 상한 검사를 확인했습니다.",
    href: "/calculators/labor-pay/",
  },
  {
    date: "2026년 7월 10일",
    target: "부가세 계산기",
    change: "부가세 계산기를 홈·계산기 목록·공개 사이트맵에 반영했습니다.",
    reason: "공급가액 또는 합계금액을 기준으로 매출세액과 예상 납부세액을 확인할 수 있게 공개 구성을 정리했습니다.",
    evidence: "현재 페이지의 10% 일반과세자 기준 설명, 공식 출처와 기준일 표시를 확인했습니다.",
    href: "/calculators/vat-profit/",
  },
  {
    date: "2026년 6월 25일",
    target: "퇴직금 계산기",
    change: "평균임금·통상임금 기준 설명과 공식 예제 재현 내용을 계산기 페이지에 추가했습니다.",
    reason: "예상 퇴직금의 계산 전제와 산정 과정을 결과 화면과 함께 확인할 수 있도록 했습니다.",
    evidence: "입사일·퇴직일과 퇴직 전 임금 입력을 사용하는 계산 화면에 기준 설명과 공식 예제가 함께 반영된 변경을 확인했습니다.",
    href: "/calculators/severance/",
  },
  {
    date: "2026년 6월 22일",
    target: "대출 이자 계산기",
    change: "상환 방식별 계산 기준 설명과 월별 상환 일정 안내를 보완했습니다.",
    reason: "원리금균등·원금균등·만기일시상환 결과의 차이와 계산 전제를 페이지에서 확인할 수 있도록 했습니다.",
    evidence: "세 가지 상환 방식의 설명, 계산 기준일, 상세 안내와 검색·공유 정보가 같은 변경에서 추가된 것을 확인했습니다.",
    href: "/calculators/loan/",
  },
  {
    date: "2026년 6월 19일",
    target: "판매자 마진 계산기",
    change: "판매자 마진 계산 기능과 입력·결과 화면, 계산 기준 설명을 공개 페이지에 반영했습니다.",
    reason: "판매 가격과 비용 항목을 입력해 예상 정산금액과 세전 순이익을 확인할 수 있도록 했습니다.",
    evidence: "판매단가·수량·원가·할인·배송비·수수료·광고비를 반영하는 계산 화면과 기준 콘텐츠가 기존 안내 페이지를 대체한 변경을 확인했습니다.",
    href: "/calculators/seller-margin/",
  },
] as const;

const updates = [
  ...recentUpdates,
  baseUpdates[0],
  baseUpdates[1],
  baseUpdates[2],
  trainingCertificateCostReleaseUpdate,
  ...baseUpdates.slice(3),
];

export default function UpdatesPage() {
  const knowledgePublic = knowledgeBuildGates(process.env).publicEnabled;
  return (
    <>
      <JsonLdScripts items={jsonLdItems} />
      <PolicyPageLayout
        current="/updates/"
        eyebrow="Updates"
        title="계산박스 변경 이력"
        description={description}
      >
        <UpdatesHistory>
          {updates.map((update) => (
          <section key={`${update.date}-${update.target}`}>
            <h2>{update.target}</h2>
            <p><strong>확인·적용 날짜:</strong> {update.date}</p>
            <p><strong>변경한 내용:</strong> {update.change}</p>
            <p><strong>변경 이유:</strong> {update.reason}</p>
            <p><strong>확인 기준:</strong> {update.evidence}</p>
            {(update.href !== "/knowledge/" || knowledgePublic) && (
              <p><a href={update.href}>상세 페이지 보기</a></p>
            )}
          </section>
          ))}
        </UpdatesHistory>
      </PolicyPageLayout>
    </>
  );
}
