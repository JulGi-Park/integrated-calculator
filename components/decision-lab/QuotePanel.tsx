"use client";
import {useState} from "react";
import {compareQuotes,type Price} from "@/lib/decision-lab/quote";
import {won} from "@/lib/decision-lab/whole";
import {fieldInt,focusIssue,NumericField,InputIssue} from "./Fields";
import s from "./DecisionLab.module.css";
type Cell={lo:string;hi:string;unknown:boolean};type Row={id:number;label:string;cells:[Cell,Cell]};
const unknownCell=():Cell=>({lo:"",hi:"",unknown:true});
const emptyRows=():Row[]=>[{id:0,label:"기본 비용",cells:[unknownCell(),unknownCell()]},{id:1,label:"추가 비용",cells:[unknownCell(),unknownCell()]}];
export function QuotePanel(){
 const [rows,setRows]=useState(emptyRows),[confirmed,setConfirmed]=useState(false),[next,setNext]=useState(2);
 const [result,setResult]=useState<ReturnType<typeof compareQuotes>|null>(null),[error,setError]=useState("");
 function invalidate(){setResult(null);setError("");}
 function cellChange<K extends keyof Cell>(id:number,side:number,key:K,value:Cell[K]){setRows(rows.map(r=>r.id===id?{...r,cells:r.cells.map((c,i)=>i===side?{...c,[key]:value}:c) as [Cell,Cell]}:r));invalidate();}
 function calculate(){invalidate();if(!confirmed){setError("confirm");document.getElementById("quote-confirm")?.focus();return;}try{
 const ranges=rows.map(r=>r.cells.map((c,i):Price=>{if(c.unknown)return null;const id="quote-"+r.id+"-"+i,lo=fieldInt(id+"-lo",c.lo),hi=fieldInt(id+"-hi",c.hi);if(hi<lo)throw new InputIssue(id+"-hi");return [lo,hi];}) as [Price,Price]);setResult(compareQuotes(ranges));}catch(e){focusIssue(e,setError);}
 }
 function demo(){setRows([{id:0,label:"기본 비용",cells:[{lo:"900000",hi:"900000",unknown:false},{lo:"940000",hi:"940000",unknown:false}]},{id:1,label:"추가 비용",cells:[{lo:"0",hi:"80000",unknown:false},{lo:"0",hi:"0",unknown:false}]}]);setConfirmed(true);setNext(2);invalidate();}
 function reset(){setRows(emptyRows());setConfirmed(false);setNext(2);invalidate();}
 const range=(a:[number,number])=>won(a[0])+(a[0]===a[1]?" 확정":" ~ "+won(a[1]));
 return <div><p>동일 범위의 비용만 항목별로 입력하세요. 업체가 확인한 확정 금액은 하한·상한에 같은 값을 입력합니다. 확인받지 못한 비용은 미확인으로 두고 임의로 0원을 넣지 않습니다.</p>
 <form onSubmit={e=>{e.preventDefault();calculate();}} noValidate>
 <label className={s.check}><input id="quote-confirm" type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);invalidate();}}/>두 견적의 사양과 포함 기준이 같고 비용 범위는 서로 독립적임을 확인</label>
 {error==="confirm"&&<p role="alert" className={s.error}>비교 기준 먼저 확인: 동일 사양·원화·세금 포함 기준과 독립 범위가 필요합니다.</p>}
 {rows.map(r=><fieldset key={r.id} className={s.group}><legend>{r.label}</legend>{r.cells.map((c,i)=>{const side=i===0?"A":"B",id="quote-"+r.id+"-"+i,base=side+" "+r.label;return <div key={i} className={s.group}><label className={s.check}><input type="checkbox" checked={c.unknown} onChange={e=>cellChange(r.id,i,"unknown",e.target.checked)}/>{base} 미확인</label>{!c.unknown&&<div className={s.fields}><NumericField id={id+"-lo"} label={base+" 하한 (원)"} value={c.lo} onChange={v=>cellChange(r.id,i,"lo",v)} error={error}/><NumericField id={id+"-hi"} label={base+" 상한 (원)"} value={c.hi} onChange={v=>cellChange(r.id,i,"hi",v)} error={error}/></div>}</div>;})}
 {r.id>=2&&<button type="button" onClick={()=>{setRows(rows.filter(x=>x.id!==r.id));invalidate();}}>{r.label} 삭제</button>}</fieldset>)}
 <div className={s.actions}><button type="button" onClick={()=>{setRows([...rows,{id:next,label:"추가 비용 "+next,cells:[unknownCell(),unknownCell()]}]);setNext(next+1);invalidate();}} disabled={next>=12}>다른 비용 항목 추가</button><button type="button" onClick={demo}>가상 사례 불러오기</button><button type="button" onClick={reset}>입력 초기화</button><button type="submit" className={s.primary}>견적 범위 비교</button></div></form>
 {error==="internal"&&<p role="alert" className={s.error}>계산하지 못했습니다. 입력을 확인하세요.</p>}
 {result&&<section className={s.results} aria-label="견적 범위 비교 결과">
 {result.status==="UNRANKED"?<><p role="status" className={s.summary}>순위 보류: 미확인 비용이 있어 총 비용을 비교할 수 없습니다.</p><p>입력한 확인 비용 하한만 A {won(result.knownMin[0])} / B {won(result.knownMin[1])}</p><ul>{result.unknownRows.map(r=><li key={r.row+"-"+r.side}>{r.side} {rows[r.row].label} 확인 필요</li>)}</ul></>:<>
 <p role="status" className={s.summary}>{result.status==="A_ALWAYS_LOWER"?"입력 범위 안에서 A의 비용이 더 낮습니다.":result.status==="B_ALWAYS_LOWER"?"입력 범위 안에서 B의 비용이 더 낮습니다.":result.status==="TIE"?"확정 금액 동률":result.difference[1]===0?"A가 비싸지 않지만 경계에서 동률 가능: 엄격한 우위 미확정.":result.difference[0]===0?"B가 비싸지 않지만 경계에서 동률 가능: 엄격한 우위 미확정.":"가격 우열 미확정: 두 견적의 비용 범위가 겹칩니다."}</p><p>A 비용: {range(result.a)}</p><p>B 비용: {range(result.b)}</p><p>A − B: {range(result.difference)} (음수는 A가 낮고 양수는 B가 낮음)</p></>}
 <p>범위를 독립적으로 합산한 산술 결과입니다. 실제 비용이 서로 연동되거나 견적 범위가 다르면 비교하지 마세요. 업체 품질·계약·세금 판단이나 구매 권고가 아닙니다.</p>
 </section>}
 </div>;
}
