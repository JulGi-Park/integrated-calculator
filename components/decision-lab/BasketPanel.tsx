"use client";
import {useState} from "react";
import {optimizeBasket} from "@/lib/decision-lab/basket";
import {won} from "@/lib/decision-lab/whole";
import {fieldInt,focusIssue,NumericField} from "./Fields";
import s from "./DecisionLab.module.css";
type Pack={units:string;price:string;stock:string};
type Fee={fee:string;threshold:string;none:boolean};
const emptyPacks=():Pack[]=>[0,1].map(()=>({units:"",price:"",stock:""}));
const emptyFees=():Fee[]=>[0,1].map(()=>({fee:"",threshold:"",none:false}));
export function BasketPanel(){
 const [need,setNeed]=useState(""),[extra,setExtra]=useState(""),[packs,setPacks]=useState(emptyPacks),[fees,setFees]=useState(emptyFees),[separate,setSeparate]=useState(false),[confirmed,setConfirmed]=useState(false);
 const [result,setResult]=useState<ReturnType<typeof optimizeBasket>|null>(null),[error,setError]=useState("");
 function invalidate(){setResult(null);setError("");}
 function setPack(i:number,key:keyof Pack,value:string){setPacks(packs.map((p,j)=>i===j?{...p,[key]:value}:p));invalidate();}
 function setFee<K extends keyof Fee>(i:number,key:K,value:Fee[K]){setFees(fees.map((p,j)=>i===j?{...p,[key]:value}:p));invalidate();}
 function calculate(){invalidate();if(!confirmed){setError("confirm");document.getElementById("basket-confirm")?.focus();return}try{
 const demand=fieldInt("basket-need",need,0,1000),allowance=fieldInt("basket-extra",extra,0,1000);
 const items=packs.map((p,i)=>({units:fieldInt("basket-units-"+i,p.units,1,1000),price:fieldInt("basket-price-"+i,p.price,0,10_000_000),stock:fieldInt("basket-stock-"+i,p.stock,0,200),group:separate?i:0}));
 const delivery=fees.slice(0,separate?2:1).map((f,i)=>({fee:fieldInt("basket-fee-"+i,f.fee,0,10_000_000),freeAt:f.none?null:fieldInt("basket-threshold-"+i,f.threshold,0,1_000_000_000)}));
 setResult(optimizeBasket(demand,allowance,items,delivery));}catch(e){focusIssue(e,setError);}}
 function demo(){setNeed("10");setExtra("2");setPacks([{units:"6",price:"10000",stock:"2"},{units:"4",price:"7000",stock:"3"}]);setFees([{fee:"3000",threshold:"17000",none:false},{fee:"",threshold:"",none:false}]);setConfirmed(true);setSeparate(false);invalidate();}
 function reset(){setNeed("");setExtra("");setPacks(emptyPacks());setFees(emptyFees());setSeparate(false);setConfirmed(false);invalidate();}
 return <div><p>같은 용도의 동일 상품 두 팩만 비교합니다. 두 팩의 동일 배송그룹 여부, 구매 가능한 최대 팩 수와 무료배송 기준을 판매처에서 확인해 입력하세요. 정해진 범위의 가능한 조합을 전부 비교하고, 같은 비용이면 여분이 적은 순서부터 표시합니다.</p>
 <form onSubmit={e=>{e.preventDefault();calculate()}} noValidate>
 <label className={s.check}><input id="basket-confirm" type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);invalidate();}}/>상품 단위·수량·가격·배송 조건 확인</label>
 {error==="confirm"&&<p role="alert" className={s.error}>상품과 배송 조건을 먼저 확인하세요.</p>}
 <div className={s.fields}><NumericField id="basket-need" label="필요 수량" value={need} onChange={v=>{setNeed(v);invalidate();}} error={error}/><NumericField id="basket-extra" label="허용 여분" value={extra} onChange={v=>{setExtra(v);invalidate();}} error={error}/></div>
 {packs.map((p,i)=><fieldset key={i} className={s.group}><legend>상품 {i===0?"A":"B"}</legend><div className={s.fields}><NumericField id={"basket-units-"+i} label={(i===0?"A":"B")+" 한 팩 수량"} value={p.units} onChange={v=>setPack(i,"units",v)} error={error}/><NumericField id={"basket-price-"+i} label={(i===0?"A":"B")+" 한 팩 가격 (원)"} value={p.price} onChange={v=>setPack(i,"price",v)} error={error}/><NumericField id={"basket-stock-"+i} label={(i===0?"A":"B")+" 최대 구매 팩 수"} value={p.stock} onChange={v=>setPack(i,"stock",v)} error={error}/></div></fieldset>)}
 <label className={s.check}><input type="checkbox" checked={separate} onChange={e=>{setSeparate(e.target.checked);invalidate();}}/>두 상품의 배송비가 합산되지 않음</label>
 {fees.slice(0,separate?2:1).map((f,i)=><fieldset className={s.group} key={i}><legend>배송그룹 {i+1}</legend><div className={s.fields}><NumericField id={"basket-fee-"+i} label={"배송그룹 "+(i+1)+" 배송비 (원)"} value={f.fee} onChange={v=>setFee(i,"fee",v)} error={error}/>{!f.none&&<NumericField id={"basket-threshold-"+i} label={"배송그룹 "+(i+1)+" 무료배송 최소 금액 (원)"} value={f.threshold} onChange={v=>setFee(i,"threshold",v)} error={error}/>}</div><label className={s.check}><input type="checkbox" checked={f.none} onChange={e=>setFee(i,"none",e.target.checked)}/>{"배송그룹 "+(i+1)+" 무료배송 조건 없음"}</label></fieldset>)}
 <p>무료배송은 상품합이 입력 기준 이상일 때만 적용합니다. 판매처가 “초과”라고 명시했다면 원 단위 기준값에 1원을 더해 입력하세요. 쿠폰·세금·복수 배송 기타 조건은 반영하지 않습니다.</p>
 <div className={s.actions}><button type="button" onClick={demo}>가상 사례 불러오기</button><button type="button" onClick={reset}>입력 초기화</button><button type="submit" className={s.primary}>묶음 구매 비교</button></div></form>
 {error==="internal"&&<p className={s.error} role="alert">계산하지 못했습니다. 입력을 확인하세요.</p>}
 {result?.status==="INFEASIBLE"&&<p role="status" className={s.status}>구매 조합 불가능: 필요 수량, 허용 여분 및 최대 재고 조건을 동시에 충족하지 못합니다.</p>}
 {result?.status==="OK"&&<section className={s.results} aria-label="묶음 구매 비교 결과"><p role="status" className={s.summary}>가정 내 낮은 총비용 {won(result.total)} · A {result.packs[0]}팩 / B {result.packs[1]}팩</p><p>구매 {result.quantity}개 · 여분 {result.extra}개 · 배송비 {won(result.shipping.reduce((a,b)=>a+b,0))}</p><p>같은 최저 비용 조합 {result.equalPriceCount}개{result.equalPriceCount>1&&" (아래 예시는 최대 10개)"}</p>
 {result.equalPriceCount>1&&<ul>{result.equalPriceExamples.map(o=><li key={o.packs.join("-")}>A {o.packs[0]}팩 / B {o.packs[1]}팩 · 여분 {o.extra}개 · 배송비 {won(o.shipping.reduce((a,b)=>a+b,0))}</li>)}</ul>}
 {result.bestSingle?<p>한 종류만 구매하는 경우 중 낮은 비용 {won(result.bestSingle.total)} · A {result.bestSingle.packs[0]}팩 / B {result.bestSingle.packs[1]}팩</p>:<p>한 종류만 고르면 입력 조건을 충족할 수 없습니다.</p>}
 <p>상품 수량과 총구매비용은 사용자가 입력한 조건에서만 성립합니다. 실제 구매나 판매처 선택을 권유하지 않습니다.</p></section>}
 </div>;
}
