/** Public display only. The server derives isEditorial from the stored origin. */
export type KnowledgeAuthorDisplay = {
  isEditorial?: boolean;
  isAnonymous?: boolean;
  nickname?: string | null;
};

export function knowledgeAuthorLabel(author: KnowledgeAuthorDisplay): string {
  if (author.isEditorial === true) return "계산박스 편집 콘텐츠";
  if (author.isAnonymous !== false) return "익명";
  return author.nickname || "질문 작성자";
}
