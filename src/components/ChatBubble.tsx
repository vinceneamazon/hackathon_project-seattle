import { motion } from 'framer-motion';
import { Sparkles, User } from 'lucide-react';
import clsx from 'clsx';

interface ChatBubbleProps {
  role: 'user' | 'assistant';
  content: string;
}

export default function ChatBubble({ role, content }: ChatBubbleProps) {
  const isAgent = role === 'assistant';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={clsx('flex gap-3 max-w-3xl', isAgent ? 'mr-auto' : 'ml-auto flex-row-reverse')}
    >
      <div className={clsx(
        'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
        isAgent ? 'bg-brand-100 text-brand-600' : 'bg-surface-200 text-surface-600'
      )}>
        {isAgent ? <Sparkles className="w-4 h-4" /> : <User className="w-4 h-4" />}
      </div>
      <div className={clsx(
        'rounded-2xl px-4 py-3 text-sm leading-relaxed',
        isAgent
          ? 'bg-white border border-surface-200 text-surface-800 shadow-sm'
          : 'bg-brand-600 text-white'
      )}
        dangerouslySetInnerHTML={{ __html: formatMarkdown(content) }}
      />
    </motion.div>
  );
}

function formatMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="rounded-xl mt-2 max-w-full" />')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br />');
}
