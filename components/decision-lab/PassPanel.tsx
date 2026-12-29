"use client";
import {useState} from "react";
import {comparePass} from "@/lib/decision-lab/pass";
import {won} from "@/lib/decision-lab/whole";
import {fieldInt,focusIssue,NumericField,InputIssue} from "./Fields";
import s from "./DecisionLab.module.css";
const defaults={horizon:"",start:"",end:"",price:"",capacity:"",dropFee:""};
const labels={horizon:"기간 일수",start:"이용권 시작일",end:"이용권 마지막 날",price:"이용권 가격 (원)",capacity:"이용권 횟수",dropFee:"1회 이용료 (원)"};
export function PassPanel(){
 const [values,setValues]=useState(defaults),[visits,setVisits]=useState(""),[confirmed,setConfirmed]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<ReturnType<typeof comparePass>|null>(null);
 function invalidate(){setResult(null);setError("");}
 function demo(){setValues({horizon:"31",start:"1",end:"20",price:"60000",capacity:"5",dropFee:"15000"});setVisits("1,2,3,21,22,23");setConfirmed(true);invalidate();}
 function reset(){setValues(defaults);setVisits("");setConfirmed(false);invalidate();}
 function calculate(){invalidate();if(!confirmed){setError("confirm");document.getElementById("pass-confirm")?.focus();return;}try{const n=(k:keyof typeof defaults,min=0,max?:number)=>fieldInt("pass-"+k,values[k],min,max);const h=n("horizon",1,366),start=n("start",1,h);const dates=visits.trim()===""?[]:visits.split(",").map(v=>fieldInt("pass-visits",v,1,h));if(new Set(dates).size!==dates.length)throw new InputIssue("pass-visits");setResult(comparePass({horizon:h,start,end:n("end",start,h),price:n("price"),capacity:n("capacity",1,366),dropFee:n("dropFee"),visits:dates}));}catch(e){focusIssue(e,setError);}}
 return <div><p>기간 첫날은 1일입니다. 구매 전에 확인한 이용권 기간, 횟수, 같은 기준의 1회 이용료와 예정일을 입력하세요. 하루 최대 1회입니다.</p><form noValidate onSubmit={e=>{e.preventDefault();calculate();}}><div className={s.fields}>{(Object.keys(values) as (keyof typeof defaults)[]).map(k=><NumericField key={k} id={"pass-"+k} label={labels[k]} value={values[k]} onChange={v=>{setValues({...values,[k]:v});invalidate();}} error={error}/>)}</div>
 <div className={s.field}><label htmlFor="pass-visits">방문 예정일 (쉼표 구분)</label><textarea id="pass-visits" rows={3} value={visits} onChange={e=>{setVisits(e.target.value);invalidate();}} aria-invalid={error==="pass-visits"} aria-describedby={error==="pass-visits"?"pass-visit-error":undefined}/>{error==="pass-visits"&&<p id="pass-visit-error" className={s.error}>기간 안의 날짜를 중복 없이 쉼표로 구분하세요.</p>}</div>
 <label className={s.check}><input id="pass-confirm" type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);invalidate();}}/>새로 구매하기 전 확인한 조건</label>{error==="confirm"&&<p role="alert" className={s.error}>구매 전 동일한 이용 조건을 먼저 확인하세요.</p>}
 <div className={s.actions}><button type="button" onClick={demo}>가상 사례 불러오기</button><button type="button" onClick={reset}>입력 초기화</button><button type="submit" className={s.primary}>이용권 비용 비교</button></div></form>
 {error==="internal"&&<p role="alert" className={s.error}>입력을 확인하세요.</p>}
 {result&&<section className={s.results} aria-label="이용권 비용 비교 결과"><p role="status" className={s.summary}>{result.delta===0?"입력 조건에서 비용 동일":result.delta>0?"매번 결제가 "+won(result.delta)+" 저렴":"이용권과 추가 결제가 "+won(-result.delta)+" 저렴"}</p><p>이용권+추가 결제 {won(result.passTotal)} / 매번 결제 {won(result.payEach)}</p><p>이용권 적용 방문 {result.covered.length}회: {result.covered.join(", ")||"없음"}</p><p>추가 결제 방문 {result.outsideOrExtra.length}회: {result.outsideOrExtra.join(", ")||"없음"}</p><p>미사용 이용권 횟수 {result.unused}회</p><p>시작일과 마지막 날을 포함합니다. 환불·갱신·양도·유효기간 연장은 별도 조건이며 실제 약관은 확인해야 합니다.</p></section>}
 </div>;
}