import { insforge } from '../lib/insforge';
import type { ChatMessage } from '../types';

export interface ChatConversation {
  id: string;
  business_id: string;
  title: string;
  screen: 'onboarding' | 'workspace';
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export async function createConversation(
  businessId: string,
  screen: 'onboarding' | 'workspace',
  initialMessages: ChatMessage[] = []
): Promise<string> {
  const title = screen === 'onboarding' ? 'Onboarding' : `Chat ${new Date().toLocaleDateString()}`;
  const { data } = await insforge.database.from('chat_conversations').insert({
    business_id: businessId,
    screen,
    title,
    messages: initialMessages,
  }).select();
  return (data as ChatConversation[])?.[0]?.id ?? '';
}

export async function saveMessages(conversationId: string, messages: ChatMessage[]): Promise<void> {
  await insforge.database.from('chat_conversations')
    .update({ messages, updated_at: new Date().toISOString() })
    .eq('id', conversationId);
}

export async function getConversation(conversationId: string): Promise<ChatConversation | null> {
  const { data } = await insforge.database.from('chat_conversations')
    .select('*')
    .eq('id', conversationId)
    .single();
  return (data as ChatConversation) ?? null;
}

export async function getConversations(businessId: string, screen?: string): Promise<ChatConversation[]> {
  let query = insforge.database.from('chat_conversations')
    .select('id, title, screen, created_at, updated_at')
    .eq('business_id', businessId)
    .order('updated_at', { ascending: false });
  if (screen) query = query.eq('screen', screen);
  const { data } = await query;
  return (data as ChatConversation[]) ?? [];
}

export async function updateTitle(conversationId: string, title: string): Promise<void> {
  await insforge.database.from('chat_conversations')
    .update({ title })
    .eq('id', conversationId);
}
