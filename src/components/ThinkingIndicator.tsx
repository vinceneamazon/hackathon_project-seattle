import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';

interface Props {
  isThinking: boolean;
  context?: string;
  userInput?: string; // the actual user message for context-aware steps
}

function generateSteps(context?: string, userInput?: string): string[] {
  const input = (userInput ?? '').toLowerCase();

  // Context-aware steps based on what the user actually asked
  if (input.includes('image') || input.includes('visual') || input.includes('photo')) {
    return [
      'Analyzing your visual requirements...',
      'Crafting image composition prompt...',
      'Sending to AI image generator...',
      'Rendering your visual...',
    ];
  }

  if (input.includes('campaign') || input.includes('strategy') || input.includes('plan')) {
    return [
      `Reviewing your business context...`,
      'Analyzing target audience behavior...',
      'Evaluating channel effectiveness...',
      'Generating campaign angles...',
      'Creating hooks and CTAs...',
      'Building strategy cards...',
    ];
  }

  if (input.includes('post') || input.includes('content') || input.includes('draft')) {
    return [
      'Understanding your brand voice...',
      'Analyzing what resonates with your audience...',
      'Drafting content variations...',
      'Optimizing for engagement...',
    ];
  }

  if (input.includes('picks') || input.includes('selected') || input.includes('comment')) {
    return [
      'Reading your selections and notes...',
      'Incorporating your feedback...',
      'Refining recommendations...',
    ];
  }

  if (input.includes('competitor') || input.includes('market') || input.includes('research')) {
    return [
      'Scanning market landscape...',
      'Analyzing competitor positioning...',
      'Identifying opportunities...',
    ];
  }

  if (input.includes('performance') || input.includes('how') || input.includes('result')) {
    return [
      'Loading campaign metrics...',
      'Analyzing funnel performance...',
      'Diagnosing bottlenecks...',
      'Generating recommendations...',
    ];
  }

  // Onboarding context
  if (context === 'onboarding') {
    return [
      'Reading your message...',
      'Extracting business details...',
      'Updating your profile...',
      'Preparing follow-up question...',
    ];
  }

  // Default workspace
  return [
    'Processing your request...',
    'Consulting business context...',
    'Generating response...',
  ];
}

export default function ThinkingIndicator({ isThinking, context, userInput }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [steps, setSteps] = useState<string[]>([]);

  useEffect(() => {
    if (!isThinking) { setStepIndex(0); return; }
    const newSteps = generateSteps(context, userInput);
    setSteps(newSteps);
    setStepIndex(0);
    const interval = setInterval(() => {
      setStepIndex(prev => (prev < newSteps.length - 1 ? prev + 1 : prev));
    }, 2500);
    return () => clearInterval(interval);
  }, [isThinking, context, userInput]);

  if (!isThinking || steps.length === 0) return null;

  return (
    <div className="flex gap-3 max-w-3xl">
      <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
        <Sparkles className="w-4 h-4 text-brand-600 animate-pulse" />
      </div>
      <div className="bg-white border border-surface-200 rounded-2xl px-4 py-3 shadow-sm">
        <div className="space-y-1">
          {steps.slice(0, stepIndex + 1).map((step, i) => (
            <AnimatePresence key={i}>
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: i === stepIndex ? 0.7 : 0.35, y: 0 }}
                className="text-[11px] text-surface-500 leading-relaxed"
              >
                {i < stepIndex ? '✓' : '→'} {step}
              </motion.p>
            </AnimatePresence>
          ))}
        </div>
        <div className="flex gap-1 mt-2">
          <span className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
}
