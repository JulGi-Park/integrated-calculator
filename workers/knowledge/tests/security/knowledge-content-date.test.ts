import { applyD1Migrations, env } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import base from "../../migrations/0001_knowledge_base.sql?raw";
import catalog from "../../migrations/0002_service_catalog.sql?raw";
import { KnowledgePublicEntrypoint } from "../../src/index";

const prod = { ...env, ENVIRONMENT: "production", KNOWLEDGE_API_HOST: "knowledge-api-disabled.invalid", KNOWLEDGE_PUBLIC_ORIGIN: "https://gyesanbox.kr", KNOWLEDGE_ADMIN_ENABLED: "false" } as Env;
const service = () => new KnowledgePublicEntrypoint({} as ExecutionContext, prod);
const req = async (path: string) => {
  const response = await service().fetch(new Request("https://knowledge.internal/api/knowledge/v1" + path));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return (await response.json() as { data: { items: Record<string, unknown>[]; page: number; page_size: number; total: number; total_pages: number; question: Record<string, unknown> } }).data;
};
const id1 = "12345678-1234-4123-8123-123456789abc";
const id2 = "12345678-1234-4123-8123-123456789abd";
const hidden = "12345678-1234-4123-8123-123456789abe";
const answerId = "12345678-1234-4123-8123-123456789abf";
const oldDate = "2025-10-06T07:02:48.167Z";
const newDate = "2025-11-07T21:36:10.727Z";
const newerDate = "2025-12-07T21:36:10.727Z";
const fixtureTriggers = [
"CREATE TRIGGER knowledge_question_content_date_after_insert\nAFTER INSERT ON knowledge_questions\nBEGIN\n  UPDATE knowledge_questions\n  SET content_updated_at = MAX(NEW.created_at, NEW.updated_at)\n  WHERE id = NEW.id;\nEND",
"CREATE TRIGGER knowledge_question_content_date_after_update\nAFTER UPDATE OF title, body, category, nickname, is_anonymous ON knowledge_questions\nWHEN NEW.title IS NOT OLD.title OR NEW.body IS NOT OLD.body\n  OR NEW.category IS NOT OLD.category OR NEW.nickname IS NOT OLD.nickname\n  OR NEW.is_anonymous IS NOT OLD.is_anonymous\nBEGIN\n  UPDATE knowledge_questions\n  SET content_updated_at = MAX(content_updated_at, CASE\n    WHEN NEW.updated_at > OLD.updated_at THEN NEW.updated_at\n    ELSE strftime('%Y-%m-%dT%H:%M:%fZ', 'now')\n  END)\n  WHERE id = NEW.id;\nEND",
"CREATE TRIGGER knowledge_answer_content_date_after_insert\nAFTER INSERT ON knowledge_answers\nBEGIN\n  UPDATE knowledge_questions\n  SET content_updated_at = MAX(content_updated_at, NEW.created_at, NEW.updated_at)\n  WHERE id = NEW.question_id;\nEND",
"CREATE TRIGGER knowledge_answer_content_date_after_update\nAFTER UPDATE OF body ON knowledge_answers\nWHEN NEW.body IS NOT OLD.body\nBEGIN\n  UPDATE knowledge_questions\n  SET content_updated_at = MAX(content_updated_at, CASE\n    WHEN NEW.updated_at > OLD.updated_at THEN NEW.updated_at\n    ELSE strftime('%Y-%m-%dT%H:%M:%fZ', 'now')\n  END)\n  WHERE id = NEW.question_id;\nEND"
];
// D1 schema and trigger SQL read from actual production and preview; test-only fixture.
// No migrations are written or applied outside isolated D1.
async function actualSchema() {
  await env.KNOWLEDGE_DB.prepare("ALTER TABLE knowledge_questions ADD COLUMN content_updated_at TEXT NOT NULL DEFAULT ''").run();
  for (const sql of fixtureTriggers) await env.KNOWLEDGE_DB.prepare(sql).run();
}
async function insert(id:string, createdAt:string, status="published") {
  await env.KNOWLEDGE_DB.prepare("INSERT INTO knowledge_questions (id,is_anonymous,nickname,password_hash,title,body,origin,status,created_at,updated_at) VALUES (?1,1,NULL,'test-only-hash','fixture title','fixture body','admin_seed',?2,?3,?3)").bind(id,status,createdAt).run();
}
const originalKeys = ["id","isAnonymous","nickname","title","body","category","createdAt","answer","relatedServices","isEditorial"];
const original = { id:id1,isAnonymous:true,nickname:null,title:"fixture title",body:"fixture body",category:null,createdAt:oldDate,answer:null,relatedServices:[],isEditorial:true };

describe("R23-B1 public knowledge list contentUpdatedAt", () => {
  beforeAll(async () => {
    await applyD1Migrations(env.KNOWLEDGE_DB, [base,catalog].map((sql,index)=>({name:`${index+1}.sql`,queries:sql.replace(/^--.*$/gm,"").split(";").map(x=>x.trim()).filter(Boolean)})));
  });
  it("adds nullable key on old local schema while preserving list fields and detail shape", async () => {
    await insert(id1,oldDate);
    const list=await req("/questions?limit=1&page=1");
    expect(list).toMatchObject({page:1,page_size:1,total:1,total_pages:1});
    expect(list.items).toEqual([{...original,contentUpdatedAt:null}]);
    const detail=await req("/questions/"+id1);
    expect(detail.question).toEqual(original);
    expect(Object.keys(detail.question)).toEqual(originalKeys);
  });
  it("uses exact DB value on list with real local schema triggers while preserving pagination, identity and detail", async () => {
    await actualSchema();
    await insert(id1,oldDate);
    await insert(id2,newDate);
    await insert(hidden,newerDate,"hidden");
    await env.KNOWLEDGE_DB.prepare("INSERT INTO knowledge_answers(id,question_id,body,created_at,updated_at) VALUES(?1,?2,'fixture answer',?3,?3)").bind(answerId,id1,newDate).run();
    await env.KNOWLEDGE_DB.prepare("UPDATE knowledge_questions SET title='changed title',updated_at=?1 WHERE id=?2").bind(newerDate,id1).run();
    const page1=await req("/questions?limit=1&page=1");
    const page2=await req("/questions?limit=1&page=2");
    expect(page1).toMatchObject({page:1,page_size:1,total:2,total_pages:2});
    expect(page2).toMatchObject({page:2,page_size:1,total:2,total_pages:2});
    expect(page1.items).toEqual([{...original,id:id2,createdAt:newDate,contentUpdatedAt:newDate}]); // unanswered remains valid
    const expected2={...original,title:"changed title",answer:{id:answerId,body:"fixture answer",created_at:newDate,updated_at:newDate}};
    expect(page2.items).toEqual([{...expected2,contentUpdatedAt:newerDate}]); // title change independent of answer date
    expect((await req("/questions/"+id1)).question).toEqual(expected2);
    expect((await req("/questions?q=fixture&limit=10&page=1")).total).toBe(2);
  });
  it("uses null for empty malformed impossible and future DB values without replacing any timestamp", async () => {
    await actualSchema();
    await insert(id1,oldDate);
    for (const bad of ["","not-a-date","2025-02-30T00:00:00.000Z","2025-10-06","9999-12-31T23:59:59.999Z"]) {
      await env.KNOWLEDGE_DB.prepare("UPDATE knowledge_questions SET content_updated_at=?1 WHERE id=?2").bind(bad,id1).run();
      expect((await req("/questions")).items[0]).toEqual({...original,contentUpdatedAt:null});
      expect((await req("/questions/"+id1)).question).toEqual(original);
    }
  });
});
