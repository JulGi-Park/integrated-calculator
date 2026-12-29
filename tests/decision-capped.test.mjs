import assert from "node:assert/strict";
import test from "node:test";
import { allocateCapped } from "../lib/decision-lab/capped.ts";

test("capped distribution exact remainder and stable tie",()=>assert.deepEqual(allocateCapped(100001,[1,1,1],[40000,40000,30000]),{status:"OK",allocation:[35001,35000,30000],capBound:[false,false,true]}));
test("zero cap and positive weights",()=>assert.deepEqual(allocateCapped(5,[1,3,1],[0,10,10]).allocation,[0,4,1]));
test("sum caps too small explicitly infeasible",()=>assert.deepEqual(allocateCapped(8,[1,1],[3,4]),{status:"INFEASIBLE"}));
test("sum exact and caps exact",()=>assert.deepEqual(allocateCapped(6,[3,1],[1,5]).allocation,[1,5]));
test("equal uncapped amounts conserve one won",()=>assert.deepEqual(allocateCapped(10,[1,1,1],[10,10,10]).allocation,[4,3,3]));
test("zero total yields zero",()=>assert.deepEqual(allocateCapped(0,[2,1],[0,10]).allocation,[0,0]));
test("multiple caps bind until remainder redistributed",()=>assert.deepEqual(allocateCapped(100,[5,2,1,1],[10,20,100,100]).allocation,[10,20,35,35]));
test("reject malformed core inputs",()=>{for(const inputs of [[-1,[1],[1]],[1,[0],[1]],[1,[1],[-1]],[1,[1,2],[2]],[1,[],[]],[1.5,[1],[2]],[1,[1.2],[2]],[1000000000001,[1],[1]]])assert.throws(()=>allocateCapped(...inputs));});
test("large integer amounts exact",()=>assert.deepEqual(allocateCapped(999999999999,[1,1],[1000000000000,1000000000000]).allocation,[500000000000,499999999999]));
test("monotone residual tie with weighted fraction",()=>assert.deepEqual(allocateCapped(7,[2,3],[10,10]).allocation,[3,4]));
