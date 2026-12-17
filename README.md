Chat with PDF

A full-stack Retrieval-Augmented Generation (RAG) web application that lets you upload PDF documents, index them into a local vector database, and ask grounded questions with source citations.

Tech Stack

• Frontend: React, Vite, Tailwind CSS, Lucide Icons, React Markdown
• Backend: Node.js, Express, Multer, pdf-parse
• AI & Embeddings: Google Gemini API (@google/genai)
• Vector Database: LanceDB (@lancedb/lancedb)

Project Structure

    text
    chat-with-pdf/
    ├── client/          # React + Vite + Tailwind frontend
    └── server/          # Express API, PDF chunking, LanceDB vector store
    Use code with caution.

Setup & Run


1. Backend (server/)

bash
cd server
npm install
Use code with caution.
Create a .env file inside server/:
env
GEMINI_API_KEY=your_gemini_api_key_here
Use code with caution.
Start the Express server:
bash
node index.js
Use code with caution.

2. Frontend (client/)

Open a new terminal:
bash
cd client
npm install
npm run dev
Use code with caution.
Open http://localhost:5173 in your browser.