import { motion } from 'framer-motion';
import { Radar, AlertTriangle, TrendingUp, Newspaper, Users } from 'lucide-react';
import clsx from 'clsx';
import type { ResearchFeed } from '../../types';
import type { ReactNode } from 'react';

interface Props {
  data: { findings: ResearchFeed[]; summary: string };
  CommentButton: React.FC<{ elementId: string }>;
  renderCommentInput: (id: string, type: string, text?: string) => ReactNode;
}

const TYPE_ICONS: Record<string, React.FC<{ className?: string }>> = {
  competitor: Users,
  market: TrendingUp,
  trend: Radar,
  news: Newspaper,
};

const TYPE_COLORS: Record<string, string> = {
  competitor: 'text-red-600 bg-red-50',
  market: 'text-blue-600 bg-blue-50',
  trend: 'text-purple-600 bg-purple-50',
  news: 'text-amber-600 bg-amber-50',
};

export default function ResearchFeedView({ data, CommentButton, renderCommentInput }: Props) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center gap-2">
        <Radar className="w-5 h-5 text-brand-600" />
        <h3 className="text-sm font-semibold text-surface-700">Research Feed</h3>
      </div>
      {data.summary && (
        <p className="text-sm text-surface-600 bg-brand-50/50 rounded-xl px-4 py-3 border border-brand-100">{data.summary}</p>
      )}

      <div className="space-y-3">
        {data.findings.map((finding, i) => {
          const Icon = TYPE_ICONS[finding.type] ?? Newspaper;
          const colorClass = TYPE_COLORS[finding.type] ?? 'text-surface-600 bg-surface-50';
          const id = `finding-${finding.id}`;
          return (
            <motion.div key={finding.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className={clsx('group relative bg-white rounded-xl border p-4 cursor-pointer hover:shadow-md transition-all',
                finding.is_urgent ? 'border-red-200 ring-1 ring-red-100' : 'border-surface-200'
              )}>
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className={clsx('p-1 rounded-md', colorClass)}><Icon className="w-3.5 h-3.5" /></span>
                  <span className="text-sm font-medium text-surface-800">{finding.title}</span>
                </div>
                <div className="flex items-center gap-1">
                  {finding.is_urgent && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
                  <CommentButton elementId={id} />
                </div>
              </div>
              <p className="text-xs text-surface-600 leading-relaxed">{finding.summary}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px] text-surface-400">{finding.type}</span>
                <span className="text-[10px] text-surface-400">• relevance {finding.relevance_score}%</span>
              </div>
              {renderCommentInput(id, 'research-finding', finding.title)}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
