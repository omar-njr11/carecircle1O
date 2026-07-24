import React, { useState, useEffect } from 'react';
import { Message } from '../types';
import ChatBubble from './chat/ChatBubble';
import ChatInput from './chat/ChatInput';
import LightboxModal from './chat/LightboxModal';

interface ChatContainerProps {
  familyId?: string;
  messages?: Message[];
  onSendMessage?: (
    text: string,
    type?: 'photo' | 'file' | 'voice',
    mediaUrl?: string,
    voiceDuration?: number,
    extraData?: any
  ) => void;
  lang?: 'en' | 'de';
}

export function ChatContainer({
  familyId = 'johnes_family',
  messages: externalMessages,
  onSendMessage: externalOnSendMessage,
  lang = 'en'
}: ChatContainerProps) {
  const [internalMessages, setInternalMessages] = useState<Message[]>([]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const messagesList = externalMessages || internalMessages;

  useEffect(() => {
    if (externalMessages) return;
    let isMounted = true;
    const fetchMsgs = async () => {
      try {
        const res = await fetch(`/api/messages?familyId=${familyId}`);
        if (res.ok) {
          const apiMsgs = await res.json();
          if (isMounted && Array.isArray(apiMsgs)) {
            setInternalMessages(apiMsgs);
          }
        }
      } catch (e) {}
    };
    fetchMsgs();
    const interval = setInterval(fetchMsgs, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [familyId, externalMessages]);

  const handleSend = (
    text: string,
    type: 'text' | 'photo' | 'voice' | 'file' = 'text',
    mediaUrl?: string,
    extraData?: any
  ) => {
    if (externalOnSendMessage) {
      externalOnSendMessage(
        text,
        type === 'text' ? undefined : type,
        mediaUrl,
        extraData?.duration,
        extraData
      );
    } else {
      let activeUserName = 'Caregiver';
      try {
        const stored = localStorage.getItem('carecircle_current_user');
        if (stored) {
          const u = JSON.parse(stored);
          if (u.name) activeUserName = u.name.trim();
        }
      } catch (e) {}

      const newMsg: Message = {
        id: `msg_${Date.now()}`,
        familyId,
        senderId: 'user_active',
        senderName: activeUserName,
        senderRole: 'caregiver',
        content: text,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: type,
        mediaUrl,
        fileName: extraData?.fileName,
        fileSize: extraData?.fileSize,
        duration: extraData?.duration
      };
      setInternalMessages(prev => [...prev, newMsg]);
      fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMsg)
      }).catch(() => {});
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-container-low">
      <LightboxModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messagesList.length === 0 ? (
          <div className="text-center py-12 text-primary-container text-xs italic">
            No messages yet. Start typing below.
          </div>
        ) : (
          messagesList.map(msg => (
            <ChatBubble 
              key={msg.id} 
              message={msg} 
              isNurse={false} 
              onOpenLightbox={(url) => setLightboxUrl(url)} 
              lang={lang} 
            />
          ))
        )}
      </div>
      <div className="p-3 bg-white border-t border-light-sage/30">
        <ChatInput onSend={handleSend} familyId={familyId} lang={lang} />
      </div>
    </div>
  );
}

export default ChatContainer;
