import { QuestionAnswer } from "../../modules/qa/qa.types";

const qaStore = new Map<string, QuestionAnswer[]>();

export function saveQA(qa: QuestionAnswer) {
  const existing = qaStore.get(qa.documentId) ?? [];
  existing.push(qa);
  qaStore.set(qa.documentId, existing);
}

export function getQAsForDocument(documentId: string): QuestionAnswer[] {
  return qaStore.get(documentId) ?? [];
}
