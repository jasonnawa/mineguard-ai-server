import { v4 as uuid } from "uuid";
import { AIClient } from "../../infrastructure/ai/open-ai/open-ai.client";
import { getDocumentById } from "../../infrastructure/storage/document.store";
import {
  getQAsForDocument,
  saveQA,
} from "../../infrastructure/storage/qa.store";
import { QuestionAnswer } from "./qa.types";
import { getChunksByDocument } from "../../infrastructure/storage/document-chunk.store";
import { cosineSimilarity } from "../../infrastructure/util/vector";

export class QAService {
  constructor(private aiClient: AIClient) {}

  askQuestion = async (
    documentId: string,
    question: string
  ): Promise<QuestionAnswer> => {
    const document = getDocumentById(documentId);

    if (!document) {
      throw new Error("Document not found");
    }

    const answer = await this.aiClient.answerQuestion(
      document.rawText,
      question
    );

    const qa: QuestionAnswer = {
      id: uuid(),
      documentId,
      question,
      answer,
      createdAt: new Date(),
    };

    saveQA(qa);
    return qa;
  };

  queryDocument = async (documentId: string, question: string) => {
    const chunks = getChunksByDocument(documentId);
    console.log(chunks.length);

    //return document not indexed message instead
    if (!chunks.length) throw new Error("Document not indexed");

    const questionEmbedding = await this.aiClient.embed(question);

    const relevant = chunks
      .map((chunk) => ({
        chunk,
        score: cosineSimilarity(questionEmbedding, chunk.embedding),
      }))
      .filter((r) => r.score > 0.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((r) => r.chunk.content);

    if (!relevant.length) {
      return {
        id: uuid(),
        documentId,
        question,
        answer: "Not found in the document.",
        createdAt: new Date(),
      };
    }

    console.table(
      chunks.map((c) => ({
        index: c.chunkIndex,
        score: cosineSimilarity(questionEmbedding, c.embedding),
        preview: c.content.slice(0, 80),
      }))
    );

    const context = relevant.join("\n\n");

    const answer = await this.aiClient.answerQuestion(context, question);
    const qa: QuestionAnswer = {
      id: uuid(),
      documentId,
      question,
      answer,
      createdAt: new Date(),
    };

    saveQA(qa);
    return qa;
  };

  getHistory = (documentId: string): QuestionAnswer[] => {
    const document = getDocumentById(documentId);

    if (!document) {
      throw new Error("Document not found");
    }

    return getQAsForDocument(documentId);
  };
}
