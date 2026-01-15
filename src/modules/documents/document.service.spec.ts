import { DocumentService } from "./document.service";
import * as pdfParser from "../../infrastructure/pdf/pdf.parser";
import * as docStore from "../../infrastructure/storage/document.store";
import * as chunkStore from "../../infrastructure/storage/document-chunk.store";
import { chunkText } from "../../infrastructure/util/text-chunker";

jest.mock("uuid", () => ({
  v4: jest.fn(() => "mock-uuid"),
}));

jest.mock("../../infrastructure/pdf/pdf.parser");
jest.mock("../../infrastructure/storage/document.store");
jest.mock("../../infrastructure/storage/document-chunk.store");
jest.mock("../../infrastructure/util/text-chunker");

const mockAiClient = {
  embed: jest.fn(),
  embedMany: jest.fn(),
};

const mockAnalysisService = {
  analyzeDocument: jest.fn(),
};


describe("DocumentService.createDocument", () => {
  const service = new DocumentService(mockAiClient as any, mockAnalysisService as any);

  const mockFile = {
    originalname: "test.pdf",
    buffer: Buffer.from("mock pdf content"),
    size: 123,
  } as Express.Multer.File;

  beforeEach(() => {
    jest.clearAllMocks();
    (pdfParser.parsePdf as jest.Mock).mockResolvedValue("parsed text");
    (docStore.saveDocument as jest.Mock).mockImplementation(() => {});
  });

  it("should parse PDF and save document", async () => {
    const document = await service.createDocument({ ownerId: "user1", file: mockFile });

    expect(pdfParser.parsePdf).toHaveBeenCalledWith(mockFile.buffer);
    expect(docStore.saveDocument).toHaveBeenCalledWith(expect.objectContaining({
      ownerId: "user1",
      title: "test.pdf",
      rawText: "parsed text",
    }));
    expect(document.id).toBeDefined();
    expect(document.createdAt).toBeInstanceOf(Date);
  });

  it("should use provided title if given", async () => {
    const document = await service.createDocument({ ownerId: "user1", file: mockFile, title: "Custom Title" });
    expect(document.title).toBe("Custom Title");
  });
});


describe("DocumentService.createDocumentWithAnalysis", () => {
  const service = new DocumentService(mockAiClient as any, mockAnalysisService as any);

  const mockFile = {
    originalname: "test.pdf",
    buffer: Buffer.from("mock pdf content"),
    size: 123,
  } as Express.Multer.File;

  beforeEach(() => {
    jest.clearAllMocks();
    (pdfParser.parsePdf as jest.Mock).mockResolvedValue("parsed text");
    (chunkText as jest.Mock).mockReturnValue(["chunk1", "chunk2"]);
    mockAiClient.embedMany.mockResolvedValue([0.1, 0.2]);
    mockAnalysisService.analyzeDocument.mockResolvedValue({
      summary: "summary",
      keyPoints: ["point1", "point2"],
      analyzedAt: new Date(),
    });
    (docStore.saveDocument as jest.Mock).mockImplementation(() => {});
    (docStore.updateDocumentAnalysis as jest.Mock).mockImplementation(() => {});
    (chunkStore.saveChunks as jest.Mock).mockImplementation(() => {});
  });

  it("should create document, index chunks, and perform analysis", async () => {
    const result = await service.createDocumentWithAnalysis({ ownerId: "user1", file: mockFile });

    expect(result.document.rawText).toBe("parsed text");
    expect(mockAiClient.embedMany).toHaveBeenCalledWith(["chunk1", "chunk2"]);
    expect(chunkStore.saveChunks).toHaveBeenCalledWith(expect.any(Array));
    expect(mockAnalysisService.analyzeDocument).toHaveBeenCalledWith(result.document.id, "parsed text");
    expect(docStore.updateDocumentAnalysis).toHaveBeenCalledWith(result.document.id, expect.objectContaining({
      summary: "summary",
      keyPoints: ["point1", "point2"]
    }));
  });
});


describe("DocumentService.listDocuments & getDocument", () => {
  const service = new DocumentService(mockAiClient as any, mockAnalysisService as any);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should return documents for owner", () => {
    (docStore.getDocumentsByOwner as jest.Mock).mockReturnValue([{ id: "doc1" }]);
    const docs = service.listDocuments("user1");
    expect(docs).toEqual([{ id: "doc1" }]);
    expect(docStore.getDocumentsByOwner).toHaveBeenCalledWith("user1");
  });

  it("should return document if owner matches", () => {
    (docStore.getDocumentById as jest.Mock).mockReturnValue({ id: "doc1", ownerId: "user1" });
    const doc = service.getDocument("doc1", "user1");
    expect(doc.id).toBe("doc1");
  });

  it("should throw error if document not found or owner mismatch", () => {
    (docStore.getDocumentById as jest.Mock).mockReturnValue(null);
    expect(() => service.getDocument("doc1", "user1")).toThrow("Document not found");

    (docStore.getDocumentById as jest.Mock).mockReturnValue({ id: "doc1", ownerId: "user2" });
    expect(() => service.getDocument("doc1", "user1")).toThrow("Document not found");
  });
});


describe("DocumentService.indexDocument", () => {
  const service = new DocumentService(mockAiClient as any, mockAnalysisService as any);

  beforeEach(() => {
    jest.clearAllMocks();
    (chunkText as jest.Mock).mockReturnValue(["chunk1", "chunk2"]);
    mockAiClient.embedMany.mockResolvedValue([0.1, 0.2]);
    (chunkStore.saveChunks as jest.Mock).mockImplementation(() => {});
  });

  it("should chunk text, embed, and save chunks", async () => {
    await service.indexDocument("doc1", "some long text");

    expect(chunkText).toHaveBeenCalledWith("some long text");
    expect(mockAiClient.embedMany).toHaveBeenCalledWith(["chunk1", "chunk2"]);
    expect(chunkStore.saveChunks).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ documentId: "doc1", chunkIndex: 0 }),
      expect.objectContaining({ documentId: "doc1", chunkIndex: 1 }),
    ]));
  });
});
