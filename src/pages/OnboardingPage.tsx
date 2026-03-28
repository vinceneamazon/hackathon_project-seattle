import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { startConversation, sendOnboardingMessage } from '../services/onboardingChatManager';
import ChatBubble from '../components/ChatBubble';
import ChatInput from '../components/ChatInput';
import WhatIKnowIndicator from '../components/WhatIKnowIndicator';
import { Sparkles } from 'lucide-react';
import ThinkingIndicator from '../components/ThinkingIndicator';
import type { OnboardingSession, ChatMessage } from '../types';

export default function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [session, setSession] = useState<OnboardingSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [lastInput, setLastInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      startConversation(user.id).then(s => {
        setSession(s);
        setMessages(s.conversationHistory);
      });
    }
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const [thinkingText, setThinkingText] = useState('');

  const handleSend = async (input: string | File) => {
    if (!session || !user) return;
    setSending(true);
    setThinkingText('Thinking...');
    setLastInput(typeof input === 'string' ? input : input.name);

    const userMsg: ChatMessage = {
      role: 'user',
      content: input instanceof File ? `📎 ${input.name}` : input,
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      const response = await sendOnboardingMessage(user.id, input, session);
      const agentMsg: ChatMessage = { role: 'assistant', content: response.agentReply };
      setMessages(prev => [...prev, agentMsg]);
      setSession(prev => prev ? {
        ...prev,
        businessId: prev.businessId || session.businessId,
        conversationHistory: [...prev.conversationHistory, userMsg, agentMsg],
        contextCompleteness: response.contextCompleteness,
      } : null);
    } catch {
      const errorMsg: ChatMessage = { role: 'assistant', content: "I had a hiccup — could you try that again?" };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setSending(false);
      setThinkingText('');
    }
  };

  const handleProceed = () => {
    if (session?.businessId) {
      // Store session data for workspace continuity
      sessionStorage.setItem('adpilot_business_id', session.businessId);
      sessionStorage.setItem('adpilot_chat_history', JSON.stringify(session.conversationHistory));
      navigate('/workspace');
    }
  };

  return (
    <div className="h-screen flex overflow-hidden bg-gradient-to-br from-surface-50 to-brand-50/30">
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-surface-200 bg-white/60 backdrop-blur-sm">
          <Sparkles className="w-6 h-6 text-brand-600" />
          <span className="text-lg font-semibold text-surface-900">AdPilot AI</span>
          <span className="text-xs text-surface-500 bg-surface-100 px-2 py-0.5 rounded-full">Onboarding</span>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin px-6 py-6 space-y-4">
          {messages.map((msg, i) => (
            <ChatBubble key={i} role={msg.role as 'user' | 'assistant'} content={msg.content} />
          ))}
          <ThinkingIndicator isThinking={sending} context="onboarding" userInput={lastInput} />
        </div>

        {/* Input */}
        <ChatInput onSend={handleSend} disabled={sending} />
      </div>

      {/* Right Sidebar — What I Know (fixed position, always visible) */}
      {session && (
        <div className="w-80 flex-shrink-0 border-l border-surface-200 bg-white/40 backdrop-blur-sm p-6 hidden lg:flex lg:flex-col">
          <WhatIKnowIndicator completeness={session.contextCompleteness} onProceed={handleProceed} />
        </div>
      )}
    </div>
  );
}
