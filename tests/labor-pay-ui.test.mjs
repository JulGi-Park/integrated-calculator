import assert from "node:assert/strict";
import { afterEach, before, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});

Object.defineProperties(globalThis, {
  window: { value: dom.window, configurable: true },
  document: { value: dom.window.document, configurable: true },
  navigator: { value: dom.window.navigator, configurable: true },
  HTMLElement: { value: dom.window.HTMLElement, configurable: true },
  HTMLInputElement: { value: dom.window.HTMLInputElement, configurable: true },
  Node: { value: dom.window.Node, configurable: true },
  DOMException: { value: dom.window.DOMException, configurable: true },
  getComputedStyle: {
    value: dom.window.getComputedStyle.bind(dom.window),
    configurable: true,
  },
  IS_REACT_ACT_ENVIRONMENT: {
    value: true,
    configurable: true,
    writable: true,
  },
});

const { act, cleanup, render: renderBase, screen, within, fireEvent } = await import(
  "@testing-library/react"
);
const userEvent = (await import("@testing-library/user-event")).default;
const { LaborPayCalculator } = await import(
  "../components/calculators/LaborPayCalculator.tsx"
);
const React = await import("react");
const { LaborPayYearProvider } = await import("../components/calculators/LaborPayYearProvider.tsx");
const { LaborPayContent } = await import("../components/calculators/LaborPayContent.tsx");
function render(element) {
  return renderBase(React.createElement(LaborPayYearProvider, null, element));
}

beforeEach((context) => {
  context.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-28T03:00:00Z") });
});

before(() => {
  globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
});

afterEach(() => {
  cleanup();
  delete navigator.clipboard;
  delete navigator.share;
});

async function settleMount() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function replaceValue(user, label, value) {
  const input = screen.getByLabelText(label);
  await user.clear(input);

  if (value !== "") {
    await user.type(input, value);
  }
}

test("기본 입력 필드와 월 환산 선택을 표시한다", async () => {
  render(React.createElement(LaborPayCalculator));
  await settleMount();

  assert.equal(screen.getByLabelText("시급").value, "10320");
  assert.equal(screen.getByLabelText("1주 소정근로시간").value, "40");
  assert.equal(screen.getByLabelText("1주 실제 근로시간").value, "40");
  assert.equal(screen.getByLabelText("통상근로자 기준 주 근로일 수").value, "5");
  assert.ok(screen.getByRole("button", { name: "2026 최저임금 적용" }));
  assert.ok(screen.getByLabelText("월 환산 표시"));
  assert.equal(
    screen.getByRole("button", { name: "개근" }).getAttribute("aria-pressed"),
    "false",
  );
});

test("정상 입력을 계산해 결과 요약과 상세 계산 내역을 표시한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(LaborPayCalculator));

  await replaceValue(user, "시급", "10320");
  await replaceValue(user, "1주 소정근로시간", "20");
  await replaceValue(user, "1주 실제 근로시간", "20");
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "5");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));

  const result = screen.getByRole("region", { name: "주휴수당 계산 결과" });
  assert.ok(within(result).getByText("지급 요건 충족 가능"));
  assert.ok(within(result).getByText("41,280원"));
  assert.ok(within(result).getByText("4시간"));
  assert.ok(within(result).getByText("주휴시간 계산식"));
  assert.ok(within(result).getByText("적용 소정근로일 수"));
});

test("주 6일 입력은 실제 소정근로일 수로 주휴시간 계산식을 표시한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(LaborPayCalculator));

  await replaceValue(user, "1주 소정근로시간", "18");
  await replaceValue(user, "1주 실제 근로시간", "18");
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "6");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));

  const result = screen.getByRole("region", { name: "주휴수당 계산 결과" });
  assert.ok(within(result).getByText("3시간"));
  assert.ok(within(result).getByText("1주 소정근로시간 ÷ 통상근로자 기준 주 소정근로일 수(6일 가정)"));
});

test("필수값 누락과 음수 입력 오류를 필드별로 표시한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(LaborPayCalculator));

  await replaceValue(user, "시급", "");
  await replaceValue(user, "1주 실제 근로시간", "-1");
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));

  assert.ok(screen.getByText("시급 값을 숫자로 입력해 주세요."));

  assert.ok(screen.getByText("실제 근로시간은 0 이상으로 입력해 주세요."));
  assert.ok(screen.getByText("소정근로일 개근 여부를 선택해 주세요."));
  assert.equal(screen.getByLabelText("시급").getAttribute("aria-invalid"), "true");
});

