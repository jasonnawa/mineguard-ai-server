import { Request, Response } from "express";
import { QAService } from "./qa.service";

export class QAController {
  constructor(private qaService: QAService) {}

  askQuestion = async (req: Request, res: Response) => {
    const { documentId } = req.params;
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({ error: "Question is required" });
    }

    const qa = await this.qaService.queryDocument(documentId, question);
    res.status(201).json(qa);
  };

  getHistory = (req: Request, res: Response) => {
    const { documentId } = req.params;
    const history = this.qaService.getHistory(documentId);
    res.json(history);
  };
}
