import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { onRequestGet } from "../functions/knowledge/[questionId].ts";

// Public GET snapshots, captured and independently compared to live HTML 2026-12-29.
const rows = JSON.parse(readFileSync(new URL("./fixtures/knowledge-gsc-pilot-public-261229.json", import.meta.url), "utf8"));
const [loan, daily, amortized, weekly, amount, threshold] = rows;
const publicMap = new Map(rows.map(row=>[row.id,row]));
const request = (source, changes = new Map(), host="gyesanbox.kr", index=true) => {
  const calls=[];
  const ctx = {request:new Request(`https://${host}/knowledge/${source.id}/`),params:{questionId:source.id},env:{
    KNOWLEDGE_ENV:"production", KNOWLEDGE_PUBLIC_ENABLED:"true", KNOWLEDGE_INDEX_ENABLED:String(index),
    ...(host!=="gyesanbox.kr" ? {NEXT_PUBLIC_ENABLE_KNOWLEDGE_PREVIEW:"true"}:{}),
    KNOWLEDGE_SERVICE:{fetch:async req=>{
      assert.equal(req.method,"GET");
      assert.equal(new URL(req.url).hostname,"knowledge.internal");
      const id=new URL(req.url).pathname.split("/").at(-1); calls.push(id);
      const q=changes.has(id)?changes.get(id):publicMap.get(id);
      if(q instanceof Error) throw q;
      if(typeof q==="function") return q(req);
      return q ? Response.json({ok:true,data:{question:q}}) : new Response(null,{status:404});
    }}
  }};
  return {ctx,calls};
};
async function verify(source, expected, changes, host, index=true) {
  const {ctx,calls}=request(source,changes,host,index);
  const response=await onRequestGet(ctx);
  assert.equal(response.status,200);
  const dom=new JSDOM(await response.text());
  try {
    const document=dom.window.document;
    assert.equal(document.querySelectorAll('h1').length,1);
    assert.equal(document.querySelector('h1').textContent,changes?.get(source.id)?.title??source.title);
    assert.equal(document.querySelector('link[rel=canonical]').href,`https://gyesanbox.kr/knowledge/${source.id}/`);
    assert.equal(document.querySelector('meta[name=robots]').content,host&&host!=="gyesanbox.kr"||!index?"noindex, nofollow, noarchive":"index, follow");
    const links=[...document.querySelectorAll('.knowledge-related-list a')];
    assert.deepEqual(links.map(a=>a.getAttribute('href')),expected.map(q=>`/knowledge/${q.id}/`));
    for(const [i,a] of links.entries()) {
      assert.ok(a.textContent.includes(expected[i].title));
      assert.equal(a.querySelector('span').textContent,expected[i].title);
    }
    assert.equal(new Set(links.map(a=>a.href)).size,links.length);
    assert.equal(document.querySelectorAll('a[href*="javascript:"]').length,0);
    return calls;
  } finally {dom.window.close();}
}
test("R23-A: approved contextual hrefs appear in initial loan and weekly detail HTML with verified titles",async()=>{
  assert.deepEqual(await verify(loan,[daily,amortized]),[loan.id,daily.id,amortized.id]);
  assert.deepEqual(await verify(weekly,[amount,threshold]),[weekly.id,amount.id,threshold.id]);
});
test("R23-A: target status/malformed content changes fail closed without turning source into 503",async()=>{
  await verify(loan,[amortized],new Map([[daily.id,null]]));
  await verify(loan,[amortized],new Map([[daily.id,new Error('upstream unavailable')]]));
  await verify(loan,[amortized],new Map([[daily.id,{...daily,title:'changed'}]]));
  await verify(loan,[amortized],new Map([[daily.id,{...daily,answer:{body:'changed'}}]]));
  await verify(loan,[amortized],new Map([[daily.id,{...daily,category:'unrelated'}]]));
});
test("R23-A: unrelated and modified source pages keep no new hrefs and make no target reads",async()=>{
  assert.deepEqual(await verify(daily,[]),[daily.id]);
  for(const changed of [{...loan,title:'changed'},{...loan,answer:{body:'changed'}},{...loan,category:'unrelated'}])
    assert.deepEqual(await verify(loan,[],new Map([[loan.id,changed]])),[loan.id]);
});
test("R23-A: Preview and index-disabled gates still protect robots and canonical",async()=>{
  await verify(loan,[daily,amortized],undefined,"pilot.integrated-calculator.pages.dev");
  await verify(loan,[daily,amortized],undefined,"gyesanbox.kr",false);
});

test("R23-A: existing curated links remain first, duplicates and cap never cause extra targets",async()=>{
  const {appendKnowledgeGscPilotLinks}=await import("../pages-functions/knowledge-gsc-pilot.ts");
  const source={...loan,status:"published"};
  const prior=[{id:daily.id,title:daily.title,category:daily.category}];
  const calls=[];
  const readPublished=async id=>{calls.push(id);return {...publicMap.get(id),status:"published"};};
  const result=await appendKnowledgeGscPilotLinks(source,prior,readPublished,5);
  assert.deepEqual(result.map(q=>q.id),[daily.id,amortized.id]);
  assert.deepEqual(calls,[amortized.id]);
  assert.equal(result[0],prior[0]);
  calls.length=0;
  assert.equal(await appendKnowledgeGscPilotLinks(source,prior,readPublished,1),prior);
  assert.deepEqual(calls,[]);
});

test("R23-A: slow optional target aborts within the short budget without losing healthy link or main response",async()=>{
  let aborted=false;
  const slow=req=>new Promise((_,reject)=>req.signal.addEventListener("abort",()=>{aborted=true;reject(new Error("target aborted"));},{once:true}));
  const started=performance.now();
  await verify(loan,[amortized],new Map([[daily.id,slow]]));
  assert.ok(aborted,"optional target must actually abort, not just be ignored");
  assert.ok(performance.now()-started<4500,"source must not wait for default 8s optional target ceiling");
});

// The approved R23-C answer is not checked into this public repository before its D1 publication.
// Supply the exact reviewed candidate file for the pre-deployment compatibility gate.
const candidatePath=process.env.R23_C_CANDIDATE_FILE;
test("R23-A2: exact approved old and new 52c bodies retain all four links; third body does not",{skip:!candidatePath},async()=>{
  const {createHash}=await import("node:crypto");
  const sha=value=>createHash("sha256").update(value).digest("hex");
  const raw=readFileSync(candidatePath);
  assert.equal(sha(raw),"9867d60ee3429434585f12668f2384d500ba06ee4ac7d36da27f3dcb0ced1b3e");
  const review=JSON.parse(raw.toString("utf8")).targets.find(row=>row.question_id===amortized.id);
  assert.equal(review.status,"published");
  assert.equal(review.title,amortized.title);
  assert.equal(review.question_body,amortized.body);
  assert.equal(review.answer_body,amortized.answer.body);
  const updated={...amortized,answer:{body:review.candidate_answer_body}};
  assert.equal(sha(updated.answer.body),"33df490e48d36d5b71823cb67a928209a7c21e5978bf18f1c1cee64f5013100c");
  assert.equal(sha(JSON.stringify([updated.title,updated.body,updated.category,updated.answer.body])),"a18e921b41c4c2990da03e378d43b871b492d87682fb2095e87332ef1ed31e19");
  await verify(loan,[daily,amortized]);
  await verify(loan,[daily,updated],new Map([[updated.id,updated]]));
  await verify(loan,[daily],new Map([[updated.id,{...updated,answer:{body:updated.answer.body+" third unapproved body"}}]]));
  await verify(weekly,[amount,threshold]);
});
