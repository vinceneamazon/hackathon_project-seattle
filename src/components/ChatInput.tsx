import { useState, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { Send, Paperclip, Loader2 } from 'lucide-react';
import clsx from 'clsx';

interface ChatInputProps {
  onSend: (input: string | File) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function ChatInput({ onSend, disabled, placeholder = 'Type a message, paste a URL, or drop a file...' }: ChatInputProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => { if (files[0]) onSend(files[0]); },
    noClick: true,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxSize: 5 * 1024 * 1024,
  });

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  return (
    <div {...getRootProps()} className={clsx(
      'relative border-t border-surface-200 bg-white p-4 transition-colors',
      isDragActive && 'bg-brand-50 border-brand-300'
    )}>
      <input {...getInputProps()} />
      {isDragActive && (
        <div className="absolute inset-0 flex items-center justify-center bg-brand-50/80 rounded-xl border-2 border-dashed border-brand-400 z-10">
          <p className="text-brand-600 font-medium text-sm">Drop your file here</p>
        </div>
      )}
      <div className="flex items-end gap-3 max-w-3xl mx-auto">
        <label className="flex-shrink-0 cursor-pointer text-surface-400 hover:text-surface-600 transition-colors p-2">
          <Paperclip className="w-5 h-5" />
          <input type="file" className="hidden" accept="image/*"
            onChange={e => { if (e.target.files?.[0]) onSend(e.target.files[0]); }} />
        </label>
        <textarea
          ref={inputRef}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          className="flex-1 resize-none bg-surface-50 border border-surface-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all max-h-32"
        />
        <button
          onClick={handleSubmit}
          disabled={disabled || !text.trim()}
          className="flex-shrink-0 p-2.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          {disabled ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}
