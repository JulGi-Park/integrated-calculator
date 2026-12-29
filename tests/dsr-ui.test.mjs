import assert from "node:assert/strict";
import { afterEach, before, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/calculators/dsr/",
});

Object.defineProperties(globalThis, {
  window: { value: dom.window, configurable: true },
  document: { value: dom.window.document, configurable: true },
  navigator: { value: dom.window.navigator, configurable: true },
  HTMLElement: { value: dom.window.HTMLElement, configurable: true },
  HTMLInputElement: { value: dom.window.HTMLInputElement, configurable: true },
  Node: { value: dom.window.Node, configurable: true },
  DOMException: { value: dom.window.DOMException, configurable: true },
  getComputedStyle: { value: dom.window.getComputedStyle.bind(dom.window), configurable: true },
  IS_REACT_ACT_ENVIRONMENT: { value: true, configurable: true, writable: true },
});

const { act, cleanup, render, screen, waitFor } = await import("@testing-library/react");
const userEvent = (await import("@testing-library/user-event")).default;
const { DsrCalculator } = await import("../components/calculators/DsrCalculator.tsx");
const React = await import("react");

before(() => {
  globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
});

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete navigator.clipboard;
});

async function settleMount() {
  await act(async () => Promise.resolve());
}

async function replaceValue(user, label, value) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  await user.type(field, value);
}

test("DSR 공식 산정 입력과 결과 항목을 렌더링한다", async () => {
  render(React.createElement(DsrCalculator));
  await settleMount();
  assert.ok(screen.getByLabelText("신규 대출 종류"));
  assert.ok(screen.getByLabelText("기존 대출 연간 DSR 원리금"));
  assert.ok(screen.getByText(/이미 합계에 들어 있다면 중복해 더하지 마세요/));
  assert.ok(screen.getByLabelText("금리상승 시나리오"));
  assert.ok(screen.getByLabelText("담보물 지역"));
  assert.ok(screen.getByLabelText("금리 유형"));
  assert.ok(screen.getByRole("radio", { name: /일부 분할/ }));
  assert.ok(screen.getByText(/공식 정책 자동값이 아닙니다/));
});

test("전세보증금담보대출과 전세자금대출을 UI 안내에서 구분한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(DsrCalculator));
  await settleMount();
  await user.selectOptions(screen.getByLabelText("신규 대출 종류"), "leaseDepositSecured");
  assert.ok(screen.getByText(/일반 전세자금대출과 다른 유형입니다/));
  assert.ok(screen.getByText(/산정만기는 4년입니다/));
});

test("신용대출 일시상환 P1 fixture를 UI에서 계산한다", async () => {
  const user = userEvent.setup();
  render(React.createElement(DsrCalculator));
  await settleMount();
  await user.selectOptions(screen.getByLabelText("신규 대출 종류"), "credit");
  await user.click(screen.getByRole("radio", { name: /만기일시/ }));
  await replaceValue(user, "연소득", "100000000");
  await replaceValue(user, "기존 대출 연간 DSR 원리금", "0");
  await replaceValue(user, "신규 대출 금액", "100000000");
  await replaceValue(user, "신규 대출 연 금리", "4.8");
  await replaceValue(user, "신규 대출 기간", "60");
  await user.click(screen.getByRole("button", { name: "DSR 계산" }));

  assert.ok(screen.getAllByText("24.8%").length >= 2);
  assert.ok(screen.getByText("20,000,000원"));
  assert.ok(screen.getAllByText("4,800,000원").length >= 2);
  assert.ok(screen.getAllByText("24,800,000원").length >= 1);
  assert.ok(screen.getByText("60개월"));
  assert.ok(screen.getByText("전체 신용대출 잔액"));
  assert.ok(screen.getByText("공식 스트레스 DSR"));
  assert.ok(screen.getByText(/1억원 이하이므로/));
});

