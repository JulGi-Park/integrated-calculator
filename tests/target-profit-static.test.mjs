import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import PageModule from "../app/calculators/seller-margin/page.tsx";
const Page=PageModule.default??PageModule;
test("SSR explains target-profit use and actual checked rounding example before user computes",()=>{
 const doc=new JSDOM(renderToStaticMarkup(createElement(Page))).window.document;
 const title=[...doc.querySelectorAll("h2")].find(x=>x.textContent==="목표 수익 방어판 사용 안내");
 assert.ok(title);const guide=title.closest("section");
 for(const val of ["28,572원","28,571원","20.00%","1,998원","1,999원","100,000원"]) assert.ok(guide.textContent.includes(val),val);
 assert.equal(guide.closest("[hidden],details,[aria-hidden='true']"),null);assert.equal(doc.querySelectorAll("h1").length,1);
});
