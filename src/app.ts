import express, { Application } from 'express';
import cors from 'cors'
import authRoutes from './modules/auth/auth.routes';
import documentRoutes from './modules/documents/document.routes';

import { requireAuth } from './modules/auth/auth.middleware';
import qaRoutes from './modules/qa/qa.routes';

const app: Application = express();
app.use(cors());
app.use(express.json());

// Public
app.use('/api/auth', authRoutes);

// Protected
app.use('/api/documents', requireAuth, documentRoutes);
app.use('/api/qa',requireAuth, qaRoutes);


export default app;
