import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import SalaryPageModule from "../app/calculators/salary/page.tsx";

const SalaryPage = SalaryPageModule.default ?? SalaryPageModule;
const document = new JSDOM(renderToStaticMarkup(createElement(SalaryPage))).window.document;
function guide() {
  const headings = [...document.querySelectorAll("h2")].filter(node => node.textContent === "월급의 시간표 사용 안내");
  assert.equal(headings.length, 1, "initial SSR must expose one discoverable guide heading before calculation");
  const section = headings[0].closest("section");
  assert.equal(section.getAttribute("aria-labelledby"), headings[0].id);
  assert.ok(headings[0].id);
  assert.equal(section.closest("[hidden], [inert], details, [aria-hidden='true']"), null);
  return section;
}

test("initial salary SSR explains access, explicit work time and alternate budgets without calculating", () => {
  const section = guide();
  assert.match(section.textContent, /실수령액을 계산한 뒤/);
  for (const concept of ["실제 월 유급 근무시간", "고정비", "월 목표저축", "A/B", "대응시간"]) assert.ok(section.textContent.includes(concept));
  assert.match(section.textContent, /209시간을 자동으로 가정하지/);
  assert.equal(section.querySelectorAll("input, button, form, a").length, 0, "guide must not duplicate the calculator or add links");
  assert.equal(document.querySelectorAll("h1").length, 1);
  assert.equal(document.querySelector("input[name='workMinutes']"), null, "interactive panel remains conditional on an actual salary result");
});

test("SSR exposes the hand-checked hypothetical budget example and time difference", () => {
  const text = guide().textContent.replace(/\s+/g, " ");
  for (const value of ["가상 예시", "240만원", "160시간", "1만 5,000원", "고정비 160만원", "월 목표저축 40만원", "A 55만원", "15만원 부족", "B 40만원", "균형", "10시간"]) assert.ok(text.includes(value), `missing readable example: ${value}`);
});

test("SSR explains optional goal duration assumptions and prevents extra-income interpretation", () => {
  const text = guide().textContent.replace(/\s+/g, " ");
  for (const phrase of ["선택", "200만원", "25만원", "40만원", "A 8개월", "B 5개월", "매달 전액 저축", "이자", "물가", "실제 근로시간 감소나 추가 소득을 의미하지", "중복"]) assert.ok(text.includes(phrase), `missing condition: ${phrase}`);
});
