import {validInt} from "./whole";
type Offer={units:number;price:number;stock:number;group:number};
type Delivery={fee:number;freeAt:number|null};
type Candidate={packs:[number,number];quantity:number;extra:number;total:number;shipping:number[];subtotals:number[]};
type Result={status:"INFEASIBLE"}|({status:"OK";equalPriceCount:number;equalPriceExamples:Candidate[];bestSingle:Candidate|null}&Candidate);
const byOrder=(x:Candidate,y:Candidate)=>x.total-y.total||x.extra-y.extra||(x.packs[0]+x.packs[1])-(y.packs[0]+y.packs[1])||x.packs[0]-y.packs[0]||x.packs[1]-y.packs[1];
export function optimizeBasket(need:number,maxExtra:number,offers:Offer[],delivery:Delivery[]):Result {
 validInt(need,0,1000);validInt(maxExtra,0,1000);
 if(offers.length!==2||delivery.length<1||delivery.length>2)throw new RangeError("INVALID_INPUT");
 for(const x of offers){validInt(x.units,1,1000);validInt(x.price,0,10_000_000);validInt(x.stock,0,200);validInt(x.group,0,delivery.length-1);}
 for(const x of delivery){validInt(x.fee,0,10_000_000);if(x.freeAt!==null)validInt(x.freeAt,0,1_000_000_000);}
 let best:Candidate|null=null,bestSingle:Candidate|null=null,equalPriceCount=0,equalPriceExamples:Candidate[]=[];
 for(let i=0;i<=offers[0].stock;i++)for(let j=0;j<=offers[1].stock;j++){
   const packs:[number,number]=[i,j],quantity=i*offers[0].units+j*offers[1].units;
   if(quantity<need||quantity>need+maxExtra || (need===0&&quantity>0))continue;
   const subtotals=delivery.map(()=>0),used=delivery.map(()=>false);
   for(let k=0;k<2;k++){if(packs[k]>0){subtotals[offers[k].group]+=packs[k]*offers[k].price;used[offers[k].group]=true;}}
   const shipping=delivery.map((d,index)=>used[index]&&(d.freeAt===null||subtotals[index]<d.freeAt)?d.fee:0);
   const total=subtotals.reduce((a,b)=>a+b,0)+shipping.reduce((a,b)=>a+b,0);
   const candidate:Candidate={packs,quantity,extra:quantity-need,total,shipping,subtotals};
   if(!best||total<best.total){equalPriceCount=1;equalPriceExamples=[candidate];}
   else if(total===best.total){equalPriceCount++;if(equalPriceExamples.length<10)equalPriceExamples.push(candidate);}
   if(!best||byOrder(candidate,best)<0)best=candidate;
   if((i===0||j===0)&&(!bestSingle||byOrder(candidate,bestSingle)<0))bestSingle=candidate;
 }
 return best?{status:"OK",...best,equalPriceCount,equalPriceExamples,bestSingle}:{status:"INFEASIBLE"};
}
