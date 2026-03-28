import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords, ArrowLeft, Send, Loader2, CheckCircle, Lightbulb } from 'lucide-react';
import { startDebateRound, generateFinalProposal, getPersonaName } from '../services/warRoomManager';
import { insforge } from '../lib/insforge';
import type { WarRoomTurn, WarRoomSummary, BusinessContext, Business } from '../types';
import clsx from 'clsx';

const AGENT_STYLES: Record<string, { bg: string; border: string; text: string; avatar: string }> = {
  strategy: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', avatar: '🎯' },
  creative: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-800', avatar: '🎨' },
  growth: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800', avatar: '📈' },
};

export default function WarRoomPage() {
  const navigate = useNavigate();
  const [topic, setTopic] = useState('');
  const [turns, setTurns] = useState<WarRoomTurn[]>([]);
  const [debating, setDebating] = useState(false);
  const [currentAgent, setCurrentAgent] = useState<string>('');
  const [userInput, setUserInput] = useState('');
  const [summary, setSummary] = useState<WarRoomSummary | null>(null);
  const [started, setStarted] = useState(false);
  const [context, setContext] = useState<BusinessContext | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bid = sessionStorage.getItem('adpilot_business_id') ?? '';
    if (!bid) return;
    (async () => {
      const { data: business } = await insforge.database.from('businesses').select('*').eq('id', bid).single();
      const { data: memories } = await insforge.database.from('business_memory').select('*').eq('business_id', bid);
      const memory = (memories ?? []).reduce((acc: Record<string, string>, m: { key: string; value: string }) => {
        acc[m.key] = m.value; return acc;
      }, {});
      setContext({ businessId: bid, business: business as Business, memory });
    })();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns]);

  const handleStartDebate = async () => {
    if (!topic.trim() || !context) return;
    setStarted(true);
    setDebating(true);
    const agents = ['strategy', 'creative', 'growth'];
    const newTurns: WarRoomTurn[] = [];

    for (const agent of agents) {
      setCurrentAgent(agent);
      const roundTurns = await startDebateRound(topic, context, [...turns, ...newTurns]);
      const agentTurn = roundTurns.find(t => t.agent === agent);
      if (agentTurn) {
        newTurns.push(agentTurn);
        setTurns(prev => [...prev, agentTurn]);
      }
    }
    setDebating(false);
    setCurrentAgent('');
  };

  const handleUserInterject = async () => {
    if (!userInput.trim() || !context || debating) return;
    const interjection = userInput;
    setUserInput('');

    // Add user message to turns
    setTurns(prev => [...prev, { agent: 'user' as any, content: interjection, timestamp: new Date().toISOString() }]);

    setDebating(true);
    const agents = ['strategy', 'creative', 'growth'];
    for (const agent of agents) {
      setCurrentAgent(agent);
      const roundTurns = await startDebateRound(topic, context, turns, interjection);
      const agentTurn = roundTurns.find(t => t.agent === agent);
      if (agentTurn) {
        setTurns(prev => [...prev, agentTurn]);
      }
    }
    setDebating(false);
    setCurrentAgent('');
  };

  const handleEndDebate = async () => {
    if (!context) return;
    setDebating(true);
    setCurrentAgent('moderator');
    const result = await generateFinalProposal(topic, turns, context);
    setSummary(result);
    setDebating(false);
    setCurrentAgent('');
  };

  const handleReturnToWorkspace = () => {
    if (summary) {
      sessionStorage.setItem('adpilot_warroom_summary', JSON.stringify(summary));
    }
    navigate('/workspace');
  };

  // Topic input screen
  if (!started) {
    return (
      <div className="h-screen bg-surface-900 flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-lg px-6">
          <div className="text-center mb-8">
            <Swords className="w-12 h-12 text-brand-400 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-white mb-2">War Room</h1>
            <p className="text-surface-400 text-sm">Three AI personas will debate your topic and produce a battle-tested strategy.</p>
          </div>
          <div className="bg-surface-800 rounded-2xl border border-surface-700 p-6">
            <label className="block text-sm font-medium text-surface-300 mb-2">What should they debate?</label>
            <textarea
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g., Should we go Instagram-only or split budget across Instagram + TikTok?"
              rows={3}
              className="w-full bg-surface-700 border border-surface-600 rounded-xl px-4 py-3 text-sm text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 resize-none"
            />
            <div className="flex items-center gap-3 mt-4">
              <button onClick={() => navigate('/workspace')} className="px-4 py-2.5 rounded-xl text-sm text-surface-400 hover:text-white transition-colors">
                <ArrowLeft className="w-4 h-4 inline mr-1" /> Back
              </button>
              <button onClick={handleStartDebate} disabled={!topic.trim() || !context}
                className="flex-1 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-30 transition-all">
                Start Debate
              </button>
            </div>
            <div className="flex gap-4 mt-5 pt-4 border-t border-surface-700">
              {Object.entries(AGENT_STYLES).map(([agent, style]) => (
                <div key={agent} className="flex-1 text-center">
                  <span className="text-2xl">{style.avatar}</span>
                  <p className="text-[10px] text-surface-400 mt-1 capitalize">{agent === 'strategy' ? 'Alex' : agent === 'creative' ? 'Maya' : 'Sam'}</p>
                  <p className="text-[9px] text-surface-500 capitalize">{agent}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // Summary screen
  if (summary) {
    return (
      <div className="h-screen bg-surface-900 flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-700">
          <div className="flex items-center gap-3">
            <Swords className="w-6 h-6 text-brand-400" />
            <span className="text-lg font-semibold text-white">Final Proposal</span>
          </div>
          <button onClick={handleReturnToWorkspace}
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition-all">
            Return to Workspace
          </button>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin p-6 max-w-4xl mx-auto w-full">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <p className="text-surface-400 text-sm">Topic: {summary.topic}</p>

            {summary.keyArguments.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Key Arguments</h3>
                {summary.keyArguments.map((arg, i) => {
                  const style = AGENT_STYLES[arg.agent] ?? AGENT_STYLES.strategy;
                  return (
                    <div key={i} className={clsx('rounded-xl border p-4', style.bg, style.border)}>
                      <span className={clsx('text-xs font-bold uppercase', style.text)}>{arg.agent}</span>
                      <p className={clsx('text-sm mt-1', style.text)}>{arg.position}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {summary.consensus && (
              <div className="bg-green-900/30 border border-green-700 rounded-xl p-4 flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="text-xs font-semibold text-green-400 uppercase tracking-wider mb-1">Consensus</h3>
                  <p className="text-sm text-green-200">{summary.consensus}</p>
                </div>
              </div>
            )}

            {(summary as any).finalProposal && (
              <div className="bg-brand-900/30 border border-brand-700 rounded-xl p-4">
                <h3 className="text-xs font-semibold text-brand-400 uppercase tracking-wider mb-2">Final Proposal</h3>
                <p className="text-sm text-brand-100 leading-relaxed whitespace-pre-wrap">{(summary as any).finalProposal}</p>
              </div>
            )}

            {summary.recommendations.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider flex items-center gap-1">
                  <Lightbulb className="w-3.5 h-3.5" /> Recommendations
                </h3>
                {summary.recommendations.map((rec, i) => (
                  <div key={i} className="bg-surface-800 border border-surface-700 rounded-xl px-4 py-3 text-sm text-surface-300">{rec}</div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // Debate screen — three columns
  return (
    <div className="h-screen bg-surface-900 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-surface-700">
        <div className="flex items-center gap-3">
          <Swords className="w-6 h-6 text-brand-400" />
          <span className="text-lg font-semibold text-white">War Room</span>
          <span className="text-xs text-surface-500 bg-surface-800 px-2 py-0.5 rounded-full">{topic}</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate('/workspace')} className="px-3 py-2 rounded-xl text-xs text-surface-400 hover:text-white border border-surface-700 hover:border-surface-600 transition-all">
            <ArrowLeft className="w-3.5 h-3.5 inline mr-1" /> Back
          </button>
          <button onClick={handleEndDebate} disabled={turns.length < 3 || debating}
            className="px-4 py-2 rounded-xl bg-green-600 text-white text-xs font-medium hover:bg-green-700 disabled:opacity-30 transition-all">
            <CheckCircle className="w-3.5 h-3.5 inline mr-1" /> End Debate & Propose
          </button>
        </div>
      </div>

      {/* Debate area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          <AnimatePresence>
            {turns.map((turn, i) => {
              if ((turn.agent as string) === 'user') {
                return (
                  <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    className="flex justify-center">
                    <div className="bg-surface-700 border border-surface-600 rounded-xl px-4 py-2 max-w-lg">
                      <span className="text-[10px] text-surface-400 font-bold uppercase">You</span>
                      <p className="text-sm text-white mt-0.5">{turn.content}</p>
                    </div>
                  </motion.div>
                );
              }
              const style = AGENT_STYLES[turn.agent] ?? AGENT_STYLES.strategy;
              return (
                <motion.div key={i} initial={{ opacity: 0, x: turn.agent === 'strategy' ? -20 : turn.agent === 'growth' ? 20 : 0, y: 8 }}
                  animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 0.1 }}
                  className={clsx('rounded-xl border p-4', style.bg, style.border)}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{style.avatar}</span>
                    <span className={clsx('text-xs font-bold uppercase', style.text)}>{getPersonaName(turn.agent)}</span>
                  </div>
                  <p className={clsx('text-sm leading-relaxed', style.text)} dangerouslySetInnerHTML={{
                    __html: turn.content.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br />')
                  }} />
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Thinking indicator */}
          {debating && currentAgent && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-center">
              <div className="bg-surface-800 border border-surface-700 rounded-xl px-4 py-3 flex items-center gap-3">
                {currentAgent === 'moderator' ? (
                  <span className="text-sm text-surface-400">Synthesizing final proposal...</span>
                ) : (
                  <>
                    <span className="text-lg">{AGENT_STYLES[currentAgent]?.avatar ?? '🤔'}</span>
                    <span className="text-sm text-surface-400">
                      {currentAgent === 'strategy' ? 'Alex' : currentAgent === 'creative' ? 'Maya' : 'Sam'} is thinking...
                    </span>
                  </>
                )}
                <Loader2 className="w-4 h-4 text-brand-400 animate-spin" />
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* User input area */}
      <div className="border-t border-surface-700 bg-surface-800 px-6 py-4">
        <div className="max-w-4xl mx-auto flex gap-3">
          <input
            value={userInput}
            onChange={e => setUserInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleUserInterject(); } }}
            placeholder="Interject in the debate — add a constraint, ask a question, or steer the discussion..."
            disabled={debating}
            className="flex-1 bg-surface-700 border border-surface-600 rounded-xl px-4 py-2.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 disabled:opacity-50"
          />
          <button onClick={handleUserInterject} disabled={debating || !userInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm hover:bg-brand-700 disabled:opacity-30 transition-all">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
