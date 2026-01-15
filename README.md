### MineGuard AI (Proof of concept) –  Server

AI-powered compliance document analysis and Q&A backend built with Node.js, Express, TypeScript, and OpenAI.

This service allows users to upload compliance documents (PDFs), automatically analyze them (summary + key points), index them for semantic search, and ask questions grounded strictly in document content.


### Core Features
1. Document Management

    - Upload PDF documents

    - Extract raw text from PDFs

    - Persist documents in local storage (in-memory / file-backed)

2. Document Analysis

    - Automatic document summarization

    - Extraction of structured key points

    - Chunk-based processing to handle large documents

    - Cached analysis results stored on disk

3. Semantic Indexing (RAG-ready)

    - Document text is chunked deterministically

    - Chunks are embedded and stored

    - Chunk reuse is enforced (no re-chunking once indexed)

4. Document Q&A

    - Ask questions about a document

    - Relevant chunks selected using cosine similarity

    - Answers are generated strictly from document context

    - Question/answer history persisted(in-memory) per document



### Project Structure

```text
src/
├── modules/
│   ├── documents/
│   │   ├── document.controller.ts
│   │   ├── document.service.ts
│   │   └── document.types.ts
│   │
│   ├── analysis/
│   │   ├── analysis.service.ts
│   │   ├── analysis.types.ts
│   │   └── analysis.prompts.ts
│   │
│   └── qa/
│       ├── qa.service.ts
│       └── qa.types.ts
│
├── infrastructure/
│   ├── ai/
│   │   └── ai.client.ts
│   │
│   ├── pdf/
│   │   └── pdf.parser.ts
│   │
│   ├── storage/
│   │   ├── document.store.ts
│   │   ├── document-chunk.store.ts
│   │   └── qa.store.ts
│   │
│   └── util/
│       ├── text-chunker.ts
│       ├── vector.ts
│       └── json-parser.ts
│
└── server.ts
```

# Analysis & Caching Strategy
### Chunking

- Documents are chunked once using chunkText() util function
- Chunks are persisted to disk
- Re-indexing never recreates chunks

### Summaries

- Partial summaries generated per chunk
- Final summary composed from partial summaries

### Key Points

- Extracted per chunk
- Combined into a structured JSON result


# API Endpoints

## Authentication

All endpoints require authentication.

```Authorization: Bearer <access_token>```

## Documents
### Upload Document
```POST api/documents/upload```

### Headers

```Content-Type: multipart/form-data
Authorization: Bearer <token>
```


#### Response (201)

```json
{
  "id": "uuid",
  "title": "ACME Mine Tyre Procedure",
  "size": 35258,
  "createdAt": "2026-01-06T10:10:02.209Z",
  "analysis": {
    "summary": "...",
    "keyPoints": ["..."],
    "analyzedAt": "2026-01-06T10:10:10.000Z"
  }
}
```
### List Documents
```GET /api/documents```

#### Response (200)

```json
[
  {
    "id": "uuid",
    "title": "ACME Mine Tyre Procedure",
    "size": 35258,
    "createdAt": "2026-01-06T10:10:02.209Z",
    "analysis": {
      "summary": "...",
      "keyPoints": ["..."]
    }
  }
]
```

### Get Single Document
```GET /api/documents/:id```

#### Response (200)

```json
{
  "id": "uuid",
  "title": "ACME Mine Tyre Procedure",
  "size": 35258,
  "createdAt": "2026-01-06T10:10:02.209Z",
  "analysis": {
    "summary": "...",
    "keyPoints": ["..."]
  }
}
```

### Download Document PDF
```GET /api/documents/:id/download```

#### Response

- Content-Type: ```application/pdf```
- Inline PDF stream

### Q&A (Chat)
#### Ask a Question About a Document
```POST /api/qa/documents/:id```

#### Request Body

```json
{
  "question": "What are the tyre inspection requirements?"
}
```

#### Response (201)

```json
{
  "id": "uuid",
  "documentId": "uuid",
  "question": "What are the tyre inspection requirements?",
  "answer": "Tyres must be inspected weekly by the Tyre Bay team...",
  "createdAt": "2026-01-06T11:02:45.000Z"
}
```

### Get Q&A History for a Document
```GET /api/qa/documents/:documentId```

#### Response (200)
```json
[
  {
    "id": "uuid",
    "question": "What are the tyre inspection requirements?",
    "answer": "Tyres must be inspected weekly...",
    "createdAt": "2026-01-06T11:02:45.000Z"
  }
]
```

### Notes:

- Document analysis (summary + key points) runs automatically on upload.

- AI responses are grounded strictly in document content.

- Chunking, embeddings, and summaries are cached on disk.

## Running the Project
Configure env variables as seen in .env.example file

### Running in Demo Mode
For A quick preview of the project set the ``DEMO_MODE`` env variable to ``true``.
This uses previously generated insights to populate analysis & comparisons

```bash
npm install
npm run dev
```

### Testing

Tests are written using Jest.

Covered services:

- DocumentService
- AnalysisService
- QAService

```
npm run test
```


### Design Principles

- Deterministic chunking
- Explicit caching
- **MOCK IN-MEMORY STORES AS DATABASE**
- RAG-first architecture
- Testable service boundaries


### Future Extensions (Out of Scope)

- User roles & permissions
- Streaming answers
- Vector DB integration (Pinecone, FAISS)
