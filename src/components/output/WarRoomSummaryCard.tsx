import { motion } from 'framer-motion';
import { Swords, CheckCircle, Lightbulb } from 'lucide-react';
import type { WarRoomSummary } from '../../types';

interface Props {
  data: WarRoomSummary;
}

const AGENT_COLORS: Record<string, string> = {
  strategy: 'border-blue-200 bg-blue-50 text-blue-800',
  creative: 'border-purple-200 bg-purple-50 text-purple-800',
  growth: 'border-green-200 bg-green-50 text-green-800',
};

export default function WarRoomSummaryCard({ data }: Props) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center gap-2">
        <Swords className="w-5 h-5 text-brand-600" />
        <h3 className="text-sm font-semibold text-surface-700">War Room Summary</h3>
      </div>
      <p className="text-xs text-surface-500">Topic: {data.topic}</p>

      <div className="space-y-2">
        {data.keyArguments.map((arg, i) => (
          <div key={i} className={`rounded-xl border p-3 ${AGENT_COLORS[arg.agent] ?? 'border-surface-200 bg-surface-50'}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider">{arg.agent}</span>
            <p className="text-xs mt-1">{arg.position}</p>
          </div>
        ))}
      </div>

      {data.consensus && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 flex items-start gap-2">
          <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-green-800">{data.consensus}</p>
        </div>
      )}

      {data.recommendations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-surface-600 flex items-center gap-1">
            <Lightbulb className="w-3.5 h-3.5" /> Recommendations
          </h4>
          {data.recommendations.map((rec, i) => (
            <div key={i} className="bg-white border border-surface-200 rounded-lg px-3 py-2 text-xs text-surface-700">
              {rec}
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
