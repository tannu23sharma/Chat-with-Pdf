import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: 'Upload a PDF on the left (or pick an indexed document) and ask any question about its contents.',
      sources: [],
    },
  ]);

  const fetchDocuments = async (selectAfter) => {
    try {
      const res = await fetch('/documents');
      if (!res.ok) return;
      const data = await res.json();
      const docs = data.documents || [];
      setDocuments(docs);
      if (selectAfter && docs.includes(selectAfter)) {
        setSelectedDoc(selectAfter);
      }
    } catch (err) {
      console.error('Failed to load documents:', err);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleDeleteDoc = async (fileName) => {
    if (!window.confirm(`Delete "${fileName}" from your indexed documents?`)) return;
    try {
      const res = await fetch(`/documents/${encodeURIComponent(fileName)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete');
      }
      if (selectedDoc === fileName) setSelectedDoc('');
      await fetchDocuments();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSendMessage = async (question) => {
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setLoading(true);

    try {
      const payload = selectedDoc ? { question, fileName: selectedDoc } : { question };
      const res = await fetch('/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get answer');

      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: data.answer, sources: data.sources || [] },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: `Error: ${err.message}`, sources: [] },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex flex-col md:flex-row bg-slate-950 text-slate-100 overflow-hidden">
      <Sidebar
        documents={documents}
        selectedDoc={selectedDoc}
        onSelectDoc={setSelectedDoc}
        onUploadSuccess={(fileName) => fetchDocuments(fileName)}
        onDeleteDoc={handleDeleteDoc}
      />
      <ChatWindow
        messages={messages}
        selectedDoc={selectedDoc}
        onSendMessage={handleSendMessage}
        loading={loading}
      />
    </div>
  );
}
