import { useEffect, useRef, useState, useCallback } from 'react';
import { User as UserIcon } from 'lucide-react';
import { Message, User } from '../types';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';

interface Props {
  userId: string;
  username: string;
}

export default function DMChat({ userId, username }: Props) {
  const { user } = useAuth();
  const { onlineUsers, sendDM, startTyping, stopTyping, onDMMessage, onTypingStart, onTypingStop, notifyFileSent } = useSocket();
  const [messages, setMessages] = useState<Message[]>([]);
  const [otherUser, setOtherUser] = useState<User | null>(null);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isOnline = onlineUsers.has(userId);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    api.get(`/messages/dm/${userId}`)
      .then(r => setMessages(r.data))
      .finally(() => setLoading(false));
    // Fetch other user info
    api.get(`/messages/users?search=${username}`)
      .then(r => { const u = r.data.find((x: User) => x.id === userId); if (u) setOtherUser(u); });
  }, [userId, username]);

  useEffect(() => {
    const offMsg = onDMMessage((msg) => {
      if (
        (msg.sender_id === userId && msg.receiver_id === user?.id) ||
        (msg.sender_id === user?.id && msg.receiver_id === userId)
      ) {
        setMessages(prev => {
          if (prev.some(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      }
    });

    const offTypStart = onTypingStart((data) => {
      if (data.userId === userId) {
        setTypingUsers(prev => new Set([...prev, data.username]));
      }
    });

    const offTypStop = onTypingStop((data) => {
      if (data.userId === userId) {
        setTypingUsers(prev => { const n = new Set(prev); n.delete(data.username); return n; });
      }
    });

    return () => { offMsg(); offTypStart(); offTypStop(); };
  }, [userId, user?.id, onDMMessage, onTypingStart, onTypingStop]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendText = useCallback((content: string) => {
    sendDM(userId, content);
  }, [userId, sendDM]);

  const handleFileSent = useCallback((msg: Message) => {
    setMessages(prev => [...prev, msg]);
    notifyFileSent(msg);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [notifyFileSent]);

  const typingLabel = typingUsers.size > 0 ? `${username} is typing...` : '';

  return (
    <div className="chat-area">
      <div className="chat-header">
        <div className="avatar">
          {otherUser?.avatar_url
            ? <img src={otherUser.avatar_url} alt={username} />
            : username.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="chat-header-title">{username}</div>
          <div className="chat-header-sub" style={{ color: isOnline ? 'var(--green)' : 'var(--text-muted)' }}>
            {isOnline ? 'Online' : 'Offline'}
          </div>
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <UserIcon size={18} color="var(--text-muted)" />
        </div>
      </div>

      <div className="chat-messages">
        {loading && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>Loading messages...</div>
        )}
        {messages.map((msg, i) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOwn={msg.sender_id === user?.id}
            showSender={i === 0 || messages[i - 1].sender_id !== msg.sender_id}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="typing-indicator">{typingLabel}</div>

      <ChatInput
        receiverId={userId}
        onSendText={handleSendText}
        onFileSent={handleFileSent}
        onTypingStart={() => startTyping({ receiverId: userId })}
        onTypingStop={() => stopTyping({ receiverId: userId })}
      />
    </div>
  );
}
