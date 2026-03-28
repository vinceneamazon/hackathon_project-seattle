import { motion } from 'framer-motion';
import { Package, Image as ImageIcon } from 'lucide-react';
import type { Campaign } from '../../types';
import type { ReactNode } from 'react';

interface Props {
  data: { campaign: Campaign; imageUrl: string | null };
  CommentButton: React.FC<{ elementId: string }>;
  renderCommentInput: (id: string, type: string, text?: string) => ReactNode;
}

const FIELDS = [
  { key: 'hook', label: 'Hook' },
  { key: 'caption', label: 'Caption' },
  { key: 'cta', label: 'CTA' },
  { key: 'script', label: 'Script' },
  { key: 'visual_direction', label: 'Visual Direction' },
  { key: 'recommended_channel', label: 'Channel' },
  { key: 'suggested_audience', label: 'Audience' },
  { key: 'test_plan', label: 'Test Plan' },
];

export default function CampaignPackageView({ data, CommentButton, renderCommentInput }: Props) {
  const { campaign, imageUrl } = data;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center gap-2">
        <Package className="w-5 h-5 text-brand-600" />
        <h3 className="text-sm font-semibold text-surface-700">Campaign Package</h3>
      </div>

      {imageUrl && (
        <div className="group relative rounded-xl overflow-hidden border border-surface-200">
          <img src={imageUrl} alt="Campaign visual preview" className="w-full h-48 object-cover" />
          <div className="absolute top-2 right-2"><CommentButton elementId="campaign-image" /></div>
          {renderCommentInput('campaign-image', 'ai-image', 'Generated visual')}
        </div>
      )}
      {!imageUrl && (
        <div className="rounded-xl border border-dashed border-surface-300 bg-surface-50 h-32 flex items-center justify-center">
          <div className="text-center text-surface-400">
            <ImageIcon className="w-8 h-8 mx-auto mb-1" />
            <p className="text-xs">Visual preview generating...</p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {FIELDS.map(({ key, label }) => {
          const value = (campaign as Record<string, unknown>)[key] as string | null;
          if (!value) return null;
          const id = `campaign-${key}`;
          return (
            <div key={key} className="group relative bg-white rounded-xl border border-surface-200 p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-semibold text-surface-500 uppercase tracking-wider">{label}</span>
                <CommentButton elementId={id} />
              </div>
              <p className="text-sm text-surface-800 leading-relaxed">{value}</p>
              {renderCommentInput(id, label, value)}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
