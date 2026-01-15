import { DocumentService } from "./document.service";
import { DocumentController } from "./document.controller";
import { aiClient } from "../../infrastructure/ai/ai.module";
import { analysisService } from "../analysis/analysis.module";


const documentService = new DocumentService(aiClient, analysisService);

export const documentController = new DocumentController(documentService);
