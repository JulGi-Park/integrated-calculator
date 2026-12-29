import {validInt} from "./whole";
type Result = {status:"INFEASIBLE"} | {status:"OK"; allocation:number[]; capBound:boolean[]};
export function allocateCapped(total:number,weights:number[],caps:number[]):Result {
 validInt(total); if(weights.length!==caps.length||weights.length<1||weights.length>20)throw new RangeError("INVALID_INPUT");
 weights.forEach(w=>validInt(w,1,1_000_000));caps.forEach(c=>validInt(c));
 if(caps.reduce((a,b)=>a+b,0)<total)return {status:"INFEASIBLE"};
 const zero=BigInt(0), one=BigInt(1), w=weights.map(BigInt), c=caps.map(BigInt), assigned=w.map(()=>zero);
 let left=BigInt(total),active=w.map((_,i)=>i);
 while(active.length){
   const W=active.reduce((sum,i)=>sum+w[i],zero);
   const binding=active.filter(i=>left*w[i]>c[i]*W);
   if(binding.length===0){
     const portions=active.map(i=>({i,q:left*w[i]/W,r:left*w[i]%W}));
     let remain=left-portions.reduce((sum,row)=>sum+row.q,zero);
     portions.sort((a,b)=>a.r>b.r?-1:a.r<b.r?1:a.i-b.i);
     for(const row of portions){const add=remain>zero&&row.q<c[row.i]?one:zero;assigned[row.i]=row.q+add;remain-=add;}
     if(remain!==zero)throw Error("INCONSISTENT_REMAINDER");
     break;
   }
   for(const i of binding){assigned[i]=c[i];left-=c[i];}
   active=active.filter(i=>!binding.includes(i));
 }
 const allocation=assigned.map(Number);
 if(allocation.reduce((a,b)=>a+b,0)!==total || allocation.some((v,i)=>v>caps[i]))throw Error("INCONSISTENT_TOTAL");
 return {status:"OK",allocation,capBound:allocation.map((v,i)=>v===caps[i])};
}
