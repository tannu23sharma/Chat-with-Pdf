import { useState, useRef, useEffect } from 'react';
import { Send, Loader2, Sparkles } from 'lucide-react';
import MessageBubble from './MessageBubble';

export default function ChatWindow({ messages, selectedDoc, onSendMessage, loading }) {
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSendMessage(trimmed);
    setInput('');
  };

  return (
    <main className="flex-1 flex flex-col bg-slate-950 min-h-0">
      {/* Top Context Bar */}
      <header className="px-6 py-3.5 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            Searching in:{' '}
            <strong className="text-slate-200 font-medium">
              {selectedDoc || 'All uploaded PDFs'}
            </strong>
          </span>
        </div>
      </header>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-5">
        {messages.map((msg, i) => (
          <MessageBubble key={i} message={msg} />
        ))}

        {loading && (
          <div className="flex items-center gap-2.5 text-xs text-slate-400 pl-11">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
            <span>Searching vectors and generating answer...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Footer */}
      <form onSubmit={handleSubmit} className="p-4 md:px-8 border-t border-slate-800 bg-slate-900/40">
        <div className="max-w-3xl mx-auto flex gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask a question about ${selectedDoc || 'your PDFs'}...`}
            className="flex-1 bg-slate-900 border border-slate-700 focus:border-indigo-500 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none transition"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white px-5 py-3 rounded-xl font-medium text-sm flex items-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Send</span>
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </main>
  );
}
