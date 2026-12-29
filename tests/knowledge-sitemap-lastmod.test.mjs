import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { onRequestGet as sitemapRoute } from "../functions/sitemap-knowledge.xml.ts";

const sources = [
  "c306937d-d1e8-4ccc-90cb-94028a49a680",
  "802f0d99-5153-4581-ae18-93b2ef4b3bfc",
];
const canonical = (id) => "https://gyesanbox.kr/knowledge/" + id + "/";
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const timestamp = "2025-11-07T21:36:10.727Z";
const leap = "2024-02-29T00:00:00.000Z";
const future = "9999-12-31T23:59:59.999Z";
const alternate = "2025-12-27T12:59:47.357Z";
const normal = (uuid) => ({
  id: uuid, isAnonymous:true, nickname:null, title:"fixture question", body:"fixture body",
  category:null, createdAt:"2024-01-01T00:00:00.000Z",
  answer:{ id:id(9999), body:"fixture answer", created_at:timestamp,updated_at:timestamp },
  relatedServices:[], isEditorial:true,
});
const production = { KNOWLEDGE_ENV:"production", KNOWLEDGE_PUBLIC_ENABLED:"true", KNOWLEDGE_INDEX_ENABLED:"true" };
const preview = { NEXT_PUBLIC_ENABLE_KNOWLEDGE_PREVIEW:"true" };
const url = "https://gyesanbox.kr/sitemap-knowledge.xml";
const previewUrl = "https://know-02-preview.integrated-calculator.pages.dev/sitemap-knowledge.xml";

async function run(rows, env=production, path=url) {
  const requests = [];
  const response = await sitemapRoute({request:new Request(path),params:{},env:{...env, KNOWLEDGE_SERVICE:{ fetch:async (request)=>{
    const u=new URL(request.url);
    assert.equal(u.pathname,"/api/knowledge/v1/questions");
    assert.equal(u.searchParams.get("limit"),"10");
    assert.equal(u.searchParams.has("q"),false);
    assert.equal(u.searchParams.has("category"),false);
    const n=Number(u.searchParams.get("page"));
    requests.push(n);
    return Response.json({ok:true,data:{items:rows.slice((n-1)*10,n*10),page:n,page_size:10,total:rows.length,total_pages:Math.max(1,Math.ceil(rows.length/10))},request_id:"fixture"});
  }}}});
  return {response,requests};
}
function parse(xml) {
  const dom = new JSDOM(xml,{contentType:"text/xml"});
  const doc=dom.window.document;
  assert.equal(doc.querySelector("parsererror"),null);
  assert.equal(doc.documentElement.namespaceURI,"http://www.sitemaps.org/schemas/sitemap/0.9");
  const result = [...doc.querySelectorAll("url")].map(n=>({
    loc:n.querySelector("loc")?.textContent,lastmod:n.querySelector("lastmod")?.textContent ?? null,
    tags:[...n.children].map(x=>x.localName),
  }));
  dom.window.close();
  return result;
}

test("new exact timestamp fields emit 260 lastmod for 262 valid rows; preserving order and old Worker loc XML", async ()=>{
  // Actual published list envelope + synthetic public rows; no account data copied.
  const rows=[...Array.from({length:260},(_,i)=>normal(id(i+1))),...sources.map(normal)].reverse();
  const old = await run(rows);
  assert.equal(old.response.status,200);
  assert.equal(old.response.headers.get("x-robots-tag"),null);
  assert.equal(old.response.headers.get("cache-control"),"no-store");
  const original=await old.response.text();
  const base=parse(original);
  assert.equal(base.length,262);
  assert.ok(base.every(x=>x.lastmod===null));
  assert.equal(new Set(base.map(x=>x.loc)).size,262);
  const decorated=rows.map((row,i)=>({...row,contentUpdatedAt:i===0?leap:i%2?timestamp:alternate}));
  const expected=new Map(decorated.map(row=>[canonical(row.id),sources.includes(row.id)?null:row.contentUpdatedAt]));
  const current=await run(decorated);
  assert.equal(current.response.status,200);
  assert.match(current.response.headers.get("content-type"),/^application\/xml/);
  const tagged=await current.response.text();
  const parsed=parse(tagged);
  assert.equal(parsed.filter(x=>x.lastmod!==null).length,260);
  assert.deepEqual(parsed.map(x=>x.loc),base.map(x=>x.loc));
  assert.equal(tagged.replace(/<lastmod>[^<]+<\/lastmod>/gu,""),original);
  for(const item of parsed) {
    assert.equal(item.lastmod,expected.get(item.loc));
    assert.deepEqual(item.tags,item.lastmod?["loc","lastmod"]:["loc"]);
  }
  assert.deepEqual(current.requests.toSorted((a,b)=>a-b),Array.from({length:27},(_,i)=>i+1));
});

test("invalid, missing and future contentUpdatedAt are omitted without loc loss, no other timestamps used",async()=>{
  const values=[undefined,null,"","2025-11-07","2025-11-07T21:36:10Z","2025-11-07T21:36:10.727+00:00"," 2025-11-07T21:36:10.727Z","2025-02-29T00:00:00.000Z","2025-02-30T00:00:00.000Z","2025-11-07T24:00:00.000Z",future,0,{},timestamp,leap,timestamp];
  const rows=values.map((value,i)=>({...normal(id(i+1)),contentUpdatedAt:value}));
  rows.push(...sources.map(uuid=>({...normal(uuid),contentUpdatedAt:timestamp})));
  const out=await run(rows,preview,previewUrl);
  assert.equal(out.response.status,200);
  assert.equal(out.response.headers.get("x-robots-tag"),"noindex, nofollow, noarchive");
  assert.equal(out.response.headers.get("cache-control"),"no-store");
  const result=parse(await out.response.text());
  assert.equal(result.length,rows.length);
  const byLoc=new Map(result.map(n=>[n.loc,n.lastmod]));
  for(let i=0;i<13;i++)assert.equal(byLoc.get(canonical(id(i+1))),null);
  assert.equal(byLoc.get(canonical(id(14))),timestamp);
  assert.equal(byLoc.get(canonical(id(15))),leap);
  assert.equal(byLoc.get(canonical(id(16))),timestamp); // repeated valid old values retained
  for(const source of sources)assert.equal(byLoc.get(canonical(source)),null);
});

test("production without SEO index gate remains closed without requesting data",async()=>{
  const out=await run([normal(id(1))],{...production,KNOWLEDGE_INDEX_ENABLED:"false"});
  assert.equal(out.response.status,404);
  assert.deepEqual(out.requests,[]);
});
