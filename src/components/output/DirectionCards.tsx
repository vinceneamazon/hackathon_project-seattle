import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, MessageSquarePlus, Send, Check, X } from 'lucide-react';
import clsx from 'clsx';
import type { ReactNode } from 'react';

function fmt(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="bg-surface-100 px-1 rounded text-[10px]">$1</code>')
    .replace(/#(\w+)/g, '<span class="text-brand-600">#$1</span>');
}

interface IdeaCard {
  id: string;
  category: string;
  content: string;
  recommended?: boolean;
  source?: 'chat' | 'live-agent';
}

interface Props {
  data: { cards: IdeaCard[]; businessName: string };
  CommentButton: React.FC<{ elementId: string }>;
  renderCommentInput: (id: string, type: string, text?: string) => ReactNode;
  onSendSelections?: (selections: { card: IdeaCard; comment: string }[]) => void;
}

const COLORS: Record<string, { color: string; bg: string }> = {
  'Product Name': { color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
  'Price Strategy': { color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  'Hook': { color: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' },
  'CTA': { color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' },
  'Target Audience': { color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  'Channel': { color: 'text-cyan-700', bg: 'bg-cyan-50 border-cyan-200' },
  'Tone': { color: 'text-pink-700', bg: 'bg-pink-50 border-pink-200' },
  'Visual': { color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
  'Strategy': { color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200' },
  'Post': { color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
  'Tip': { color: 'text-lime-700', bg: 'bg-lime-50 border-lime-200' },
  'Audience': { color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
  'Competitor': { color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
  'Trend': { color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
  'News': { color: 'text-slate-700', bg: 'bg-slate-50 border-slate-200' },
  'Market': { color: 'text-teal-700', bg: 'bg-teal-50 border-teal-200' },
  '🔴 Urgent': { color: 'text-red-700', bg: 'bg-red-50 border-red-300' },
};
const DEF = { color: 'text-surface-700', bg: 'bg-surface-50 border-surface-200' };

export default function DirectionCards({ data, onSendSelections }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);

  const toggle = (id: string) => setSelected(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const setComment = (id: string, t: string) => setComments(p => ({ ...p, [id]: t }));

  const sendAll = () => {
    const sels = data.cards.filter(c => selected.has(c.id)).map(card => ({ card, comment: comments[card.id] ?? '' }));
    if (sels.length > 0 && onSendSelections) { onSendSelections(sels); setSelected(new Set()); setComments({}); }
  };

  const chatCards = data.cards.filter(c => c.source !== 'live-agent');
  const agentCards = data.cards.filter(c => c.source === 'live-agent');

  const group = (cards: IdeaCard[]) => cards.reduce((a, c) => { (a[c.category] ??= []).push(c); return a; }, {} as Record<string, IdeaCard[]>);

  const renderCard = (card: IdeaCard, style: { color: string; bg: string }) => {
    const isSel = selected.has(card.id);
    return (
      <motion.div key={card.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className={clsx('relative rounded-lg border px-3 py-2 cursor-pointer transition-all text-xs max-w-[220px]',
          isSel ? 'border-brand-400 bg-brand-50 ring-1 ring-brand-200 shadow-sm' : `${style.bg} hover:shadow-sm`,
          card.recommended && !isSel && 'ring-1 ring-brand-200')}>
        <div className="flex items-start gap-2" onClick={() => toggle(card.id)}>
          <div className={clsx('w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center mt-0.5',
            isSel ? 'bg-brand-600 border-brand-600' : 'border-surface-300 bg-white')}>
            {isSel && <Check className="w-3 h-3 text-white" />}
          </div>
          <div className="flex-1 min-w-0">
            {card.content.startsWith('http') && /\.(png|jpg|jpeg|webp)/.test(card.content) ? (
              <img src={card.content} alt="Visual" className="rounded-lg w-full h-24 object-cover" />
            ) : (
              <p className="text-surface-800 leading-snug" dangerouslySetInnerHTML={{ __html: fmt(card.content) }} />
            )}
            {card.recommended && <Star className="w-3 h-3 text-brand-500 inline mt-1" />}
          </div>
        </div>

        {isSel && (
          <div className="mt-1.5 pt-1.5 border-t border-brand-200/50">
            {editing === card.id ? (
              <div className="flex gap-1">
                <input autoFocus value={comments[card.id] ?? ''} onChange={e => setComment(card.id, e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') setEditing(null); }}
                  placeholder="Add note..." className="flex-1 text-[10px] px-2 py-1 rounded border border-brand-200 bg-white focus:outline-none focus:ring-1 focus:ring-brand-400" />
                <button onClick={() => setEditing(null)} className="text-brand-600"><Check className="w-3 h-3" /></button>
              </div>
            ) : (
              <button onClick={e => { e.stopPropagation(); setEditing(card.id); }}
                className="flex items-center gap-1 text-[10px] text-brand-500 hover:text-brand-700">
                <MessageSquarePlus className="w-3 h-3" />{comments[card.id] || 'Add note'}
              </button>
            )}
          </div>
        )}
      </motion.div>
    );
  };

  const renderSection = (grouped: Record<string, IdeaCard[]>, cats: string[]) => (
    <>
      {cats.map((cat, i) => {
        const s = COLORS[cat] ?? DEF;
        return (
          <div key={cat}>
            {i > 0 && <div className="flex justify-center py-1"><div className="w-px h-4 bg-surface-300" /></div>}
            <div className={clsx('text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-md inline-block mb-2', s.color, s.bg.split(' ')[0])}>{cat}</div>
            <div className="flex flex-wrap gap-2">{grouped[cat].map(c => renderCard(c, s))}</div>
          </div>
        );
      })}
    </>
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-wider">Ideas for {data.businessName}</h3>
        {selected.size > 0 && <span className="text-[10px] font-medium text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">{selected.size} selected</span>}
      </div>

      {chatCards.length > 0 && renderSection(group(chatCards), Object.keys(group(chatCards)))}

      {agentCards.length > 0 && (
        <div className="border-t-2 border-green-200 pt-4 mt-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse-slow" />
            <span className="text-xs font-semibold text-green-700 uppercase tracking-wider">Live Agent Research</span>
          </div>
          {renderSection(group(agentCards), Object.keys(group(agentCards)))}
        </div>
      )}

      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
            className="sticky bottom-0 bg-white/90 backdrop-blur-sm border border-brand-200 rounded-xl p-3 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-surface-800">{selected.size} ideas selected</p>
                <p className="text-[10px] text-surface-500">{Object.values(comments).filter(Boolean).length} with notes</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setSelected(new Set()); setComments({}); }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-surface-600 hover:bg-surface-100"><X className="w-3 h-3" /> Clear</button>
                <button onClick={sendAll}
                  className="flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-medium bg-brand-600 text-white hover:bg-brand-700"><Send className="w-3 h-3" /> Send to Chat</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
