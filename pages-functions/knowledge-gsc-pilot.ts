// R23-A: explicitly reviewed pairs, 2026-12-29. Pages-only; no DB writes or API contract changes.
// A changed title/body/category/answer disables the affected edge until editorial re-review.
import type { PublicListQuestion, PublicQuestion } from "./knowledge-seo";

type Reviewed = { id: string; fingerprint: string; transitionalFingerprint?: string };
const pilots: ReadonlyArray<Reviewed & { targets: readonly Reviewed[] }> = [
  {
    id: "c306937d-d1e8-4ccc-90cb-94028a49a680",
    fingerprint: "e56ab6728ee19d9a8a7329b9f232de4568d50a7ab5deea5aded80459e10d7ec4",
    targets: [
      { id: "a63066af-37bb-43a7-b34f-09f1b58eb7f0", fingerprint: "c8bb4be37469d7712047adedf5deda0e4068e7232072131ed8d7cebb478513b4" },
      // R23-A2 accepts only the reviewed before/after R23-C content during the guarded D1 correction.
      { id: "52c69872-2c7f-4b33-8e97-4747c07c8787",
        fingerprint: "3e2397b9fea0ed028f6b56e6c91811d8e79ff49c434ba0b89debfc0359a8e1db",
        transitionalFingerprint: "a18e921b41c4c2990da03e378d43b871b492d87682fb2095e87332ef1ed31e19" },
    ],
  },
  {
    id: "802f0d99-5153-4581-ae18-93b2ef4b3bfc",
    fingerprint: "c2fe2849fd0c90f84d4cb6d1319eb290e38252cb278f2d9c9f269ab3d9b9bb9d",
    targets: [
      { id: "34d4a69a-28fc-424c-a324-ae079015f26d", fingerprint: "c7161f60e50003288e7fddd9fc68d1ae7197aa99461611de92cd9dc647db3d8d" },
      { id: "23a798b2-e445-40e3-b95a-1aaaedc2bfb5", fingerprint: "98f0d98e5c7ed318816af29063e266f173c3e28a8495dfb81c7f051c96dcd1aa" },
    ],
  },
];

async function reviewedContentMatches(expected: Reviewed, question: PublicQuestion | null): Promise<boolean> {
  if (!question || question.id !== expected.id || question.status !== "published" || !question.answer
    || !question.answer.body.trim() || !question.title.trim()) return false;
  const bytes = new TextEncoder().encode(JSON.stringify([question.title, question.body, question.category, question.answer.body]));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)))
    .map(value => value.toString(16).padStart(2, "0")).join("");
  return expected.fingerprint === hash || expected.transitionalFingerprint === hash;
}

export async function appendKnowledgeGscPilotLinks(question: PublicQuestion, existing: PublicListQuestion[],
  readPublished: (id: string) => Promise<PublicQuestion | null>, totalLimit: number): Promise<PublicListQuestion[]> {
  const pilot = pilots.find(record => record.id === question.id);
  if (!pilot || existing.length >= totalLimit) return existing;
  try {
    if (!await reviewedContentMatches(pilot, question)) return existing;
    const seen = new Set([question.id, ...existing.map(item => item.id)]);
    const targets = pilot.targets.filter(target => !seen.has(target.id)).slice(0, Math.min(3, totalLimit - existing.length));
    const found = await Promise.all(targets.map(async target => {
      try {
        const published = await readPublished(target.id);
        if (!await reviewedContentMatches(target, published) || !published || published.category !== question.category) return null;
        return { id: published.id, title: published.title, category: published.category };
      } catch { return null; } // Fail closed for unavailable or changed targets; keep source page and prior curated links.
    }));
    return [...existing, ...found.filter((item): item is PublicListQuestion => item !== null)];
  } catch { return existing; }
}
