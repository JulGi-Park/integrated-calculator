"use client";
import {useState} from "react";
import {cashCalendar} from "@/lib/decision-lab/cash";
import {won} from "@/lib/decision-lab/whole";
import {fieldInt,focusIssue,NumericField,InputIssue} from "./Fields";
import s from "./DecisionLab.module.css";
type Row={id:number;kind:"in"|"out";amount:string;from:string;to:string};
const blank=(id:number):Row=>({id,kind:"out",amount:"",from:"",to:""});
export function CashPanel(){
 const [initial,setInitial]=useState(""),[horizon,setHorizon]=useState(""),[rows,setRows]=useState<Row[]>([blank(1)]),[next,setNext]=useState(2),[confirmed,setConfirmed]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<ReturnType<typeof cashCalendar>|null>(null);
 function invalidate(){setResult(null);setError("");}
 function change(id:number,key:keyof Omit<Row,"id">,v:string){setRows(rows.map(r=>r.id===id?{...r,[key]:v}:r));invalidate();}
 function calculate(){invalidate();if(!confirmed){setError("confirm");document.getElementById("cash-confirm")?.focus();return;}try{const h=fieldInt("cash-horizon",horizon,1,366);setResult(cashCalendar(fieldInt("cash-initial",initial),rows.map(r=>{const id="cash-"+r.id;const from=fieldInt(id+"-from",r.from,1,h);return {kind:r.kind,amount:fieldInt(id+"-amount",r.amount),from,to:fieldInt(id+"-to",r.to,from,h)};}),h));}catch(e){focusIssue(e,setError);}}
 function demo(){setInitial("100000");setHorizon("10");setRows([{id:1,kind:"out",amount:"200000",from:"5",to:"5"},{id:2,kind:"in",amount:"300000",from:"5",to:"7"}]);setNext(3);setConfirmed(true);invalidate();}
 function reset(){setInitial("");setHorizon("");setRows([blank(1)]);setNext(2);setConfirmed(false);invalidate();}
 return <div><p>기간 첫날을 1일로 보고 날짜 범위를 입력하세요. 날짜가 확정이면 양쪽에 같은 일수를 넣으세요.</p><form noValidate onSubmit={e=>{e.preventDefault();calculate();}}>
 <div className={s.fields}><NumericField id="cash-initial" label="시작 현금 (원)" value={initial} onChange={v=>{setInitial(v);invalidate();}} error={error}/><NumericField id="cash-horizon" label="기간 일수" value={horizon} onChange={v=>{setHorizon(v);invalidate();}} error={error}/></div>
 {rows.map(r=>{const id="cash-"+r.id;return <fieldset key={r.id} className={s.group}><legend>항목 {r.id}</legend><div className={s.field}><label htmlFor={id+"-kind"}>항목 {r.id} 입출금</label><select id={id+"-kind"} value={r.kind} onChange={e=>change(r.id,"kind",e.target.value)}><option value="in">입금</option><option value="out">출금</option></select></div><div className={s.fields}><NumericField id={id+"-amount"} label={"항목 "+r.id+" 금액 (원)"} value={r.amount} onChange={v=>change(r.id,"amount",v)} error={error}/><NumericField id={id+"-from"} label={"항목 "+r.id+" 가장 빠른 날"} value={r.from} onChange={v=>change(r.id,"from",v)} error={error}/><NumericField id={id+"-to"} label={"항목 "+r.id+" 가장 늦은 날"} value={r.to} onChange={v=>change(r.id,"to",v)} error={error}/></div><button type="button" onClick={()=>{setRows(rows.filter(x=>x.id!==r.id));invalidate();}}>항목 {r.id} 삭제</button></fieldset>;})}
 <label className={s.check}><input id="cash-confirm" type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);invalidate();}}/>입출금 날짜 범위와 서로 독립인 조건 확인</label>{error==="confirm"&&<p role="alert" className={s.error}>입출금의 날짜 범위와 독립 조건을 먼저 확인하세요.</p>}
 <div className={s.actions}><button type="button" disabled={rows.length>=20} onClick={()=>{setRows([...rows,blank(next)]);setNext(next+1);invalidate();}}>입출금 항목 추가</button><button type="button" onClick={demo}>가상 사례 불러오기</button><button type="button" onClick={reset}>입력 초기화</button><button type="submit" className={s.primary}>현금 부족 범위 계산</button></div></form>
 {error==="internal"&&<p role="alert" className={s.error}>입력을 확인하세요.</p>}
 {result&&<section className={s.results} aria-label="현금 부족 범위 결과"><p role="status" className={s.summary}>필요한 추가 현금 {won(result.optimistic.additional)} ~ {won(result.conservative.additional)}</p>{([["빠른 입금·늦은 출금",result.optimistic],["늦은 입금·빠른 출금",result.conservative]] as const).map(([name,r])=><div className={s.group} key={name}><h4>{name}</h4><p>종료 잔액 {won(r.end)} / 최저 잔액 {won(r.minimum)}</p><p>첫 부족일 {r.firstDeficit===null?"없음":r.firstDeficit+"일"}</p><table className={s.table}><caption>입출금 순서별 잔액</caption><thead><tr><th scope="col">일</th><th scope="col">구분</th><th scope="col">금액</th><th scope="col">잔액</th></tr></thead><tbody>{r.steps.map((x,i)=><tr key={i}><td>{x.day}</td><td>{x.kind==="in"?"입금":"출금"}</td><td>{won(x.amount)}</td><td>{won(x.balance)}</td></tr>)}</tbody></table></div>)}<p>같은 날에는 각각 입금 우선·출금 우선을 가정합니다. 입력된 날짜 범위와 독립 조건의 두 극단이며 실제 순서나 정산일을 예측하지 않습니다.</p></section>}
 </div>;
}