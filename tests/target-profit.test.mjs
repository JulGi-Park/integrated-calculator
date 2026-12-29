import assert from "node:assert/strict";
import test from "node:test";
import { calculateSellerMargin } from "../lib/calculators/seller-margin/seller-margin.ts";
const feature = await import("../lib/calculators/seller-margin/targetProfit.ts").catch(e => {
  if (e.code === "ERR_MODULE_NOT_FOUND") return {}; throw e;
});
const input = {unitPrice:"30000",quantity:"1",sellerDiscount:"0",customerShippingFee:"0",unitProductCost:"20000",platformFeeRate:"10",paymentFeeRate:"0",sellerShippingCost:"0",allocatedAdCost:"0",otherCost:"0"};
const parse = (x=input, goal="20", cap="100000") => feature.parseTargetProfit(x,goal,cap);
const scan = async (x=input, goal="20", cap="100000", options={}) => {
  const p=parse(x,goal,cap); assert.equal(p.ok,true);
  return feature.searchTargetProfit(p.data,options);
};
test("target profit exports strict parser and bounded async search",()=>{assert.equal(typeof feature.parseTargetProfit,"function");assert.equal(typeof feature.searchTargetProfit,"function");});
test("exact pass differs from two-place display in first minimum and neighbour",async()=>{
 const r=await scan(); assert.equal(r.status,"found");assert.equal(r.minimum.price,28572);
 assert.equal(r.minimum.result.estimatedNetProfit,5715);assert.equal(r.previous.price,28571);assert.equal(r.previous.result.netProfitMarginRate,20);assert.equal(r.previous.passes,false);
 assert.equal(r.next.price,28573);assert.equal(r.minimum.passes,true);
});
test("second platform-rate case matches approved case",async()=>{const r=await scan({...input,platformFeeRate:"15"});assert.equal(r.minimum.price,30769);assert.equal(r.minimum.result.estimatedNetProfit,6154);});
test("rounding cliff is non-monotonic and both neighbours are shown",async()=>{const r=await scan({...input,unitProductCost:"500",platformFeeRate:"27.5",paymentFeeRate:"27.5"},"20","9999"); assert.equal(r.minimum.price,1998);assert.equal(r.previous.passes,false);assert.equal(r.next.price,1999);assert.equal(r.next.passes,false);});
test("scope rejects multi-unit/discount/customer shipping; amount and rate forms are strict",()=>{
 for(const change of [{quantity:"2"},{customerShippingFee:"1"},{sellerDiscount:"1"},{platformFeeRate:"1e1"},{paymentFeeRate:"2.001"},{unitProductCost:"-1"},{unitPrice:"1e3"}]) assert.equal(parse({...input,...change}).ok,false,JSON.stringify(change));
 for(const goal of ["","1e1","101","-1","20.111","NaN",".2"])assert.equal(parse(input,goal).ok,false,goal);
 for(const cap of ["","0","100001","1e5","1.1","0x10"])assert.equal(parse(input,"20",cap).ok,false,cap);
});
test("a 100 percent fee is allowed individually, and no result is only within cap",async()=>{
 const r=await scan({...input,platformFeeRate:"100",paymentFeeRate:"100"},"0","500");
 assert.equal(r.status,"not-found");assert.equal(r.examined,500);
});
test("zero costs and 100% target are supported, neighbour bounds suppressed",async()=>{
 const r=await scan({...input,unitProductCost:"0",platformFeeRate:"0"},"100","1");
 assert.equal(r.minimum.price,1); assert.equal(r.previous,null); assert.equal(r.next,null);
});
test("seller shipping, advertising and other expenses remain actual engine values",async()=>{
 const x={...input,unitProductCost:"100",sellerShippingCost:"10",allocatedAdCost:"20",otherCost:"30"};
 const r=await scan(x,"20","400"); const actual=calculateSellerMargin({...Object.fromEntries(Object.entries(x).map(([k,v])=>[k,Number(v)])),unitPrice:r.minimum.price});
 assert.deepEqual(r.minimum.result,actual.data);assert.equal(r.minimum.result.totalCosts,160);
});
test("abort before and during a chunk never returns partial minimum",async()=>{
 const c=new AbortController();c.abort();
 assert.equal((await scan(input,"20","100000",{signal:c.signal})).status,"cancelled");
 const d=new AbortController();let progress=0;
 const r=await scan(input,"20","100000",{signal:d.signal,onProgress:n=>{progress=n;d.abort();}});
 assert.equal(r.status,"cancelled");assert.ok(progress>0&&progress<=500);
});
test("strict decimal basis-point comparison and generated integer prefix agree with independent engine oracle",async()=>{
 const x={...input,unitProductCost:"150",platformFeeRate:"10.23",paymentFeeRate:"3.17"};
 const r=await scan(x,"20.15","500");
 const independent=(p)=> {const pp=BigInt(p);const profit=pp-(pp*1023n+5000n)/10000n-(pp*317n+5000n)/10000n-150n;return profit*10000n>=pp*2015n;};
 assert.equal(r.minimum.price,Array.from({length:500},(_,i)=>i+1).find(independent));
});
