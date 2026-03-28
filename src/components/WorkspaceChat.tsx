import { useState, useRef, useEffect } from 'react';
import { sendWorkspaceMessage, discussOutputReference } from '../services/workspaceChatManager';
import ChatBubble from './ChatBubble';
import ChatInput from './ChatInput';
import { Sparkles } from 'lucide-react';
import ThinkingIndicator from './ThinkingIndicator';
import type { ChatMessage, OutputReference, OutputPanelContent } from '../types';

interface Props {
  businessId: string;
  initialHistory: ChatMessage[];
  onOutputUpdate: (content: OutputPanelContent) => void;
}

export default function WorkspaceChat({ businessId, initialHistory, onOutputUpdate }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialHistory);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const [thinkingContext, setThinkingContext] = useState<string>('workspace');
  const [lastInput, setLastInput] = useState<string>('');

  const handleSend = async (input: string | File) => {
    setSending(true);
    // Detect if user is asking for visuals to show appropriate thinking context
    const lowerInput = typeof input === 'string' ? input.toLowerCase() : '';
    const wantsVisual = ['visual', 'image', 'photo', 'picture', 'create', 'design', 'mockup'].some(k => lowerInput.includes(k));
    const wantsCampaign = ['campaign', 'post', 'strategy', 'ideas', 'plan', 'draft'].some(k => lowerInput.includes(k));
    setThinkingContext(wantsVisual ? 'image' : wantsCampaign ? 'campaign' : 'workspace');
    setLastInput(typeof input === 'string' ? input : input.name);

    const userMsg: ChatMessage = {
      role: 'user',
      content: input instanceof File ? `📎 ${input.name}` : input,
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      const response = await sendWorkspaceMessage(businessId, input, messages);
      const agentMsg: ChatMessage = { role: 'assistant', content: response.agentReply };
      setMessages(prev => [...prev, agentMsg]);
      if (response.outputPanelUpdate) onOutputUpdate(response.outputPanelUpdate);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: "Something went wrong — try again?" }]);
    } finally {
      setSending(false);
    }
  };

  const handleReference = async (ref: OutputReference) => {
    setSending(true);
    const refMsg: ChatMessage = { role: 'user', content: ref.formattedRef };
    setMessages(prev => [...prev, refMsg]);

    try {
      const response = await discussOutputReference(businessId, ref, messages);
      const agentMsg: ChatMessage = { role: 'assistant', content: response.agentReply };
      setMessages(prev => [...prev, agentMsg]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: "Couldn't process that — try again?" }]);
    } finally {
      setSending(false);
    }
  };

  // Expose handleReference for parent to call
  useEffect(() => {
    (window as any).__workspaceChatRef = handleReference;
    return () => { delete (window as any).__workspaceChatRef; };
  });

  return (
    <div className="flex flex-col h-full">
      {/* Chat Header */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-surface-200 bg-white">
        <Sparkles className="w-5 h-5 text-brand-600" />
        <span className="text-sm font-semibold text-surface-800">AdPilot Chat</span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4 space-y-4">
        {messages.map((msg, i) => (
          <ChatBubble key={i} role={msg.role as 'user' | 'assistant'} content={msg.content} />
        ))}
          <ThinkingIndicator isThinking={sending} context={thinkingContext} userInput={lastInput} />
      </div>

      {/* Input */}
      <ChatInput onSend={handleSend} disabled={sending} placeholder="Ask about campaigns, performance, or anything..." />
    </div>
  );
}
