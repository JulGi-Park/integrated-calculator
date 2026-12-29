import { fetchPublishedQuestion, RELATED_QUESTION_LIMIT, notFound, renderKnowledgeQuestion, resolveKnowledgeRuntime, unavailable, type KnowledgePageFunctionContext } from "../../pages-functions/knowledge-seo";
import { appendKnowledgeGscPilotLinks } from "../../pages-functions/knowledge-gsc-pilot";
import { curatedKnowledgeSeo } from "../../pages-functions/knowledge-curated-seo";
import { knowledgeDetailPath, normalizeKnowledgeQuestionId } from "../../lib/knowledge/seo";

const responseHeaders = (environment: "preview" | "production") => ({
  "Content-Type": "text/html; charset=UTF-8",
  "Cache-Control": "no-store",
  ...(environment === "preview" ? { "X-Robots-Tag": "noindex, nofollow, noarchive" } : {}),
});

export const onRequestGet = async (context: KnowledgePageFunctionContext): Promise<Response> => {
  const url = new URL(context.request.url);
  const runtime = resolveKnowledgeRuntime(url, context.env);
  if (!runtime) return notFound();
  const requestedId = context.params.questionId ?? "";
  let id: string;
  try {
    id = normalizeKnowledgeQuestionId(requestedId);
  } catch {
    return notFound();
  }
  const requestedPath = `/knowledge/${requestedId}/`;
  if (url.pathname !== requestedPath && url.pathname !== requestedPath.slice(0, -1)) return notFound();
  if (url.pathname !== knowledgeDetailPath(id)) return Response.redirect(new URL(knowledgeDetailPath(id), url.origin), 308);
  try {
    const question = await fetchPublishedQuestion(runtime, id);
    if (!question) return notFound();
    const curated = await curatedKnowledgeSeo({ environment: runtime.environment,
      curatedEnabled: runtime.curatedEnabled,
      db: context.env.KNOWLEDGE_SEO_IDENTITY_DB, question,
      readPublished: (targetId) => fetchPublishedQuestion(runtime, targetId) });
    const related = await appendKnowledgeGscPilotLinks(question, curated.related,
      targetId => fetchPublishedQuestion(runtime, targetId, 2000), RELATED_QUESTION_LIMIT);
    const headers = responseHeaders(runtime.environment);
    return new Response(renderKnowledgeQuestion(question, runtime.environment, related, curated.metadata, runtime), { status: 200, headers });
  } catch {
    return unavailable();
  }
};
