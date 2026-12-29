"use client";
import {useState} from "react";
import {allocateCapped} from "@/lib/decision-lab/capped";
import {won} from "@/lib/decision-lab/whole";
import {fieldInt,focusIssue,NumericField} from "./Fields";
import s from "./DecisionLab.module.css";
type Row={id:number;weight:string;cap:string};
const defaultRows=():Row[]=>[0,1,2].map(id=>({id,weight:"1",cap:""}));
const person=(id:number)=>String.fromCharCode(65+id);
export function CappedPanel(){
 const [rows,setRows]=useState(defaultRows),[total,setTotal]=useState(""),[nextId,setNextId]=useState(3);
 const [result,setResult]=useState<ReturnType<typeof allocateCapped>|null>(null),[error,setError]=useState("");
 function invalidate(){setResult(null);setError("");}
 function change(id:number,key:"weight"|"cap",value:string){setRows(rows.map(r=>r.id===id?{...r,[key]:value}:r));invalidate();}
 function calculate(){invalidate();try{const t=fieldInt("split-total",total);const w:number[]=[],c:number[]=[];for(const r of rows){w.push(fieldInt("split-weight-"+r.id,r.weight,1,1_000_000));c.push(fieldInt("split-cap-"+r.id,r.cap));}setResult(allocateCapped(t,w,c));}catch(e){focusIssue(e,setError);}}
 function example(){setRows([{id:0,weight:"1",cap:"40000"},{id:1,weight:"1",cap:"40000"},{id:2,weight:"1",cap:"30000"}]);setNextId(3);setTotal("100001");invalidate();}
 function reset(){setRows(defaultRows());setNextId(3);setTotal("");invalidate();}
 return <div><p>각 참여자는 합의한 정수 가중치와 최대 부담 금액을 입력합니다. 상한을 넘는 몫을 다른 사람에게 비례 재분배하고, 남는 원 단위는 소수 잔여가 큰 사람부터 배정합니다. 소수 잔여가 같으면 입력 순서입니다.</p>
 <form onSubmit={e=>{e.preventDefault();calculate();}} noValidate>
 <NumericField id="split-total" label="총 비용 (원)" value={total} onChange={v=>{setTotal(v);invalidate();}} error={error}/>
 {rows.map(r=><fieldset className={s.group} key={r.id}><legend>참여자 {person(r.id)}</legend><div className={s.fields}>
 <NumericField id={"split-weight-"+r.id} label={person(r.id)+" 가중치"} value={r.weight} onChange={v=>change(r.id,"weight",v)} error={error}/>
 <NumericField id={"split-cap-"+r.id} label={person(r.id)+" 최대 부담 (원)"} value={r.cap} onChange={v=>change(r.id,"cap",v)} error={error}/>
 </div>{rows.length>1&&<button type="button" onClick={()=>{setRows(rows.filter(x=>x.id!==r.id));invalidate();}}>{person(r.id)} 삭제</button>}</fieldset>)}
 <div className={s.actions}><button type="button" onClick={()=>{setRows([...rows,{id:nextId,weight:"1",cap:""}]);setNextId(nextId+1);invalidate();}} disabled={nextId>=20}>참여자 추가</button><button type="button" onClick={example}>가상 사례 불러오기</button><button type="button" onClick={reset}>입력 초기화</button><button className={s.primary} type="submit">상한 배분 계산</button></div></form>
 {error==="internal"&&<p className={s.error} role="alert">계산을 완료할 수 없습니다. 입력값을 확인하세요.</p>}
 {result?.status==="INFEASIBLE"&&<p role="status" className={s.status}>배분 불가능: 최대 부담 합계가 총 비용보다 작습니다. 확인한 조건을 다시 협의하세요. 임의로 나누지 않았습니다.</p>}
 {result?.status==="OK"&&<section className={s.results} aria-label="공동비용 배분 결과"><p role="status" className={s.summary}>총 {won(result.allocation.reduce((x,y)=>x+y,0))} 전체 배분 완료</p><table className={s.table}><thead><tr><th scope="col">참여자</th><th scope="col">배분액</th><th scope="col">상한 도달</th></tr></thead><tbody>{result.allocation.map((v,i)=><tr key={rows[i].id}><th scope="row">{person(rows[i].id)}</th><td>{won(v)}</td><td>{result.capBound[i]?"도달":"미도달"}</td></tr>)}</tbody></table><p>배분 합계는 입력 총 비용과 정확히 같습니다. 합의 시 참고용이며 공평성이나 법적 부담을 판단하지 않습니다.</p></section>}
 </div>;
}
