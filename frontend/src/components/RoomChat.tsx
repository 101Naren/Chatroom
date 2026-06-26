import { useEffect, useRef, useState, useCallback } from 'react';
import { Hash, Users } from 'lucide-react';
import { Message, User } from '../types';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';

interface Props {
  roomId: string;
  roomName: string;
}

export default function RoomChat({ roomId, roomName }: Props) {
  const { user } = useAuth();
  const { socket, sendRoomMessage, startTyping, stopTyping, onRoomMessage, onTypingStart, onTypingStop, notifyFileSent } = useSocket();
  const [messages, setMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [showMembers, setShowMembers] = useState(true);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load history
  useEffect(() => {
    setLoading(true);
    setMessages([]);
    api.get(`/messages/room/${roomId}`)
      .then(r => setMessages(r.data))
      .finally(() => setLoading(false));
    api.get(`/rooms/${roomId}/members`)
      .then(r => setMembers(r.data));
    socket?.emit('room:join', roomId);
  }, [roomId, socket]);

  // Socket listeners
  useEffect(() => {
    const offMsg = onRoomMessage((msg) => {
      if (msg.room_id === roomId) {
        setMessages(prev => {
          if (prev.some(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      }
    });

    const offTypStart = onTypingStart((data) => {
      if (data.roomId === roomId && data.userId !== user?.id) {
        setTypingUsers(prev => new Set([...prev, data.username]));
      }
    });

    const offTypStop = onTypingStop((data) => {
      if (data.roomId === roomId) {
        setTypingUsers(prev => {
          const next = new Set(prev);
          next.delete(data.username);
          return next;
        });
      }
    });

    return () => { offMsg(); offTypStart(); offTypStop(); };
  }, [roomId, user?.id, onRoomMessage, onTypingStart, onTypingStop]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendText = useCallback((content: string) => {
    sendRoomMessage(roomId, content);
  }, [roomId, sendRoomMessage]);

  const handleFileSent = useCallback((msg: Message) => {
    setMessages(prev => [...prev, msg]);
    notifyFileSent(msg);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [notifyFileSent]);

  const typingLabel = typingUsers.size > 0
    ? `${[...typingUsers].slice(0, 2).join(', ')} ${typingUsers.size === 1 ? 'is' : 'are'} typing...`
    : '';

  return (
    <>
      <div className="chat-area">
        <div className="chat-header">
          <Hash size={18} color="var(--accent)" />
          <div>
            <div className="chat-header-title">{roomName}</div>
            <div className="chat-header-sub">{members.length} members</div>
          </div>
          <div style={{ marginLeft: 'auto' }}>
            <button className="icon-btn" onClick={() => setShowMembers(s => !s)} title="Toggle members">
              <Users size={18} />
            </button>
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
          roomId={roomId}
          onSendText={handleSendText}
          onFileSent={handleFileSent}
          onTypingStart={() => startTyping({ roomId })}
          onTypingStop={() => stopTyping({ roomId })}
        />
      </div>

      {showMembers && (
        <div className="members-panel">
          <div className="members-panel-title">Members — {members.length}</div>
          {members.map(m => (
            <div key={m.id} className="member-item">
              <div className="avatar avatar-sm">
                {m.avatar_url ? <img src={m.avatar_url} alt={m.username} /> : m.username.slice(0, 2).toUpperCase()}
              </div>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>{m.username}</span>
              <span className={`presence-dot ${m.is_online ? 'online' : 'offline'}`} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
