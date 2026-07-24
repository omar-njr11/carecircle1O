import React from 'react';
import ChatInputArea, { ChatInputAreaProps } from '../ChatInputArea';

interface ChatInputProps {
  onSend?: (
    content: string, 
    type?: 'text' | 'photo' | 'voice' | 'file', 
    mediaUrl?: string, 
    extraData?: any
  ) => void;
  onSendMessage?: ChatInputAreaProps['onSendMessage'];
  familyId?: string;
  placeholder?: string;
  lang?: 'en' | 'de';
}

export default function ChatInput({
  onSend,
  onSendMessage,
  placeholder,
  lang = 'en'
}: ChatInputProps) {
  const handleSendMessage = (
    text: string, 
    attachmentType?: 'photo' | 'file' | 'voice', 
    attachmentName?: string, 
    voiceDuration?: number,
    triageVerdict?: any,
    triageExplanation?: string,
    mediaUrl?: string,
    fileSize?: string
  ) => {
    if (onSendMessage) {
      onSendMessage(
        text, 
        attachmentType, 
        attachmentName, 
        voiceDuration, 
        triageVerdict, 
        triageExplanation, 
        mediaUrl, 
        fileSize
      );
    }
    if (onSend) {
      onSend(
        text,
        attachmentType || 'text',
        mediaUrl,
        {
          fileName: attachmentName,
          duration: voiceDuration,
          fileSize,
          triageVerdict,
          triageExplanation,
          mediaUrl
        }
      );
    }
  };

  return (
    <ChatInputArea 
      onSendMessage={handleSendMessage} 
      lang={lang} 
      placeholder={placeholder} 
    />
  );
}
