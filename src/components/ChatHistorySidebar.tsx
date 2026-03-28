import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, Plus, ChevronLeft } from 'lucide-react';
import { getConversations, createConversation, type ChatConversation } from '../services/chatHistory';
import clsx from 'clsx';

interface Props {
  businessId: string;
  screen: 'onboarding' | 'workspace';
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewConversation: (id: string) => void;
}

export default function ChatHistorySidebar({ businessId, screen, activeConversationId, onSelectConversation, onNewConversation }: Props) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!businessId) return;
    getConversations(businessId, screen).then(setConversations);
  }, [businessId, screen, activeConversationId]);

  const handleNew = async () => {
    const id = await createConversation(businessId, screen);
    if (id) {
      onNewConversation(id);
      const updated = await getConversations(businessId, screen);
      setConversations(updated);
    }
  };

  if (collapsed) {
    return (
      <div className="w-10 border-r border-surface-200 bg-white flex flex-col items-center py-3 gap-2">
        <button onClick={() => setCollapsed(false)} className="p-1.5 rounded-lg hover:bg-surface-100 text-surface-400">
          <MessageSquare className="w-4 h-4" />
        </button>
        <button onClick={handleNew} className="p-1.5 rounded-lg hover:bg-surface-100 text-surface-400">
          <Plus className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-56 border-r border-surface-200 bg-white flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b border-surface-100">
        <span className="text-[10px] font-semibold text-surface-500 uppercase tracking-wider">Chats</span>
        <div className="flex gap-1">
          <button onClick={handleNew} className="p-1 rounded hover:bg-surface-100 text-surface-400" title="New chat">
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setCollapsed(true)} className="p-1 rounded hover:bg-surface-100 text-surface-400">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {conversations.map(conv => (
          <motion.button
            key={conv.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => onSelectConversation(conv.id)}
            className={clsx(
              'w-full text-left px-3 py-2 text-xs border-b border-surface-50 transition-colors',
              conv.id === activeConversationId ? 'bg-brand-50 text-brand-700' : 'hover:bg-surface-50 text-surface-600'
            )}
          >
            <p className="font-medium truncate">{conv.title}</p>
            <p className="text-[10px] text-surface-400 mt-0.5">{new Date(conv.updated_at ?? conv.created_at).toLocaleDateString()}</p>
          </motion.button>
        ))}
        {conversations.length === 0 && (
          <p className="text-[10px] text-surface-400 px-3 py-4 text-center">No chats yet</p>
        )}
      </div>
    </div>
  );
}
