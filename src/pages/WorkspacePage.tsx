import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import WorkspaceChat from '../components/WorkspaceChat';
import InteractiveOutputPanel from '../components/InteractiveOutputPanel';
import LiveAgentBadge from '../components/LiveAgentBadge';
import { Sparkles, Swords } from 'lucide-react';
import type { ChatMessage, OutputPanelContent, OutputReference } from '../types';

export default function WorkspacePage() {
  const navigate = useNavigate();
  const [businessId, setBusinessId] = useState('');
  const [initialHistory, setInitialHistory] = useState<ChatMessage[]>([]);
  const [outputContent, setOutputContent] = useState<OutputPanelContent>({ type: 'empty', data: null });

  useEffect(() => {
    const bid = sessionStorage.getItem('adpilot_business_id') ?? '';
    const history = sessionStorage.getItem('adpilot_chat_history');
    setBusinessId(bid);
    if (history) {
      try { setInitialHistory(JSON.parse(history)); } catch {}
    }
  }, []);

  const handleOutputUpdate = (content: OutputPanelContent) => {
    if (content.type === 'direction-cards') {
      const newData = content.data as { cards: any[]; businessName: string };
      setOutputContent(prev => {
        if (prev.type === 'direction-cards') {
          const oldData = prev.data as { cards: any[]; businessName: string };
          const existingIds = new Set(oldData.cards.map((c: any) => c.id));
          const uniqueNew = newData.cards.filter((c: any) => !existingIds.has(c.id));
          return { type: 'direction-cards', data: { cards: [...oldData.cards, ...uniqueNew], businessName: newData.businessName || oldData.businessName } };
        }
        return content;
      });
    } else {
      setOutputContent(content);
    }
  };

  const handleComment = (ref: OutputReference) => {
    (window as any).__workspaceChatRef?.(ref);
  };

  if (!businessId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50">
        <div className="text-center">
          <p className="text-surface-600 mb-4">No business context found. Start with onboarding.</p>
          <button onClick={() => navigate('/onboarding')}
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm hover:bg-brand-700 transition-all">
            Go to Onboarding
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-surface-50">
      <div className="flex items-center justify-between px-6 py-3 border-b border-surface-200 bg-white">
        <div className="flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-brand-600" />
          <span className="text-lg font-semibold text-surface-900">AdPilot AI</span>
          <span className="text-xs text-surface-500 bg-surface-100 px-2 py-0.5 rounded-full">Workspace</span>
        </div>
        <div className="flex items-center gap-3">
          <LiveAgentBadge businessId={businessId} onExpand={handleOutputUpdate} />
          <button onClick={() => navigate('/warroom')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-900 text-white text-sm font-medium hover:bg-surface-800 transition-all">
            <Swords className="w-4 h-4" /> War Room
          </button>
        </div>
      </div>
      <div className="flex-1 flex overflow-hidden">
        <div className="w-1/2 border-r border-surface-200">
          <WorkspaceChat businessId={businessId} initialHistory={initialHistory} onOutputUpdate={handleOutputUpdate} />
        </div>
        <div className="w-1/2">
          <InteractiveOutputPanel content={outputContent} onComment={handleComment} />
        </div>
      </div>
    </div>
  );
}
