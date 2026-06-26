import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { Message, AppNotification } from '../types';

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
  onlineUsers: Set<string>;
  sendRoomMessage: (roomId: string, content: string) => void;
  sendDM: (receiverId: string, content: string) => void;
  startTyping: (opts: { roomId?: string; receiverId?: string }) => void;
  stopTyping: (opts: { roomId?: string; receiverId?: string }) => void;
  onRoomMessage: (cb: (msg: Message) => void) => () => void;
  onDMMessage: (cb: (msg: Message) => void) => () => void;
  onTypingStart: (cb: (data: { userId: string; username: string; roomId?: string }) => void) => () => void;
  onTypingStop: (cb: (data: { userId: string; username: string; roomId?: string }) => void) => () => void;
  onNotification: (cb: (n: AppNotification) => void) => () => void;
  notifyFileSent: (msg: Message) => void;
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationsRead: () => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!token) return;

    const socket = io('/', {
      auth: { token },
      transports: ['websocket'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('user:online', ({ userId }: { userId: string }) => {
      setOnlineUsers(prev => new Set([...prev, userId]));
    });

    socket.on('user:offline', ({ userId }: { userId: string }) => {
      setOnlineUsers(prev => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    socket.on('notification:new', (n: AppNotification) => {
      setNotifications(prev => [n, ...prev].slice(0, 50));
      setUnreadCount(c => c + 1);
      // Browser notification
      if (Notification.permission === 'granted') {
        new Notification(n.content, { icon: '/favicon.ico' });
      }
    });

    // Request browser notification permission
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  const sendRoomMessage = (roomId: string, content: string) => {
    socketRef.current?.emit('message:room', { roomId, content });
  };

  const sendDM = (receiverId: string, content: string) => {
    socketRef.current?.emit('message:dm', { receiverId, content });
  };

  const startTyping = (opts: { roomId?: string; receiverId?: string }) => {
    socketRef.current?.emit('typing:start', opts);
  };

  const stopTyping = (opts: { roomId?: string; receiverId?: string }) => {
    socketRef.current?.emit('typing:stop', opts);
  };

  const notifyFileSent = (msg: Message) => {
    socketRef.current?.emit('message:file_sent', msg);
  };

  const onRoomMessage = (cb: (msg: Message) => void) => {
    socketRef.current?.on('message:room', cb);
    return () => { socketRef.current?.off('message:room', cb); };
  };

  const onDMMessage = (cb: (msg: Message) => void) => {
    socketRef.current?.on('message:dm', cb);
    return () => { socketRef.current?.off('message:dm', cb); };
  };

  const onTypingStart = (cb: (data: any) => void) => {
    socketRef.current?.on('typing:start', cb);
    return () => { socketRef.current?.off('typing:start', cb); };
  };

  const onTypingStop = (cb: (data: any) => void) => {
    socketRef.current?.on('typing:stop', cb);
    return () => { socketRef.current?.off('typing:stop', cb); };
  };

  const onNotification = (cb: (n: AppNotification) => void) => {
    socketRef.current?.on('notification:new', cb);
    return () => { socketRef.current?.off('notification:new', cb); };
  };

  const markNotificationsRead = () => {
    setUnreadCount(0);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  return (
    <SocketContext.Provider value={{
      socket: socketRef.current,
      connected,
      onlineUsers,
      sendRoomMessage,
      sendDM,
      startTyping,
      stopTyping,
      onRoomMessage,
      onDMMessage,
      onTypingStart,
      onTypingStop,
      onNotification,
      notifyFileSent,
      notifications,
      unreadCount,
      markNotificationsRead,
    }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be inside SocketProvider');
  return ctx;
}
