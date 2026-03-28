import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Radar, Loader2, Square } from 'lucide-react';
import { startAutoResearch, stopAutoResearch, isResearchActive, getUnprocessedFindings } from '../services/liveAgentService';
import type { OutputPanelContent, ResearchFeed } from '../types';

interface Props {
  businessId: string;
  onExpand: (content: OutputPanelContent) => void;
}

export default function LiveAgentBadge({ businessId, onExpand }: Props) {
  const [count, setCount] = useState(0);
  const [researching, setResearching] = useState(false);
  const [active, setActive] = useState(false);

  // Check for existing findings on mount
  useEffect(() => {
    if (!businessId) return;
    setActive(isResearchActive(businessId));
    refreshCount();
    const interval = setInterval(refreshCount, 60000);
    return () => clearInterval(interval);
  }, [businessId]);

  const refreshCount = async () => {
    const findings = await getUnprocessedFindings(businessId);
    setCount(findings.length);
  };

  const findingsToCards = (findings: ResearchFeed[]) => {
    return findings.map(f => ({
      id: `research-${f.id}`,
      category: f.is_urgent ? '🔴 Urgent' : f.type === 'competitor' ? 'Competitor' : f.type === 'trend' ? 'Trend' : f.type === 'news' ? 'News' : 'Market',
      content: `**${f.title}** — ${f.summary}`,
      recommended: f.is_urgent,
      source: 'live-agent' as const,
    }));
  };

  const handleClick = async () => {
    if (!active) {
      setResearching(true);
      setActive(true);
      startAutoResearch(businessId, (findings) => {
        setResearching(false);
        setCount(findings.length);
        onExpand({
          type: 'direction-cards',
          data: {
            cards: findingsToCards(findings),
            businessName: 'Live Agent Research',
          },
        });
      });
    } else {
      const findings = await getUnprocessedFindings(businessId);
      setCount(findings.length);
      onExpand({
        type: 'direction-cards',
        data: {
          cards: findingsToCards(findings),
          businessName: 'Live Agent Research',
        },
      });
    }
  };

  const handleStop = () => {
    stopAutoResearch(businessId);
    setActive(false);
    setResearching(false);
  };

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={handleClick}
        className="relative flex items-center gap-2 px-3 py-2 rounded-xl border border-surface-200 bg-white hover:bg-surface-50 text-sm text-surface-700 transition-all"
      >
        {researching ? (
          <Loader2 className="w-4 h-4 text-brand-600 animate-spin" />
        ) : (
          <Radar className={`w-4 h-4 ${active ? 'text-green-500' : 'text-brand-600'}`} />
        )}
        <span className="text-xs font-medium">
          {researching ? 'Researching...' : active ? 'Live Agent' : 'Start Agent'}
        </span>
        {active && !researching && (
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse-slow" />
        )}
        <AnimatePresence>
          {count > 0 && !researching && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center"
            >
              {count}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      {active && (
        <button
          onClick={handleStop}
          title="Stop Live Agent"
          className="p-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-500 hover:text-red-600 transition-all"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
        </button>
      )}
    </div>
  );
}
