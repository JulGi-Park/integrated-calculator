import assert from "node:assert/strict";
import test from "node:test";
import { calculateSalaryTime, parseSalaryTimeForm } from "../lib/calculators/salary-time/salaryTime.ts";

const example={monthlyNet:2400000,workMinutes:9600,fixedCosts:1600000,monthlySavingsGoal:400000,spendingA:550000,spendingB:400000,totalSavingsGoal:2000000};
const raw={workMinutes:"9,600",fixedCosts:"1,600,000",monthlySavingsGoal:"400000",spendingA:"550000",spendingB:"400000",totalSavingsGoal:"2000000"};
function success(value){assert.equal(value.success,true);return value.data;}
test("independent 240m/160h A-B budget, time and goal-month examples",()=>{
 const r=success(calculateSalaryTime(example));assert.equal(r.hourlyEquivalent,15000);
 assert.deepEqual(r.a,{remaining:250000,targetBalance:-150000,neededReduction:150000,spendingMinutes:2200,goalMonths:8});
 assert.deepEqual(r.b,{remaining:400000,targetBalance:0,neededReduction:0,spendingMinutes:1600,goalMonths:5});
 assert.deepEqual(r.differenceFromBToA,{amount:150000,minutes:600});
});
test("fixed-cost subitems are explanatory, not extra summed costs",()=>{
 const exampleResult=success(calculateSalaryTime(example));assert.equal(exampleResult.fixedCostMinutes,6400);assert.equal(exampleResult.monthlySavingsGoalMinutes,1600);
 assert.equal(success(calculateSalaryTime({...example,spendingA:600000})).a.spendingMinutes,2400);
 assert.equal(success(calculateSalaryTime({...example,spendingA:60000})).a.spendingMinutes,240);
 assert.equal(success(calculateSalaryTime({...example,spendingA:120000})).a.spendingMinutes,480);
});
test("time is ceiling minutes without changing money or hourly display math",()=>{
 const r=success(calculateSalaryTime({monthlyNet:3,workMinutes:2,fixedCosts:0,monthlySavingsGoal:0,spendingA:1,spendingB:0,totalSavingsGoal:null}));
 assert.equal(r.hourlyEquivalent,90);assert.equal(r.a.spendingMinutes,1);assert.equal(r.a.remaining,2);assert.equal(r.b.spendingMinutes,0);
});
test("insufficient/zero available saving hides period; required reduction is explicit",()=>{
 const negative=success(calculateSalaryTime({...example,fixedCosts:2500000}));assert.equal(negative.a.remaining,-650000);assert.equal(negative.a.targetBalance,-1050000);assert.equal(negative.a.goalMonths,null);
 const zero=success(calculateSalaryTime({...example,fixedCosts:2000000,spendingA:400000}));assert.equal(zero.a.remaining,0);assert.equal(zero.a.goalMonths,null);
});
test("goal duration ceilings and no goal cases",()=>{
 assert.equal(success(calculateSalaryTime({...example,totalSavingsGoal:2000001})).a.goalMonths,9);
 for(const totalSavingsGoal of [null,undefined,0]) assert.equal(success(calculateSalaryTime({...example,totalSavingsGoal})).a.goalMonths,null);
});
test("equal and reversed alternatives preserve direction and exact budgets",()=>{
 const equal=success(calculateSalaryTime({...example,spendingB:550000,monthlySavingsGoal:0}));assert.deepEqual(equal.a,equal.b);assert.deepEqual(equal.differenceFromBToA,{amount:0,minutes:0});
 const reversed=success(calculateSalaryTime({...example,spendingA:400000,spendingB:550000}));assert.deepEqual(reversed.differenceFromBToA,{amount:-150000,minutes:600});
});
test("extremes remain safe integers; no floating product loss",()=>{
 for(const workMinutes of [1,44640]){
  const r=success(calculateSalaryTime({...example,monthlyNet:1,workMinutes,fixedCosts:1000000000,monthlySavingsGoal:1000000000,spendingA:1000000000,spendingB:0,totalSavingsGoal:1000000000}));
  assert.equal(r.a.spendingMinutes,1000000000*workMinutes);assert.equal(r.a.remaining,-1999999999);assert.equal(r.a.targetBalance,-2999999999);assert.equal(r.a.goalMonths,null);
 }
 assert.equal(success(calculateSalaryTime({...example,monthlyNet:1000000000})).a.remaining,997850000);
});
for(const [field,bad] of [
 ["monthlyNet",0],["monthlyNet",-1],["monthlyNet",1000000001],["monthlyNet","2400000"],
 ["workMinutes",0],["workMinutes",44641],["workMinutes",1.2],["workMinutes","9600"],
 ["fixedCosts",-1],["spendingA",0.2],["spendingB",NaN],["monthlySavingsGoal",Infinity],
 ["totalSavingsGoal",-1],["fixedCosts",1000000001],["spendingA",Number.MAX_SAFE_INTEGER+1],
])test(`rejects ${field}=${String(bad)}`,()=>{const r=calculateSalaryTime({...example,[field]:bad});assert.equal(r.success,false);assert.ok(r.errors.some(e=>e.field===field));});
for(const input of [null,undefined,[],{}])test(`rejects missing input ${String(input)}`,()=>assert.equal(calculateSalaryTime(input).success,false));
test("raw whole-number parser accepts valid grouping, optional blank only",()=>{
 const p=success(parseSalaryTimeForm({...raw,totalSavingsGoal:""}));assert.deepEqual(p,{workMinutes:9600,fixedCosts:1600000,monthlySavingsGoal:400000,spendingA:550000,spendingB:400000,totalSavingsGoal:null});
 assert.equal(success(parseSalaryTimeForm({...raw,totalSavingsGoal:"0"})).totalSavingsGoal,0);
});
for(const value of ["","1e3","1.0","-1","NaN","Infinity","1,00","1,,000","1 000","1_000","9007199254740993",1000])test(`raw parser rejects malformed/empty required ${String(value)}`,()=>{const r=parseSalaryTimeForm({...raw,fixedCosts:value});assert.equal(r.success,false);assert.ok(r.errors.some(e=>e.field==="fixedCosts"));});
test("raw minute boundary validation",()=>{assert.equal(parseSalaryTimeForm({...raw,workMinutes:"44640"}).success,true);assert.equal(parseSalaryTimeForm({...raw,workMinutes:"44641"}).success,false);});
test("calculator is pure and does not mutate its input",()=>{const before=structuredClone(example);success(calculateSalaryTime(example));assert.deepEqual(example,before);});
