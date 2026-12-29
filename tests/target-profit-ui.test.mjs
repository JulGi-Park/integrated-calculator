import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body></body></html>", {url:"http://localhost/"});
for (const key of ["window","document","navigator","HTMLElement","HTMLInputElement","Node","DOMException"]) Object.defineProperty(globalThis,key,{value:key==="window"?dom.window:dom.window[key],configurable:true});
Object.defineProperty(globalThis,"IS_REACT_ACT_ENVIRONMENT",{value:true,configurable:true,writable:true});
const {render,screen,act,cleanup,waitFor,fireEvent}=await import("@testing-library/react");
const React=await import("react");
const {SellerMarginCalculator}=await import("../components/calculators/SellerMarginCalculator.tsx");
const {SELLER_MARGIN_STORAGE_KEY}=await import("../components/calculators/sellerMarginClientUtils.ts");
afterEach(()=>{cleanup();window.localStorage.clear();});
async function start({cost="20000",fee="10",pay="0"}={}){
  render(React.createElement(SellerMarginCalculator));await act(async()=>{await Promise.resolve()});
  for(const [label,value] of [["상품 판매단가","30000"],["상품 1개당 원가",cost],["플랫폼 수수료율",fee],["결제 수수료율",pay]]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
  fireEvent.click(screen.getByRole("button",{name:"계산하기",exact:true}));
  assert.ok(screen.getByRole("heading",{name:"목표 수익 방어판"}));
  fireEvent.change(screen.getByLabelText("목표 순이익률"),{target:{value:"20"}});
  fireEvent.change(screen.getByLabelText("탐색할 판매가 상한"),{target:{value:"100000"}});
}
test("real current calculation drives exact target comparison; goal edits clear prior comparison and never store target inputs",async()=>{
 await start();
 const before=window.localStorage.getItem(SELLER_MARGIN_STORAGE_KEY);
 fireEvent.click(screen.getByRole("button",{name:"목표 판매가 찾기"}));
 await waitFor(()=>assert.ok(screen.getByText("28,572원",{exact:true})),{timeout:10000});
 assert.ok(screen.getByText("28,571원",{exact:true}));assert.ok(screen.getByText("목표 미달",{exact:true}));
 assert.equal(window.localStorage.getItem(SELLER_MARGIN_STORAGE_KEY),before);
 fireEvent.change(screen.getByLabelText("목표 순이익률"),{target:{value:"25"}});
 assert.equal(screen.queryByText("28,572원",{exact:true}),null);
 fireEvent.change(screen.getByLabelText("상품 1개당 원가"),{target:{value:"21000"}});
 assert.equal(screen.queryByRole("heading",{name:"목표 수익 방어판"}),null);
});
test("cancel stops a bounded long scan and source reset suppresses target result",async()=>{
 await start({fee:"100",pay:"100"});
 fireEvent.click(screen.getByRole("button",{name:"목표 판매가 찾기"}));
 fireEvent.click(screen.getByRole("button",{name:"탐색 취소"}));
 await waitFor(()=>assert.ok(screen.getByText("탐색을 취소했어요.",{exact:true})));
 assert.equal(screen.queryByText("입력한 상한 내 목표 미달",{exact:true}),null);
 fireEvent.click(screen.getByRole("button",{name:"초기화",exact:true}));assert.equal(screen.queryByRole("heading",{name:"목표 수익 방어판"}),null);
});
test("existing calculator may return a valid unsupported multi-unit order but target panel explains constraints",async()=>{
 render(React.createElement(SellerMarginCalculator));await act(async()=>{await Promise.resolve()});
 for(const [label,value] of [["상품 판매단가","30000"],["상품 1개당 원가","20000"],["판매수량","2"]]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.click(screen.getByRole("button",{name:"계산하기",exact:true}));
 assert.ok(screen.getByRole("heading",{name:"목표 수익 방어판"}));
 assert.ok(screen.getByText("1개 주문, 판매자 할인·고객 배송비 0원 조건에서만 탐색할 수 있어요.",{exact:true}));
 assert.equal(screen.queryByRole("button",{name:"목표 판매가 찾기"}),null);
});
