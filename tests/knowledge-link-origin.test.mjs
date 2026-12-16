import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { splitKnowledgeAnswerLinks } from "../lib/knowledge/answer-links.ts";
import { knowledgeAuthorLabel } from "../lib/knowledge/author-display.ts";
import { renderKnowledgeQuestion } from "../pages-functions/knowledge-seo.ts";
import { renderKnowledgeList } from "../pages-functions/knowledge-list.ts";
import { getPublicKnowledgeQuestion, listPublicKnowledgeQuestions } from "../workers/knowledge/src/api/knowledge.ts";

const hosts = ["minimumwage.go.kr","www.minimumwage.go.kr","www.hometax.go.kr","www.mohw.go.kr"];
const links = (s) => splitKnowledgeAnswerLinks(s).filter(x=>typeof x !== "string");
test("exact official hosts and query strings",()=>{
 for (const h of hosts) {
  const url="https://"+h+"/page?a=1&b=2";
  assert.equal(links(url)[0]?.href,url);
 }
 assert.equal(links("https://www.law.go.kr/법령/근로기준법").length,1);
 assert.equal(links("https://gyesanbox.kr/calculators/salary/").length,1);
});
test("new hosts do not admit spoofed or malformed URLs",()=>{
 for(const s of ["javascript:alert(1)","data:text/html,hi","file:///tmp/x",
 "http://www.mohw.go.kr/x","https://www.mohw.go.kr.evil.example/x",
 "https://evil.www.mohw.go.kr/x","https://www.hometax.go.kr@evil.example/x",
 "https://user@www.hometax.go.kr/x","https://www.hometax.go.kr:444/x",
 "https://www.hometax.go.kr:443/x","https://%77ww.hometax.go.kr/x",
 "https://www.mohw.go.kr\\@evil.example/x","https://www.mohw.go.kr.evil/x"]) assert.equal(links(s).length,0,s);
});
const id="12345678-1234-4123-8123-123456789abc";
const row=(origin,anon=1)=>({id,origin,is_anonymous:anon,nickname:"표시닉네임",title:"질문",body:"질문 본문",category:null,status:"published",created_at:"2026-12-16T00:00:00Z",updated_at:"2026-12-16T00:00:00Z",password_hash:"private"});
function dbFor(r){
 return {prepare(sql){return {bind(){return this;},async first(){return sql.includes("COUNT(*)")?{total:1}:sql.includes("knowledge_answers")?{body:"공식답변"}:r;},async all(){return {results:sql.includes("knowledge_questions")?[r]:[]};}}}};
}
test("public list and detail derive only editorial flag; no raw origin or private fields",async()=>{
 for(const [origin,anon,editorial,label] of [
 ["admin_seed",1,true,"계산박스 편집 콘텐츠"],["user",1,false,"익명"],
 ["user",0,false,"표시닉네임"],[undefined,1,false,"익명"],["unexpected",0,false,"표시닉네임"],["ADMIN_SEED",1,false,"익명"]
 ]){
  const env={KNOWLEDGE_DB:dbFor(row(origin,anon))};
  const detail=await getPublicKnowledgeQuestion(env,"test",id);
  const data=(await detail.response.json()).data.question;
  assert.equal(data.isEditorial,editorial);
  for(const field of ["origin","password_hash","passwordConfigured","updatedAt","status"])assert.equal(field in data,false,field);
  assert.equal(data.nickname,anon?null:"표시닉네임");
  assert.equal(knowledgeAuthorLabel(data),label);
  const list=await listPublicKnowledgeQuestions(new Request("https://local.invalid/questions?limit=10&page=1"),env,"test");
  const item=(await list.response.json()).data.items[0];
  assert.equal(item.isEditorial,editorial);assert.equal("origin" in item,false);
  const html=renderKnowledgeQuestion({...data,status:"published",answer:{body:'<script>alert(1)</script> https://www.mohw.go.kr/x?a=1&b=2'}}, "production",[],undefined,{publicEnabled:true,indexEnabled:true});
  const doc=new JSDOM(html).window.document;
  assert.ok(doc.querySelector(".knowledge-meta")?.textContent?.includes(label));
  assert.equal(doc.querySelector(".knowledge-answer__body script"),null);
  assert.equal(doc.querySelector(".knowledge-answer__body a")?.getAttribute("href"),"https://www.mohw.go.kr/x?a=1&b=2");
  const listDoc=new JSDOM(renderKnowledgeList({items:[item],page:1,total:1,totalPages:1})).window.document;
  assert.ok(listDoc.querySelector("li")?.textContent?.includes(label));
 }
});
test("unknown or missing display flags fail safely",()=>{
 assert.equal(knowledgeAuthorLabel({isEditorial:"true",isAnonymous:true,nickname:"hidden"}),"익명");
 assert.equal(knowledgeAuthorLabel({}),"익명");
 assert.equal(knowledgeAuthorLabel({isAnonymous:false}),"질문 작성자");
});

const existingRoots = [
 "law.go.kr","moel.go.kr","nts.go.kr","work24.go.kr","ei.go.kr",
 "seoul.go.kr","fsc.go.kr","molit.go.kr","incheon.go.kr","work.go.kr",
 "easylaw.go.kr","nps.or.kr","nhis.or.kr","kinfa.or.kr","energy.or.kr",
 "opinet.co.kr","gyesanbox.kr","kbstar.com","kbcard.com","kbthink.com",
 "kebhana.com","help.sell.smartstore.naver.com"
];
test("existing roots enforce DNS label boundaries",()=>{
 for(const root of existingRoots){
  for(const host of [root,"sub."+root,"deep.sub."+root])
   assert.equal(links("https://"+host+"/x").length,1,host);
  for(const host of ["evil"+root,"evil."+root+".example",""+root+".evil.example"])
   assert.equal(links("https://"+host+"/x").length,0,host);
 }
});
test("exact hosts reject spoofing, subdomains and parser tricks",()=>{
 for(const host of hosts){
  for(const authority of ["evil."+host,"evil"+host,host+".evil.example","user@"+host,host+":443",host+":444","%77"+host,host+"\\@evil.example"])
   assert.equal(links("https://"+authority+"/x").length,0,authority);
  assert.equal(links("https://"+host+"/x?a=1&b=2")[0]?.href,"https://"+host+"/x?a=1&b=2");
 }
});