test("일반 근로형태 범위를 벗어난 소정근로시간은 계산하지 않는다", async () => {
  const user = userEvent.setup();
  render(React.createElement(LaborPayCalculator));

  await replaceValue(user, "1주 소정근로시간", "20");
  await replaceValue(user, "1주 실제 근로시간", "20");
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "2");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));

  assert.ok(
    screen.getByText(
      "1일 평균 소정근로시간은 8시간 이하로 입력해 주세요. 탄력적·교대제 등 특수 근무형태는 이 계산기의 안내 범위에 포함되지 않습니다.",
    ),
  );
});

test("개근 아님 선택과 다시 계산 버튼이 동작한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(LaborPayCalculator));

  await replaceValue(user, "통상근로자 기준 주 근로일 수", "5");
  await user.click(screen.getByRole("button", { name: "개근 아님" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));

  assert.ok(screen.getByText("지급 요건 미충족"));
  assert.ok(screen.getByText("0원"));

  await user.click(screen.getByRole("button", { name: "다시 계산" }));
  assert.equal(screen.queryByText("지급 요건 미충족"), null);
});

test("결과 복사와 공유 fallback이 동작한다", async () => {
  const user = userEvent.setup();
  const writes = [];
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (text) => writes.push(text) },
    configurable: true,
  });

  render(React.createElement(LaborPayCalculator));
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "5");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  await user.click(screen.getByRole("button", { name: "결과 복사" }));

  assert.match(writes.at(-1), /주휴수당 계산 결과/);
  assert.ok(screen.getByText("계산 결과를 복사했습니다."));

  await user.click(screen.getByRole("button", { name: "공유" }));
  assert.match(writes.at(-1), /예상 주휴수당/);
});

test("Web Share 지원 환경에서는 native share를 호출한다", async () => {
  const user = userEvent.setup();
  const shares = [];
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async () => assert.fail("clipboard fallback should not run") },
    configurable: true,
  });
  Object.defineProperty(navigator, "share", {
    value: async (payload) => shares.push(payload),
    configurable: true,
  });

  render(React.createElement(LaborPayCalculator));
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "5");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  await user.click(screen.getByRole("button", { name: "공유" }));

  assert.equal(shares.length, 1);
  assert.equal(shares[0].title, "주휴수당 계산 결과");
  assert.match(shares[0].text, /예상 주휴수당/);
  assert.ok(screen.getByText("공유 창을 열었습니다."));
});

test("입력 수정 후 재계산하면 최신 결과로 갱신한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(LaborPayCalculator));

  await replaceValue(user, "1주 소정근로시간", "20");
  await replaceValue(user, "1주 실제 근로시간", "20");
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "5");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  assert.ok(screen.getByText("41,280원"));

  await replaceValue(user, "1주 소정근로시간", "40");
  assert.ok(
    screen.getByText("입력값이 바뀌었습니다. 다시 계산하면 최신 결과로 갱신됩니다."),
  );

  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  assert.ok(screen.getByText("82,560원"));
  assert.equal(
    screen.queryByText("입력값이 바뀌었습니다. 다시 계산하면 최신 결과로 갱신됩니다."),
    null,
  );
});

test("클립보드 실패 시 짧은 실패 안내를 표시한다", async () => {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async () => Promise.reject(new Error("denied")) },
    configurable: true,
  });

  render(React.createElement(LaborPayCalculator));
  await replaceValue(user, "통상근로자 기준 주 근로일 수", "5");
  await user.click(screen.getByRole("button", { name: "개근" }));
  await user.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  await user.click(screen.getByRole("button", { name: "결과 복사" }));

  assert.ok(
    screen.getByText("클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요."),
  );
  assert.equal(screen.queryByText("주휴수당 계산 결과"), null);
});

test("연도 왕복은 기본 시급·예시를 갱신하고 수동 입력은 보존한다", async () => {
  render(React.createElement(React.Fragment, null,
    React.createElement(LaborPayCalculator), React.createElement(LaborPayContent)));
  await settleMount();
  fireEvent.click(screen.getByRole("button", { name: "2027년" }));
  assert.equal(screen.getByLabelText("시급").value, "10700");
  assert.ok(screen.getByRole("button", { name: "2027 최저임금 적용" }));
  assert.ok(screen.getByText("42,800원"));
  fireEvent.click(screen.getByRole("button", { name: "2026년" }));
  assert.equal(screen.getByLabelText("시급").value, "10320");
  assert.ok(screen.getByText("41,280원"));
  fireEvent.change(screen.getByLabelText("시급"), { target: { value: "12000" } });
  fireEvent.click(screen.getByRole("button", { name: "2027년" }));
  assert.equal(screen.getByLabelText("시급").value, "12000");
  fireEvent.click(screen.getByRole("button", { name: "2027 최저임금 적용" }));
  assert.equal(screen.getByLabelText("시급").value, "10700");
});

