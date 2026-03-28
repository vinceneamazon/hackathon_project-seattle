import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Check, Circle, ChevronRight } from 'lucide-react';
import clsx from 'clsx';
import type { ContextCompleteness } from '../types';

interface Props {
  completeness: ContextCompleteness;
  onProceed: () => void;
}

const LABELS: Record<string, string> = {
  product_name: 'Product',
  product_description: 'Description',
  current_goal: 'Goal',
  preferred_channel: 'Channel',
  preferred_tone: 'Tone',
  budget_mode: 'Budget',
  target_audience: 'Audience',
  competitor_inspiration: 'Competitors',
};

export default function WhatIKnowIndicator({ completeness, onProceed }: Props) {
  const { score, knownFields, sufficient } = completeness;
  const allKeys = Object.keys(LABELS);

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-white/80 backdrop-blur-sm border border-surface-200 rounded-2xl p-5 shadow-sm"
    >
      <div className="flex items-center gap-2 mb-4">
        <Brain className="w-5 h-5 text-brand-600" />
        <span className="text-sm font-semibold text-surface-800">What I Know</span>
        <span className="ml-auto text-xs font-medium text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">{score}%</span>
      </div>

      <div className="w-full bg-surface-100 rounded-full h-1.5 mb-4">
        <motion.div
          className={clsx('h-1.5 rounded-full', sufficient ? 'bg-green-500' : 'bg-brand-500')}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>

      <div className="space-y-2">
        {allKeys.map(key => {
          const filled = !!knownFields[key];
          return (
            <div key={key} className="flex items-center gap-2 text-xs">
              {filled ? (
                <Check className="w-3.5 h-3.5 text-green-500" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-surface-300" />
              )}
              <span className={clsx(filled ? 'text-surface-700' : 'text-surface-400')}>
                {LABELS[key]}
              </span>
              {filled && (
                <span className="ml-auto text-surface-500 truncate max-w-[120px]">
                  {knownFields[key]}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {sufficient && (
          <motion.button
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={onProceed}
            className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-all"
          >
            Ready — Go to Workspace
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
