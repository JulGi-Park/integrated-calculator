import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { JSDOM } from "jsdom";
const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"http://localhost/calculators/salary/"});
for(const [name,value]of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,HTMLElement:dom.window.HTMLElement,HTMLInputElement:dom.window.HTMLInputElement,Node:dom.window.Node,DOMException:dom.window.DOMException,getComputedStyle:dom.window.getComputedStyle.bind(dom.window),IS_REACT_ACT_ENVIRONMENT:true})) Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
const {render,screen,cleanup,act}=await import("@testing-library/react");
const userEvent=(await import("@testing-library/user-event")).default;
const React=await import("react");
const {SalaryTimePanel}=await import("../components/calculators/SalaryTimePanel.tsx");
const {SalaryTakeHomeCalculator}=await import("../components/calculators/SalaryTakeHomeCalculator.tsx");
const {SALARY_TAKE_HOME_STORAGE_KEY,serializeSalaryTakeHomeInputs}=await import("../components/calculators/salaryTakeHomeClientUtils.ts");
globalThis.requestAnimationFrame=fn=>setTimeout(fn,0);globalThis.cancelAnimationFrame=clearTimeout;
afterEach(()=>{cleanup();window.localStorage.clear();delete navigator.clipboard;delete navigator.share;});
const props={monthlyNet:2400000,policyYear:2026,sourceRevision:1,salaryStale:false};
const labels=["월 유급 근무시간 (분)","월 고정비","월 목표 저축액","월 선택지출 A","월 선택지출 B","누적 저축 목표액 (선택)"];
async function open(user){await user.click(screen.getByRole("button",{name:"예산과 시간 비교하기"}));}
async function fill(user){for(const [i,v]of ["9600","1600000","400000","550000","400000","2000000"].entries()){await user.type(screen.getByLabelText(labels[i]),v);}}
async function compare(user){await user.click(screen.getByRole("button",{name:"월간 예산 비교하기"}));}
test("optional empty panel uses actual salary source and no default work hours",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTimePanel,props));assert.ok(screen.getByRole("heading",{name:"월급의 시간표"}));await open(user);
 for(const label of labels)assert.equal(screen.getByLabelText(label).value,"");assert.ok(screen.getByText(/2,400,000원.*2026년/));
 assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);
});
test("independent example renders directional money, time, savings and months",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTimePanel,props));await open(user);await fill(user);await compare(user);
 const a=screen.getByRole("region",{name:"선택지 A 결과"}),b=screen.getByRole("region",{name:"선택지 B 결과"});
 assert.match(a.textContent,/250,000원/);assert.match(a.textContent,/150,000원/);assert.match(a.textContent,/8개월/);
 assert.match(b.textContent,/400,000원/);assert.match(b.textContent,/균형/);assert.match(b.textContent,/5개월/);
 assert.ok(screen.getByText(/B → A.*150,000원 증가.*10시간/));
});
test("errors focus the first field and reject exponent notation",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTimePanel,props));await open(user);await compare(user);
 assert.equal(document.activeElement,screen.getByLabelText(labels[0]));assert.equal(screen.getByLabelText(labels[0]).getAttribute("aria-invalid"),"true");
 await fill(user);await user.clear(screen.getByLabelText(labels[1]));await user.type(screen.getByLabelText(labels[1]),"1e3");await compare(user);assert.equal(document.activeElement,screen.getByLabelText(labels[1]));assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);
});
test("budget edits immediately invalidate previous results and reset clears the session form",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTimePanel,props));await open(user);await fill(user);await compare(user);
 await user.type(screen.getByLabelText(labels[3]),"0");assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);
 await user.click(screen.getByRole("button",{name:"예산 입력 지우기"}));for(const label of labels)assert.equal(screen.getByLabelText(label).value,"");
});
test("salary stale/recalculation never silently reconnects old budget results",async()=>{
 const user=userEvent.setup();const view=render(React.createElement(SalaryTimePanel,props));await open(user);await fill(user);await compare(user);
 view.rerender(React.createElement(SalaryTimePanel,{...props,salaryStale:true}));assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);assert.equal(screen.getByRole("button",{name:"월간 예산 비교하기"}).disabled,true);
 view.rerender(React.createElement(SalaryTimePanel,{...props,monthlyNet:2500000,sourceRevision:2}));assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);assert.equal(screen.getByLabelText(labels[0]).value,"9600");await compare(user);assert.match(screen.getByRole("region",{name:"선택지 A 결과"}).textContent,/350,000원/);
});
test("no goal or non-positive saving renders no misleading goal duration",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTimePanel,props));await open(user);await fill(user);await user.clear(screen.getByLabelText(labels[5]));await compare(user);assert.doesNotMatch(screen.getByRole("region",{name:"선택지 A 결과"}).textContent,/개월/);
 await user.type(screen.getByLabelText(labels[5]),"2000000");await user.clear(screen.getByLabelText(labels[1]));await user.type(screen.getByLabelText(labels[1]),"2500000");await compare(user);assert.doesNotMatch(screen.getByRole("region",{name:"선택지 A 결과"}).textContent,/개월/);assert.match(screen.getByRole("region",{name:"선택지 A 결과"}).textContent,/부족/);
});
test("budget interaction does not write storage or perform fetch",async()=>{
 const user=userEvent.setup();let requests=0;const original=globalThis.fetch;globalThis.fetch=async()=>{requests++;throw Error("unexpected request");};
 try{window.localStorage.setItem("unrelated","keep");const before=JSON.stringify({...window.localStorage});render(React.createElement(SalaryTimePanel,props));await open(user);await fill(user);await compare(user);assert.equal(JSON.stringify({...window.localStorage}),before);assert.equal(requests,0);}finally{globalThis.fetch=original;}
});
async function salary(user){await user.type(screen.getByLabelText("연봉"),"36000000");await user.click(screen.getByRole("button",{name:"실수령액 계산하기"}));}
test("real salary integration stays absent initially, preserves copy/share and clears on salary reset",async()=>{
 const user=userEvent.setup();let copied="",shared="";Object.defineProperty(navigator,"clipboard",{value:{writeText:async t=>{copied=t;}},configurable:true});Object.defineProperty(navigator,"share",{value:async d=>{shared=d.text;},configurable:true});
 render(React.createElement(SalaryTakeHomeCalculator));await act(async()=>{await Promise.resolve();});assert.equal(screen.queryByRole("heading",{name:"월급의 시간표"}),null);await salary(user);await open(user);await fill(user);
 const stored=window.localStorage.getItem(SALARY_TAKE_HOME_STORAGE_KEY);assert.equal(Object.keys(JSON.parse(stored).inputs).length,4);
 await compare(user);await user.click(screen.getByRole("button",{name:"결과 복사"}));await user.click(screen.getByRole("button",{name:"공유"}));assert.match(copied,/2,626,698원/);assert.equal(copied,shared);assert.doesNotMatch(copied,/월급의 시간표|선택지출|9,600/);assert.equal(window.localStorage.getItem(SALARY_TAKE_HOME_STORAGE_KEY),stored);
 await user.click(screen.getByRole("button",{name:"초기화"}));assert.equal(screen.queryByRole("heading",{name:"월급의 시간표"}),null);await salary(user);await open(user);assert.equal(screen.getByLabelText(labels[0]).value,"");
});
test("salary reload restores only legacy salary inputs, never budget inputs/results",async()=>{
 const user=userEvent.setup();window.localStorage.setItem(SALARY_TAKE_HOME_STORAGE_KEY,serializeSalaryTakeHomeInputs({annualSalary:"36000000",monthlyNonTaxableAmount:"0",dependentCount:"1",childCount:"0"}));
 const v=render(React.createElement(SalaryTakeHomeCalculator));await act(async()=>{await Promise.resolve();});assert.equal(screen.getByLabelText("연봉").value,"36000000");assert.equal(screen.queryByRole("heading",{name:"월급의 시간표"}),null);await user.click(screen.getByRole("button",{name:"실수령액 계산하기"}));await open(user);await fill(user);await compare(user);v.unmount();
 render(React.createElement(SalaryTakeHomeCalculator));await act(async()=>{await Promise.resolve();});await user.click(screen.getByRole("button",{name:"실수령액 계산하기"}));await open(user);for(const label of labels)assert.equal(screen.getByLabelText(label).value,"");
});
test("real salary edits disable budget calculation and even same-value salary recalculation needs reconnection",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTakeHomeCalculator));await act(async()=>{await Promise.resolve();});await salary(user);await open(user);await fill(user);await compare(user);
 await user.clear(screen.getByLabelText("연봉"));assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);assert.equal(screen.getByRole("button",{name:"월간 예산 비교하기"}).disabled,true);
 await user.type(screen.getByLabelText("연봉"),"36000000");await user.click(screen.getByRole("button",{name:"실수령액 계산하기"}));assert.equal(screen.queryByRole("region",{name:"선택지 A 결과"}),null);assert.equal(screen.getByLabelText(labels[0]).value,"9600");await compare(user);assert.ok(screen.getByRole("region",{name:"선택지 A 결과"}));
});
test("equal/reversed alternative labels describe direction without relying on color",async()=>{
 const user=userEvent.setup();render(React.createElement(SalaryTimePanel,props));await open(user);await fill(user);await user.clear(screen.getByLabelText(labels[3]));await user.type(screen.getByLabelText(labels[3]),"400000");await compare(user);assert.ok(screen.getByText("B → A: 선택지출 차이 없음 · 0분"));
 await user.clear(screen.getByLabelText(labels[4]));await user.type(screen.getByLabelText(labels[4]),"550000");await compare(user);assert.ok(screen.getByText(/B → A.*150,000원 감소.*10시간/));
});
