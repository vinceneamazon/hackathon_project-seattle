import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquarePlus, Layers } from 'lucide-react';
import type { OutputPanelContent, OutputReference } from '../types';
import DirectionCards from './output/DirectionCards';
import CampaignPackageView from './output/CampaignPackageView';
import PerformanceDashboard from './output/PerformanceDashboard';
import PerformanceReport from './output/PerformanceReport';
import ResearchFeedView from './output/ResearchFeedView';
import WarRoomSummaryCard from './output/WarRoomSummaryCard';

interface Props {
  content: OutputPanelContent;
  onComment: (ref: OutputReference) => void;
}

export default function InteractiveOutputPanel({ content, onComment }: Props) {
  const [commentingOn, setCommentingOn] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');

  const handleAddComment = (elementId: string, elementType: string, selectedText?: string) => {
    if (!commentText.trim()) return;
    const ref: OutputReference = {
      elementId,
      elementType,
      selectedText,
      userComment: commentText,
      formattedRef: selectedText
        ? `[Re: ${selectedText}] ${commentText}`
        : `[Re: ${elementType}] ${commentText}`,
    };
    onComment(ref);
    setCommentText('');
    setCommentingOn(null);
  };

  const renderCommentInput = (elementId: string, elementType: string, selectedText?: string) => {
    if (commentingOn !== elementId) return null;
    return (
      <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-2 flex gap-2">
        <input
          autoFocus
          value={commentText}
          onChange={e => setCommentText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleAddComment(elementId, elementType, selectedText); }}
          placeholder="Add a comment..."
          className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50/50 focus:outline-none focus:ring-1 focus:ring-brand-400"
        />
        <button
          onClick={() => handleAddComment(elementId, elementType, selectedText)}
          className="text-xs px-3 py-1.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700 transition-colors"
        >
          Send
        </button>
      </motion.div>
    );
  };

  const CommentButton = ({ elementId }: { elementId: string }) => (
    <button
      onClick={() => setCommentingOn(commentingOn === elementId ? null : elementId)}
      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-brand-50 text-surface-400 hover:text-brand-600"
      title="Add comment"
    >
      <MessageSquarePlus className="w-3.5 h-3.5" />
    </button>
  );

  return (
    <div className="h-full flex flex-col bg-surface-50/50">
      <div className="flex items-center gap-2 px-5 py-3 border-b border-surface-200 bg-white">
        <Layers className="w-5 h-5 text-brand-600" />
        <span className="text-sm font-semibold text-surface-800">Output</span>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-5">
        <AnimatePresence mode="wait">
          {content.type === 'empty' && (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="h-full flex items-center justify-center text-surface-400 text-sm">
              <div className="text-center">
                <Layers className="w-10 h-10 mx-auto mb-3 text-surface-300" />
                <p>Outputs will appear here as you chat</p>
              </div>
            </motion.div>
          )}

          {content.type === 'direction-cards' && (
            <DirectionCards
              data={content.data as any}
              CommentButton={CommentButton}
              renderCommentInput={renderCommentInput}
              onSendSelections={(selections) => {
                // Build a single formatted message with all selections + comments
                const lines = selections.map(({ card, comment }) => {
                  const note = comment ? ` — "${comment}"` : '';
                  return `[${card.category}] ${card.content}${note}`;
                });
                const formatted = `Here are my picks:\n${lines.join('\n')}`;
                onComment({
                  elementId: 'batch-selection',
                  elementType: 'idea-cards',
                  userComment: formatted,
                  formattedRef: formatted,
                });
              }}
            />
          )}

          {content.type === 'campaign-package' && (
            <CampaignPackageView
              data={content.data as any}
              CommentButton={CommentButton}
              renderCommentInput={renderCommentInput}
            />
          )}

          {content.type === 'performance-dashboard' && (
            <PerformanceDashboard
              data={content.data as any}
              CommentButton={CommentButton}
              renderCommentInput={renderCommentInput}
            />
          )}

          {content.type === 'performance-report' && (
            <PerformanceReport />
          )}

          {content.type === 'research-feed' && (
            <ResearchFeedView
              data={content.data as any}
              CommentButton={CommentButton}
              renderCommentInput={renderCommentInput}
            />
          )}

          {content.type === 'war-room-summary' && (
            <WarRoomSummaryCard data={content.data as any} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
