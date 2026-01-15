import { Router } from 'express';
import { qaController } from './qa.module';

const router = Router();


router.post('/documents/:documentId', qaController.askQuestion);
router.get('/documents/:documentId', qaController.getHistory);

export default router;
