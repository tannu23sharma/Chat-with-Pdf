import { useState } from 'react';
import { Bot, User, ChevronDown, ChevronUp, BookOpen } from 'lucide-react';

export default function MessageBubble({ message }) {
  const [showSources, setShowSources] = useState(false);
  const isUser = message.role === 'user';
  const sources = message.sources || [];

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 mt-1">
          <Bot className="w-4 h-4" />
        </div>
      )}

      <div
        className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-indigo-600 text-white rounded-br-sm'
            : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'
        }`}
      >
        <p className="whitespace-pre-wrap">{message.text}</p>

        {sources.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-800">
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {showSources ? 'Hide' : 'View'} {sources.length} cited source
                {sources.length > 1 ? 's' : ''}
              </span>
              {showSources ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showSources && (
              <div className="mt-2.5 flex flex-col gap-2">
                {sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300"
                  >
                    <div className="font-semibold text-indigo-400 mb-1">
                      {src.fileName ? `${src.fileName} · ` : ''}Chunk {src.chunk}
                    </div>
                    <p className="text-slate-400 whitespace-pre-wrap">{src.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {isUser && (
        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 shrink-0 mt-1">
          <User className="w-4 h-4" />
        </div>
      )}
    </div>
  );
}
