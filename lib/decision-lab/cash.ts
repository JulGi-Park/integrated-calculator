import { validInt } from "./whole";
function invalid(v:number,min?:number,max?:number){try{validInt(v,min,max);return false;}catch{return true;}}
type CashEvent={kind:"in"|"out";amount:number;from:number;to:number};
export function cashCalendar(initial:number,events:CashEvent[],horizon:number){
 if(invalid(initial)||invalid(horizon,1,366)||!Array.isArray(events)||events.length>100||events.some(e=>!e||!["in","out"].includes(e.kind)||invalid(e.amount)||invalid(e.from,1,horizon)||invalid(e.to,e.from,horizon)))throw new Error("INVALID_INPUT");
 function scenario(best:boolean){let balance=initial,minimum=initial,firstDeficit:number|null=null;
 const steps=events.map((e,index)=>({...e,index,day:(e.kind==="in")===best?e.from:e.to})).sort((a,b)=>a.day-b.day||(a.kind===b.kind?a.index-b.index:(a.kind==="in")===best?-1:1)).map(e=>{balance+=e.kind==="in"?e.amount:-e.amount;minimum=Math.min(minimum,balance);if(balance<0&&firstDeficit===null)firstDeficit=e.day;return {day:e.day,kind:e.kind,amount:e.amount,balance};});
 return {end:balance,minimum,additional:Math.max(0,-minimum),firstDeficit,steps};}
 return {optimistic:scenario(true),conservative:scenario(false)};
}