import { useState, useRef } from 'react';
import { Upload, FileText, Trash2, CheckCircle2, AlertCircle, Loader2, Layers } from 'lucide-react';

export default function Sidebar({
  documents,
  selectedDoc,
  onSelectDoc,
  onUploadSuccess,
  onDeleteDoc,
}) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setStatus({ type: 'error', text: 'Please select a valid PDF file.' });
      return;
    }

    const formData = new FormData();
    formData.append('pdf', file);

    setUploading(true);
    setStatus({ type: 'info', text: `Indexing "${file.name}"...` });

    try {
      const res = await fetch('/upload', { method: 'POST', body: formData });
      const raw = await res.text();
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(raw || 'Upload failed');
      }
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setStatus({ type: 'success', text: data.message });
      onUploadSuccess(data.fileName || file.name);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <aside className="w-full md:w-80 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800 p-5 flex flex-col gap-6 shrink-0">
      {/* Brand Header */}
      <div className="flex items-center gap-2.5">
        <div className="p-2 bg-indigo-600/20 border border-indigo-500/30 rounded-xl text-indigo-400">
          <FileText className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-semibold text-slate-100 tracking-tight">DocuChat RAG</h1>
          <p className="text-xs text-slate-400">Gemini + LanceDB</p>
        </div>
      </div>

      {/* Drag & Drop Upload Box */}
      <div>
        <div
          onClick={() => !uploading && fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files[0]);
          }}
          className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
            dragging
              ? 'border-indigo-400 bg-indigo-500/10'
              : 'border-slate-700 hover:border-slate-500 bg-slate-950/50'
          } ${uploading ? 'opacity-60 pointer-events-none' : ''}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files[0])}
          />
          {uploading ? (
            <Loader2 className="w-7 h-7 text-indigo-400 animate-spin mx-auto mb-2" />
          ) : (
            <Upload className="w-7 h-7 text-slate-400 mx-auto mb-2" />
          )}
          <p className="text-sm font-medium text-slate-200">
            {uploading ? 'Embedding chunks...' : 'Drop PDF here or browse'}
          </p>
          <p className="text-xs text-slate-500 mt-1">PDF files indexed locally</p>
        </div>

        {status && (
          <div
            className={`mt-3 flex items-start gap-2 text-xs p-2.5 rounded-lg border ${
              status.type === 'error'
                ? 'bg-red-950/40 border-red-800/50 text-red-300'
                : status.type === 'success'
                ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-300'
                : 'bg-slate-800/60 border-slate-700 text-slate-300'
            }`}
          >
            {status.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{status.text}</span>
          </div>
        )}
      </div>

      {/* Indexed Documents List */}
      <div className="flex-1 flex flex-col min-h-0">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
          Indexed Documents ({documents.length})
        </span>

        <div className="flex flex-col gap-1.5 overflow-y-auto pr-1">
          <button
            onClick={() => onSelectDoc('')}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-left transition ${
              selectedDoc === ''
                ? 'bg-indigo-600 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="truncate">All uploaded PDFs</span>
          </button>

          {documents.map((doc) => (
            <div
              key={doc}
              className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition ${
                selectedDoc === doc
                  ? 'bg-indigo-600 text-white font-medium'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <button
                onClick={() => onSelectDoc(doc)}
                className="flex items-center gap-2.5 truncate flex-1 text-left"
                title={doc}
              >
                <FileText className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">{doc}</span>
              </button>
              <button
                onClick={() => onDeleteDoc(doc)}
                title={`Delete ${doc}`}
                className={`p-1 rounded hover:bg-red-500/20 hover:text-red-300 transition ${
                  selectedDoc === doc ? 'text-indigo-200' : 'text-slate-500 opacity-0 group-hover:opacity-100'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
