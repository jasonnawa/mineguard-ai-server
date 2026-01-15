import { v4 as uuid } from "uuid";
import { Document } from "./document.types";
import { parsePdf } from "../../infrastructure/pdf/pdf.parser";
import {
  saveDocument,
  getDocumentsByOwner,
  getDocumentById,
  updateDocumentAnalysis,
} from "../../infrastructure/storage/document.store";
import { OpenAIClient } from "../../infrastructure/ai/open-ai/open-ai.client";
import { AnalysisService } from "../analysis/analysis.service";
import { saveChunks } from "../../infrastructure/storage/document-chunk.store";
import fs from "fs/promises";
import path from "path";
import { chunkText } from "../../infrastructure/util/text-chunker";

const CHUNK_FILE = path.join(
  process.cwd(),
  "demo-data",
  "chunks",
  "chunk-data.json"
);

export class DocumentService {
  constructor(
    private readonly aiClient: OpenAIClient,
    private readonly analysisService: AnalysisService
  ) {}

  createDocument = async (params: {
    ownerId: string;
    file: Express.Multer.File;
    title?: string;
  }): Promise<Document> => {
    const rawText = await parsePdf(params.file.buffer);

    const document: Document = {
      id: uuid(),
      ownerId: params.ownerId,
      title: params.title || params.file.originalname,
      filename: params.file.originalname,
      size: params.file.size,
      rawText,
      rawBuffer: params.file.buffer,
      createdAt: new Date(),
    };

    saveDocument(document);
    return document;
  };

  createDocumentWithAnalysis = async (params: {
    ownerId: string;
    file: Express.Multer.File;
    title?: string;
  }) => {
    const document = await this.createDocument(params);

    // index before analysis
    await this.indexDocument(document.id, document.rawText);

    const analysis = await this.analysisService.analyzeDocument(
      document.id,
      document.rawText
    );

    updateDocumentAnalysis(document.id, {
      summary: analysis.summary,
      keyPoints: analysis.keyPoints,
      analyzedAt: analysis.analyzedAt,
    });

    return { document, analysis };
  };

  listDocuments = (ownerId: string): Document[] => {
    return getDocumentsByOwner(ownerId);
  };

  getDocument(documentId: string, ownerId: string): Document {
    const doc = getDocumentById(documentId);

    if (!doc || doc.ownerId !== ownerId) {
      throw new Error("Document not found");
    }

    return doc;
  }

  indexDocument = async (documentId: string, rawText: string) => {
    // 1. Try loading cached chunks
    if (process.env.DEMO_MODE === "true") {
      const raw = await fs.readFile(CHUNK_FILE, "utf-8");
      const cached = JSON.parse(raw);

      // attach documentId (important)
      const reused = cached.map((c: any) => ({
        ...c,
        documentId,
      }));
      saveChunks(reused);
      return;
    }
    // 2. Create chunks + embeddings
    const chunks = chunkText(rawText);
    const embeddings = await this.aiClient.embedMany(chunks);

    saveChunks(
      chunks.map((content, i) => ({
        documentId,
        chunkIndex: i,
        content,
        embedding: embeddings[i],
      }))
    );
  };

  compareDocuments = async (
    sourceDocumentId: string,
    targetDocumentId: string
  ) => {
    return await this.analysisService.compare(
      sourceDocumentId,
      targetDocumentId
    );
  };
}
