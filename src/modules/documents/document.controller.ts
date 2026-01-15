import { Request, Response } from "express";
import { DocumentService } from "./document.service";
import { getDocumentById } from "../../infrastructure/storage/document.store";

export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  uploadDocument = async (req: Request, res: Response) => {
    if (!req.file) {
      return res.status(400).json({ message: "PDF file required" });
    }

    const { document, analysis } =
      await this.documentService.createDocumentWithAnalysis({
        ownerId: req.user!.id,
        file: req.file,
        title: req.body.title,
      });

    res.status(201).json({
      id: document.id,
      title: document.title,
      size: document.size,
      createdAt: document.createdAt,
      analysis,
    });
  };

  getMyDocuments = (req: Request, res: Response) => {
    const documents = this.documentService.listDocuments(req.user!.id);

    res.json(
      documents.map((d) => ({
        id: d.id,
        title: d.title,
        size: d.size,
        createdAt: d.createdAt,
        analysis: d.analysis,
      }))
    );
  };

  getSingleDocument = (req: Request, res: Response) => {
    try {
      const doc = this.documentService.getDocument(req.params.id, req.user!.id);

      res.json({
        id: doc.id,
        title: doc.title,
        size: doc.size,
        createdAt: doc.createdAt,
        analysis: doc.analysis,
      });
    } catch {
      res.status(404).json({ message: "Document not found" });
    }
  };

  downloadDocument = (req: Request, res: Response) => {
    try {
      const doc = getDocumentById(req.params.id);

      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${doc.filename}"`
      );

      res.send(doc.rawBuffer);
    } catch {
      res.status(500).json({ message: "Internal server error" });
    }
  };

  compareDocuments = async (req: Request, res: Response) => {
    try {
      const { sourceDocumentId, targetDocumentId } = req.body;

      const comparison = await this.documentService.compareDocuments(
        sourceDocumentId,
        targetDocumentId
      );

      return res.status(200).json(comparison);
    } catch (err) {
      console.error("COMPARE_DOCUMENTS_ERROR", err);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  };
}
