import React from 'react';
import MessageBubble from '../MessageBubble';
import { Message } from '../../types';

interface ChatBubbleProps {
  key?: string;
  message: Message;
  isNurse?: boolean;
  onOpenLightbox?: (mediaUrl: string) => void;
  lang?: 'en' | 'de';
}

export function formatDuration(seconds?: number): string {
  if (!seconds || isNaN(seconds)) return '0:05';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function ChatBubble({ message, isNurse, onOpenLightbox, lang = 'en' }: ChatBubbleProps) {
  return <MessageBubble message={message} isNurse={isNurse} onOpenLightbox={onOpenLightbox} lang={lang} />;
}

export default ChatBubble;
