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

        if (!text) {
            return res.status(400).send('Could not extract text from PDF.');
        }

        const chunks = text.split('\n\n').filter((chunk)=> chunk.trim() != '');
        // const chunks = [];
        // for (let i = 0; i < text.length; i += 500) {
        //     chunks.push(text.slice(i, i + 500));
        // }

        const records = [];
        for(const chunk of chunks){
            const vector = await createEmbedding(chunk);

            records.push({
                text: chunk,
                vector
            });
        }

        // Store in local LanceDB
        const db = await lancedb.connect('./data/lancedb');
        const table = await db.createTable('pdf_chunks', records, { mode: 'overwrite' });

        const question = req.body.question;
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

        const questionVector = await createEmbedding(question);
        const results = await table.vectorSearch(questionVector).limit(1).toArray();

        const bestChunk = results[0]?.text;
        console.log(results[0]?._distance);
        console.log(bestChunk);

        const response = await generateWithFallback(
             `Answer the question using the context: ${bestChunk} and Question is : ${question}\n`
        );
        res.send(response.text);

    }catch(err){
        console.log(err);
        res.status(500).send(err.message || 'Failed to process pdf');
    }

})
app.listen(3000, ()=>{
    console.log('Server is running on port 3000');
})