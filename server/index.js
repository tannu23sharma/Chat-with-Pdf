const fs = require('fs')
const express = require('express')
const multer = require('multer')
const pdfParse = require('pdf-parse')
const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();
const lancedb = require('@lancedb/lancedb');

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});
const MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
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


app.get('/', (req,res)=>{
    res.send("Hello");
})

app.post('/upload',upload.single("pdf"), async (req,res)=>{
    console.log(req.body);
    /*chunking with 500 letters
    for(let i=0;i<text.length;i+=500)
        chunks.push(text.slice(i, i+500))
    */
    try{
        if (!req.file) {
            return res.status(400).send('No PDF uploaded. Use form field name "pdf".');
        }
        const dataBuffer = fs.readFileSync(req.file.path);
        const pdfData = await pdfParse(dataBuffer);
        const text = pdfData.text;
        fs.unlinkSync(req.file.path);

        if (!text) {
            return res.status(400).send('Could not extract text from PDF.');
        }

        //const chunks = text.split('\n\n').filter((chunk)=> chunk.trim() != '');


        const chunkSize = 500;
        const overlap = 100;
        const step = chunkSize - overlap; //400
        const chunks = [];
        for (let i = 0; i < text.length; i += step) {
            chunks.push(text.slice(i, i + chunkSize).trim());
            if(chunk) chunks.push(chunk);

            if(i + chunkSize >= text.length) break;
        }

        const records = [];
        for(let i = 0; i < chunks.length;i++){
            const vector = await createEmbedding(chunks[i]);

            records.push({
                chunkIndex: i + 1,
                text: chunks[i],
                vector
            });
        }

        // Store in local LanceDB
        const db = await lancedb.connect('./data/lancedb');
        const table = await db.createTable('pdf_chunks', records, { mode: 'overwrite' });

        //const question = req.body.question;
        
        //const questionEmbedding = await createEmbedding(question);
        
        //const matchedChunk = chunks.find((chunk)=> chunk.toLowerCase().includes('html'));
        // if (!matchedChunk) {
        // return res.json({
        //     question,
        //     matchedChunk: null,
        //     answer: "I couldn't find anything about HTML in the uploaded PDF.",
        // });
        // }

        // console.log(matchedChunk);

        // let bestChunk = null;
        // let bestScore = -Infinity;

        // for(const item of chunkEmbeddings){
        //     const score = consineSimilarity(questionEmbedding, item.embedding);
        //     if(score > bestScore){
        //         bestChunk = item.text;
        //         bestScore = score;
        //     }
        // }
        // console.log(bestScore);
        // console.log(bestChunk);

        // const questionVector = await createEmbedding(question);
        // const results = await table.vectorSearch(questionVector).limit(1).toArray();

        // const bestChunk = results[0]?.text;
        // console.log(results[0]?._distance);
        // console.log(bestChunk);

        // const response = await generateWithFallback(
        //      `Answer the question using the context: ${bestChunk} and Question is : ${question}\n`
        // );
        // res.send(response.text);

        res.json({
            message: 'PDF indexed Successfully.',
            totalChunks: records.length,
        });

    }catch(err){
        console.log(err);
        res.status(500).send(err.message || 'Failed to process pdf');
    }
});
app.post('/ask', async(req, res)=>{
    try{
        const { question } = req.body;
        if(!question){
            return res.status(400).json({error: 'Please provide a "question"'});
        }

        const db = await lancedb.connect('./data/lancedb');
        const table = await db.openTable('pdf_chunks');

        const questionVector = await createEmbedding(question);
        const results = await table.vectorSearch(questionVector).limit(1).toArray();

        const bestChunk = results
        .map((r) => `[Chunk ${r.chunkIndex}]: ${r.text}`)
        .join('\n\n');

        const strictPrompt = `You are a strict document Q&A assistant.
        Rules:
        1. Answer the question using ONLY the context provided below.
        2. Do NOT use any outside knowledge, assumptions, or general facts.
        3. If the answer is not explicitly stated in the context, reply with: "I cannot find that information in the uploaded document."
        4. Cite the chunk numbers you used in square brackets at the end of your claims (e.g., [Chunk 1]).

        Context:
        ${bestChunk}

        Question: ${question}`;

        const response = await generateWithFallback(strictPrompt);
        res.json({
            question,
            answer: response.text,
            sources: results.map((r) => ({
                chunk: r.chunkIndex,
                text: r.text,
            })),
        });

    }catch(err){
        console.log(err);
        res.status(500).json({error: err.message || 'Failed to answer question'});
    }
});
app.listen(3000, ()=>{
    console.log('Server is running on port 3000');
})