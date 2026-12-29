# R24 생활경제 선택 실험실 계획
기준 6ec868d, 별도 worktree, 본선 push/배포 금지. 2026-12-29 사용자 승인, R24 Notion/Drive 설계.
- B 공동비용 상한 배분: lib/decision-lab/capped.ts, tests/decision-capped.test.mjs, components/decision-lab/CappedPanel.tsx.
- C 묶음 구매: 별도 basket.ts 및 테스트, BasketPanel. 배송 그룹·무료배송 '이상'·최대 200팩 x2, 정확 동률과 단일팩 대안.
- E 견적 구간: 별도 quote.ts 및 테스트, QuotePanel. 동등사양 확인 필수, unknown 순위 미정.
- A 현금 달력 및 D 실제 방문 이용권: 각각 별도 엔진·컴포넌트·테스트. P1 실제 검수 우선, 2차 진행.
- 공통 fields/validation/CSS, 기존 승인 SalaryTimePanel 토큰 재사용. 개별 도구 anchor SSR 섹션, app/calculators/page.tsx 아래 배치; 21개 공개 계산기 registry와 sitemap 변경 금지. SSR 설명/예제/제약/원본 자체 산술, 검색과 사용자 흐름.
- 유효 입력만 원화/수량 정수 최대 상한 적용, 직접 입력값 URL/서버/스토리지/analytics 전송 금지. 결과 stale 즉시 제거·clear controls·사용자 입력 포커스 오류·44px 터치 및 320/360/390/412/1280 QA.
- 독립 각 5개 baseline vs 신규 real UI tasks 2팀장, 최소4 신규효용 중요오류0. 합성 테스트 직행을 사용자 테스트로 둔갑시키지 않는다.
- 실행: 먼저 테스트 RED → 구현 → GREEN → 해당 UI와 전체 회귀 → full build/기존 audit. 신기능 각 독립 rollback. 정보 안전·독창성 미충족 개별 HOLD. 운영 변경/AdSense 재신청 없음.
