import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';
import type { Performance, AIDiagnosis, Recommendation } from '../../types';
import type { ReactNode } from 'react';
import clsx from 'clsx';

interface Props {
  data: { metrics: Performance; diagnosis: AIDiagnosis | null; recommendations: Recommendation[] };
  CommentButton: React.FC<{ elementId: string }>;
  renderCommentInput: (id: string, type: string, text?: string) => ReactNode;
}

const METRIC_ITEMS = [
  { key: 'impressions', label: 'Impressions', format: (v: number) => v.toLocaleString() },
  { key: 'clicks', label: 'Clicks', format: (v: number) => v.toLocaleString() },
  { key: 'ctr', label: 'CTR', format: (v: number) => `${(v * 100).toFixed(1)}%` },
  { key: 'conversions', label: 'Conversions', format: (v: number) => v.toLocaleString() },
  { key: 'cpc', label: 'CPC', format: (v: number) => `$${v.toFixed(2)}` },
  { key: 'cpa', label: 'CPA', format: (v: number) => `$${v.toFixed(2)}` },
];

export default function PerformanceDashboard({ data, CommentButton, renderCommentInput }: Props) {
  const { metrics, diagnosis, recommendations } = data;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-brand-600" />
        <h3 className="text-sm font-semibold text-surface-700">Performance</h3>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {METRIC_ITEMS.map(({ key, label, format }) => {
          const val = (metrics as Record<string, number>)[key] ?? 0;
          const id = `metric-${key}`;
          return (
            <div key={key} className="group relative bg-white rounded-xl border border-surface-200 p-3 text-center cursor-pointer hover:border-brand-300 transition-colors">
              <div className="flex justify-end"><CommentButton elementId={id} /></div>
              <div className="text-lg font-bold text-surface-900">{format(val)}</div>
              <div className="text-[10px] text-surface-500 uppercase tracking-wider">{label}</div>
              {renderCommentInput(id, label, format(val))}
            </div>
          );
        })}
      </div>

      {diagnosis && (
        <div className="bg-white rounded-xl border border-surface-200 p-4 space-y-3">
          <h4 className="text-xs font-semibold text-surface-600 uppercase tracking-wider">AI Diagnosis</h4>
          <p className="text-sm text-surface-800 leading-relaxed">{diagnosis.explanation}</p>
          <div className="flex flex-wrap gap-2">
            {diagnosis.whatsWorking.map((item, i) => (
              <span key={i} className="text-[10px] bg-green-50 text-green-700 px-2 py-0.5 rounded-full">✓ {item}</span>
            ))}
          </div>
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-1.5">⚠ {diagnosis.funnelWeakness}</p>
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-surface-600 uppercase tracking-wider">Next Best Actions</h4>
          {recommendations.map((rec, i) => (
            <div key={i} className={clsx('group relative bg-white rounded-xl border p-3', rec.type === 'collaborate' ? 'border-purple-200' : 'border-surface-200')}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-brand-600">Priority {rec.priority}</span>
                <CommentButton elementId={`rec-${i}`} />
              </div>
              <p className="text-sm font-medium text-surface-800">{rec.action}</p>
              <p className="text-xs text-surface-500 mt-1">{rec.rationale}</p>
              {rec.partnerSuggestion && (
                <p className="text-xs text-purple-700 bg-purple-50 rounded-lg px-2 py-1 mt-2">
                  💡 Consider a {rec.partnerSuggestion.type}: {rec.partnerSuggestion.reason}
                </p>
              )}
              {renderCommentInput(`rec-${i}`, 'recommendation', rec.action)}
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
