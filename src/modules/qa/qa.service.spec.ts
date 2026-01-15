import { QAService } from "./qa.service";
import { OpenAIClient } from "../../infrastructure/ai/open-ai/open-ai.client";
import * as documentStore from "../../infrastructure/storage/document.store";
import * as qaStore from "../../infrastructure/storage/qa.store";

jest.mock("uuid", () => ({
  v4: jest.fn(() => "mock-uuid"),
}));

jest.mock("../../infrastructure/storage/document.store");
jest.mock("../../infrastructure/storage/qa.store");

describe("QAService.askQuestion", () => {
  let qaService: QAService;
  let aiClient: jest.Mocked<OpenAIClient>;

  beforeEach(() => {
    aiClient = {
      answerQuestion: jest.fn(),
    } as any;

    qaService = new QAService(aiClient);
    jest.clearAllMocks();
  });

  it("returns an answer for an existing document", async () => {
    (documentStore.getDocumentById as jest.Mock).mockReturnValue({
      id: "doc-1",
      rawText: "Tyre inspections must be conducted weekly.",
    });

    aiClient.answerQuestion.mockResolvedValue(
      "Tyre inspections must be conducted weekly."
    );

    const result = await qaService.askQuestion(
      "doc-1",
      "How often are tyre inspections conducted?"
    );

    expect(aiClient.answerQuestion).toHaveBeenCalledWith(
      "Tyre inspections must be conducted weekly.",
      "How often are tyre inspections conducted?"
    );

    expect(result).toMatchObject({
      documentId: "doc-1",
      question: "How often are tyre inspections conducted?",
      answer: "Tyre inspections must be conducted weekly.",
    });

    expect(qaStore.saveQA).toHaveBeenCalledTimes(1);
  });

  it("throws when document does not exist", async () => {
    (documentStore.getDocumentById as jest.Mock).mockReturnValue(null);

    await expect(
      qaService.askQuestion("missing-doc", "Any question")
    ).rejects.toThrow("Document not found");

    expect(qaStore.saveQA).not.toHaveBeenCalled();
  });
});