test("결과 복사와 초기화가 공식 산정 결과를 유지한다", async () => {
  let copiedText = "";
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (value) => { copiedText = value; } },
    configurable: true,
  });
  render(React.createElement(DsrCalculator));
  await settleMount();
  await user.click(screen.getByRole("button", { name: "DSR 계산" }));
  await user.click(screen.getByRole("button", { name: "결과 복사" }));
  await waitFor(() => assert.match(copiedText, /DSR 산정 연간 원금/));
  assert.match(copiedText, /사용자 금리상승 시나리오/);
  assert.match(copiedText, /공식 스트레스 DSR/);

  await user.click(screen.getByRole("button", { name: "다시 계산" }));
  assert.ok(screen.getByText(/조건을 입력하면 일반 DSR/));
  assert.equal(screen.getByLabelText("신규 대출 종류").value, "mortgage");
});

test("DSR result cards and copied result use exact direction and stale copy is refused", async () => {
  let copied="";
  const user=userEvent.setup();
  Object.defineProperty(navigator,"clipboard",{value:{writeText:async v=>{copied=v;}},configurable:true});
  render(React.createElement(DsrCalculator)); await settleMount();
  const set=async(id,value)=>{let el=document.getElementById(id);await user.clear(el);await user.type(el,value);};
  await set("annualIncome","99999999.5");
  await set("existingAnnualDebtPayment","39999999");
  await set("newLoanPrincipal","1");
  await set("annualInterestRate","0");
  await set("termMonths","12");
  await set("stressInterestRate","0");
  await user.selectOptions(document.getElementById("interestRateType"),"fixed");
  await user.click(screen.getByRole("button",{name:"DSR 계산"}));
  const body=document.body.textContent;
  assert.ok(body.includes("한도 초과"));
  assert.ok(body.includes("0.01%p 미만"));
  assert.ok(body.includes("1원 미만"));
  await user.click(screen.getByRole("button",{name:"결과 복사"}));
  assert.ok(copied.includes("한도 초과"));
  assert.ok(copied.includes("1원 미만"));
  const prior=copied;
  await set("annualIncome","100000000");
  await user.click(screen.getByRole("button",{name:"결과 복사"}));
  assert.equal(copied,prior);
});

test("DSR UI and copy reject false zero-gap labels on both exact sides", async () => {
  let copied="";
  const user=userEvent.setup();
  Object.defineProperty(navigator,"clipboard",{value:{writeText:async v=>{copied=v;}},configurable:true});
  render(React.createElement(DsrCalculator)); await settleMount();
  const set=async(id,value)=>{let el=document.getElementById(id);await user.clear(el);await user.type(el,value);};
  await set("annualIncome","60000000");
  await set("newLoanPrincipal","1");
  await set("annualInterestRate","0");
  await set("termMonths","12");
  await set("stressInterestRate","0");
  await user.selectOptions(document.getElementById("interestRateType"),"fixed");
  for (const [existing,limit,direction] of [
    ["17996999","30.005","\ud55c\ub3c4 \uc774\ub0b4 \u00b7 \uc5ec\uc720"],
    ["18002999","30.015","\ud55c\ub3c4 \uc774\ub0b4 \u00b7 \uc5ec\uc720"],
    ["18092999","30.145","\ud55c\ub3c4 \ucd08\uacfc"],
  ]) {
    await set("existingAnnualDebtPayment",existing); await set("dsrLimitRate",limit);
    await user.click(screen.getByRole("button",{name:"DSR \uacc4\uc0b0"}));
    const expected=direction+" 0.01%p \uc774\uc0c1 (\ubc18\uc62c\ub9bc \uc804 \uae30\uc900)";
    assert.equal(screen.getAllByText(expected).length,4);
    const cards=[...document.querySelectorAll('[aria-labelledby="dsr-result-heading"] article')].slice(0,3);
    assert.equal(cards.length,3);
    assert.ok(cards.every(card=>card.textContent.includes(expected)));
    assert.ok(!document.body.textContent.includes("\uc57d 0%p (\ud45c\uc2dc\uac12 \uae30\uc900)"));
    await user.click(screen.getByRole("button",{name:"\uacb0\uacfc \ubcf5\uc0ac"}));
    assert.equal(copied.split(expected).length-1,3);
    assert.ok(!copied.includes("\uc57d 0%p (\ud45c\uc2dc\uac12 \uae30\uc900)"));
  }
});