test("2027 UI 계산·월환산·공유가 일치하고 연도 변경 시 이전 공유를 막는다", async () => {
  const writes = [];
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text) => writes.push(text) }, configurable: true });
  render(React.createElement(LaborPayCalculator));
  await settleMount();
  fireEvent.click(screen.getByRole("button", { name: "2027년" }));
  for (const label of ["1주 소정근로시간", "1주 실제 근로시간"]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: "21" } });
  }
  fireEvent.click(screen.getByRole("button", { name: "개근" }));
  fireEvent.click(screen.getByLabelText("월 환산 표시"));
  fireEvent.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  assert.ok(screen.getByText("44,940원"));
  assert.ok(screen.getByText("2,236,300원"));
  fireEvent.click(screen.getByRole("button", { name: "결과 복사" }));
  await settleMount();
  assert.match(writes[0], /적용 연도: 2027년/);
  assert.match(writes[0], /44,940원/);
  fireEvent.click(screen.getByRole("button", { name: "2026년" }));
  assert.equal(screen.getByRole("button", { name: "공유" }).disabled, true);
  fireEvent.click(screen.getByRole("button", { name: "주휴수당 계산하기" }));
  assert.ok(screen.getByText("43,344원"));
});

test("시행 후 접속은 한국 시간 기준 2027 기본 시급을 선택한다", async (context) => {
  context.mock.timers.setTime(Date.parse("2026-12-31T15:00:00Z"));
  render(React.createElement(LaborPayCalculator));
  await settleMount();
  assert.equal(screen.getByRole("button", { name: "2027년" }).getAttribute("aria-pressed"), "true");
  assert.equal(screen.getByLabelText("시급").value, "10700");
});

test("자정 복귀 시 자동 연도는 전환하고 수동 시급은 보존한다", async (context) => {
  context.mock.timers.setTime(Date.parse("2026-12-31T14:59:59Z"));
  render(React.createElement(LaborPayCalculator));
  await settleMount();
  fireEvent.change(screen.getByLabelText("시급"), { target: { value: "12000" } });
  fireEvent.change(screen.getByLabelText("시급"), { target: { value: "10320" } });
  context.mock.timers.setTime(Date.parse("2026-12-31T15:00:00Z"));
  fireEvent(window, new window.Event("focus"));
  assert.equal(screen.getByRole("button", { name: "2027년" }).getAttribute("aria-pressed"), "true");
  assert.equal(screen.getByLabelText("시급").value, "10320");
});

test("2026 명시 선택은 자정 이후에도 유지한다", async (context) => {
  render(React.createElement(LaborPayCalculator));
  await settleMount();
  fireEvent.click(screen.getByRole("button", { name: "2026년" }));
  context.mock.timers.setTime(Date.parse("2026-12-31T15:00:00Z"));
  fireEvent(document, new window.Event("visibilitychange"));
  assert.equal(screen.getByRole("button", { name: "2026년" }).getAttribute("aria-pressed"), "true");
  assert.equal(screen.getByLabelText("시급").value, "10320");
});

test("열어 둔 화면은 한국 시간 자정 타이머로 기본값을 전환한다", async (context) => {
  context.mock.timers.reset();
  context.mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-12-31T14:59:59.999Z") });
  render(React.createElement(LaborPayCalculator));
  await settleMount();
  assert.equal(screen.getByLabelText("시급").value, "10320");
  await act(async () => context.mock.timers.tick(1));
  assert.equal(screen.getByLabelText("시급").value, "10700");
});

test("2026 정적 HTML을 2027에 hydrate해도 불일치 없이 새 기본값을 표시한다", async (context) => {
  const { renderToString } = await import("react-dom/server");
  const { hydrateRoot } = await import("react-dom/client");
  const element = React.createElement(LaborPayYearProvider, null, React.createElement(LaborPayCalculator));
  const container = document.createElement("div");
  container.innerHTML = renderToString(element);
  assert.match(container.innerHTML, /value="10320"/);
  document.body.appendChild(container);
  context.mock.timers.setTime(Date.parse("2026-12-31T15:00:00Z"));
  const errors = [];
  let root;
  try {
    await act(async () => { root = hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error.message) }); });
    assert.deepEqual(errors, []);
    assert.equal(within(container).getByLabelText("시급").value, "10700");
  } finally {
    await act(async () => root?.unmount());
    container.remove();
  }
});
