const fs = require('fs')
const express = require('express')
const multer = require('multer')
const pdfParse = require('pdf-parse')
const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();
const lancedb = require('@lancedb/lancedb');
const cors = require('cors');

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});
const MODELS = [
    'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

async function generateWithFallback(contents) {
  let lastErr;
  for (const model of MODELS) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
      });
    } catch (err) {
      if (err.status === 429 || err.status === 503) {
        lastErr = err;
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use(cors());
const upload = multer({dest: "uploads/"});

async function createEmbedding(text){
    const response = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: text,
    });

    return response.embeddings[0].values;
};

// function consineSimilarity(vecA, vecB){
//     let dotProduct = 0;
//     for(let i = 0; i < vecA.length; i++){
//         dotProduct += vecA[i] * vecB[i];
//     }
//     return dotProduct;
// }


app.post('/upload',upload.single("pdf"), async (req,res)=>{
    console.log(req.body);
    try{
        if (!req.file) {
            return res.status(400).json({error:'No PDF uploaded. Use form field name "pdf".'});
        }
        const dataBuffer = fs.readFileSync(req.file.path);
        const pdfData = await pdfParse(dataBuffer);
        const text = pdfData.text;
        fs.unlinkSync(req.file.path);

        if (!text) {
            return res.status(400).json({error: 'Could not extract text from PDF.'});
        }

        const chunkSize = 1200;
        const overlap = 200;
        const step = chunkSize - overlap; //1000
        const chunks = [];
        for (let i = 0; i < text.length; i += step) {
            const chunk = (text.slice(i, i + chunkSize).trim());
            if(chunk) chunks.push(chunk);

            if(i + chunkSize >= text.length) break;
        }

        const fileName = req.file.originalname;

        const records = [];
        for(let i = 0; i < chunks.length;i++){
            const vector = await createEmbedding(chunks[i]);

            records.push({
                fileName,
                chunkIndex: i + 1,
                text: chunks[i],
                vector
            });
        }

        // Store in local LanceDB
        let dbPromise = lancedb.connect('./data/lancedb');
        const db = await dbPromise;
        const existingTables = await db.tableNames();

        if (existingTables.includes('pdf_chunks')) {
            const table = await db.openTable('pdf_chunks');
            const schema = await table.schema();
            const hasFileName = schema.fields.some((f) => f.name === 'fileName');

            if (hasFileName) {
                await table.delete(`\`fileName\` = '${fileName.replace(/'/g, "''")}'`);
                await table.add(records);
            } else {
                await db.createTable('pdf_chunks', records, { mode: 'overwrite' });
            }
        } else {
            await db.createTable('pdf_chunks', records);
        }

        res.json({
            message: 'PDF indexed Successfully.',
            fileName,
            totalChunks: records.length,
        });

    }catch(err){
        console.log(err);
        res.status(500).json({error: err.message || 'Failed to process pdf'});
    }
});
app.post('/ask', async(req, res)=>{
    try{
        const { question, fileName } = req.body || {};
        if(!question){
            return res.status(400).json({error: 'Please provide a "question"'});
        }

        const db = await lancedb.connect('./data/lancedb');
        const table = await db.openTable('pdf_chunks');

        const questionVector = await createEmbedding(question);
        let query = table.vectorSearch(questionVector).limit(3);
        if (fileName) {
            query = query.where(`"fileName" = '${fileName.replace(/'/g, "''")}'`);
        }
        const results = await query.toArray();

        const bestChunk = results
        .map((r) => `[Chunk ${r.chunkIndex}]: ${r.text}`)
        .join('\n\n');

        const strictPrompt = `You are a strict document Q&A assistant.
        Rules:
        1. Answer the question using the context provided below.
        Cite the chunk numbers you used in square brackets at the end of your claims (e.g., [Chunk 1]) ONLY if it's present in the document.
        For simple greetings (e.g., "hi", "hello"), reply politely without citing any chunks.
        2. If the answer is not in the context, reply with: "I cannot find that information in the uploaded document." (and do NOT cite any chunks).
        3. If the answer is not explicitly stated in the context, don't state citations.

        Context:
        ${bestChunk}

        Question: ${question}`;

        const response = await generateWithFallback(strictPrompt);
        const answerText = response.text || '';

        // Only include sources if the model actually cited a chunk in its reply
        const hasCitation = /\[.*?Chunk\s*\d+\]/i.test(answerText);

        const citedSources = hasCitation
        ? results
          .filter((r) =>
            new RegExp(`Chunk\\s*${r.chunkIndex}\\b`, 'i').test(answerText)
          )
          .map((r) => ({
            fileName: r.fileName,
            chunk: r.chunkIndex,
            text: r.text,
          }))
        : [];
          res.json({
            question,
            answer: answerText,
            sources: citedSources,
        });

    }catch(err){
        console.log(err);
        res.status(500).json({error: err.message || 'Failed to answer question'});
    }
});
app.get('/documents', async (req, res) => {
  try {
    const db = await lancedb.connect('./data/lancedb');
    const existingTables = await db.tableNames();
    if (!existingTables.includes('pdf_chunks')) {
      return res.json({ documents: [] });
    }

    const table = await db.openTable('pdf_chunks');
    const rows = await table.query().select(['fileName']).toArray();
    const documents = [...new Set(rows.map((r) => r.fileName).filter(Boolean))];

    res.json({ documents });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to list documents' });
  }
});

app.delete('/documents/:fileName', async (req, res) => {
  try {
    const fileName = decodeURIComponent(req.params.fileName);
    if (!fileName) {
      return res.status(400).json({ error: 'File name is required.' });
    }

    const db = await lancedb.connect('./data/lancedb');
    const existingTables = await db.tableNames();
    if (!existingTables.includes('pdf_chunks')) {
      return res.status(404).json({ error: 'No documents indexed yet.' });
    }

    const table = await db.openTable('pdf_chunks');
    const safeFileName = fileName.replace(/'/g, "''");
    await table.delete(`"fileName" = '${safeFileName}'`);

    res.json({ message: `Deleted "${fileName}" from index.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to delete document' });
  }
});

app.listen(3000, ()=>{
    console.log('Server is running on port 3000');
})