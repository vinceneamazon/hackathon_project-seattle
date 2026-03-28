import { insforge } from '../lib/insforge';
import type { InputType, CapturedInput } from '../types';

const URL_REGEX = /^https?:\/\/[^\s]+$/i;
const MEETING_KEYWORDS = ['meeting', 'agenda', 'action items', 'discussed', 'attendees', 'minutes', 'notes from', 'call with', 'sync with'];

export function detectInputType(input: string | File): InputType {
  if (input instanceof File) return 'file';
  if (URL_REGEX.test(input.trim())) return 'url';
  const lower = input.toLowerCase();
  if (MEETING_KEYWORDS.some(kw => lower.includes(kw)) && input.length > 100) return 'meeting_notes';
  return 'text';
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export function validateFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) return `File type ${file.type} not supported. Use JPEG, PNG, or WebP.`;
  if (file.size > MAX_SIZE) return `File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Max 5MB.`;
  return null;
}

export async function processFile(file: File, businessId: string): Promise<CapturedInput> {
  const validationError = validateFile(file);
  if (validationError) throw new Error(validationError);

  const bucket = file.type.startsWith('image/') ? 'product-images' : 'product-images';
  const fileName = `${businessId}/${Date.now()}-${file.name}`;
  const { data, error } = await insforge.storage.from(bucket).upload(fileName, file);
  if (error) throw new Error(`Upload failed: ${(error as Error).message}`);

  const fileUrl = (data as { url?: string })?.url ?? '';

  return {
    type: 'file',
    raw: file,
    extracted: { file_name: file.name, file_url: fileUrl, file_type: file.type },
    fileUrl,
  };
}

export async function processUrl(url: string): Promise<CapturedInput> {
  // We pass the URL to the agent for analysis — the agent will interpret it
  return {
    type: 'url',
    raw: url,
    extracted: { url, source: 'user_provided' },
    fileUrl: null,
  };
}

export async function processMeetingNotes(text: string): Promise<CapturedInput> {
  return {
    type: 'meeting_notes',
    raw: text,
    extracted: { content: text, source: 'meeting_notes' },
    fileUrl: null,
  };
}

export function processText(text: string): CapturedInput {
  return {
    type: 'text',
    raw: text,
    extracted: null,
    fileUrl: null,
  };
}

export async function processInput(input: string | File, businessId: string): Promise<CapturedInput> {
  const type = detectInputType(input);
  switch (type) {
    case 'file': return processFile(input as File, businessId);
    case 'url': return processUrl(input as string);
    case 'meeting_notes': return processMeetingNotes(input as string);
    default: return processText(input as string);
  }
}
