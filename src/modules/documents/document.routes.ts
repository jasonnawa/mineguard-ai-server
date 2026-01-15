import { Router } from 'express';
import { uploadPdf } from '../../middleware/upload.middleware';
import { documentController } from './document.module';

const router = Router();

router.post('/upload', uploadPdf.single('file'), documentController.uploadDocument);
router.post('/compare', documentController.compareDocuments)

router.get("/", documentController.getMyDocuments);
router.get("/:id", documentController.getSingleDocument);
router.get("/:id/download", documentController.downloadDocument);

export default router;
