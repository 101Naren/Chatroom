import { Server as HttpServer } from 'http';
import { Server as IOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { pool } from './db';

interface AuthSocket extends Socket {
  userId?: string;
  username?: string;
}

// Map userId -> Set of socketIds
const onlineUsers = new Map<string, Set<string>>();

export function setupSocket(httpServer: HttpServer) {
  const io = new IOServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Auth middleware for socket
  io.use((socket: AuthSocket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('No token'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as { userId: string; username: string };
      socket.userId = decoded.userId;
      socket.username = decoded.username;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket: AuthSocket) => {
    const userId = socket.userId!;
    const username = socket.username!;

    // Track online
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId)!.add(socket.id);

    // Update DB
    await pool.query('UPDATE users SET is_online = TRUE, last_seen = NOW() WHERE id = ?', [userId]);
    io.emit('user:online', { userId, username });

    // Auto-join socket rooms the user is a member of
    const [userRooms] = await pool.query(
      'SELECT room_id FROM room_members WHERE user_id = ?', [userId]
    ) as any[];
    for (const row of userRooms as any[]) {
      socket.join(`room:${row.room_id}`);
    }

    // Join a chat room
    socket.on('room:join', async (roomId: string) => {
      socket.join(`room:${roomId}`);
      socket.to(`room:${roomId}`).emit('room:user_joined', { userId, username, roomId });
    });

    // Leave a chat room
    socket.on('room:leave', (roomId: string) => {
      socket.leave(`room:${roomId}`);
      socket.to(`room:${roomId}`).emit('room:user_left', { userId, username, roomId });
    });

    // Send message to a room
    socket.on('message:room', async (data: { roomId: string; content: string }) => {
      try {
        const { roomId, content } = data;
        if (!content?.trim() || !roomId) return;

        const id = uuidv4();
        await pool.query(
          'INSERT INTO messages (id, room_id, sender_id, content, message_type) VALUES (?, ?, ?, ?, ?)',
          [id, roomId, userId, content.trim(), 'text']
        );

        const message = {
          id,
          room_id: roomId,
          sender_id: userId,
          sender_name: username,
          content: content.trim(),
          message_type: 'text',
          created_at: new Date().toISOString(),
          is_read: false,
        };

        io.to(`room:${roomId}`).emit('message:room', message);

        // Notify room members who aren't online in this room
        const [members] = await pool.query(
          'SELECT user_id FROM room_members WHERE room_id = ? AND user_id != ?',
          [roomId, userId]
        ) as any[];

        for (const member of members as any[]) {
          const notifId = uuidv4();
          await pool.query(
            'INSERT INTO notifications (id, user_id, type, content, from_user_id, room_id) VALUES (?, ?, ?, ?, ?, ?)',
            [notifId, member.user_id, 'message', `${username} sent a message in a room`, userId, roomId]
          );
          // Emit to user if online
          const memberSockets = onlineUsers.get(member.user_id);
          if (memberSockets) {
            for (const sid of memberSockets) {
              io.to(sid).emit('notification:new', {
                id: notifId,
                type: 'message',
                content: `${username} sent a message in a room`,
                from_user_id: userId,
                from_username: username,
                room_id: roomId,
                created_at: new Date().toISOString(),
              });
            }
          }
        }
      } catch (err) {
        console.error('message:room error', err);
      }
    });

    // Send DM
    socket.on('message:dm', async (data: { receiverId: string; content: string }) => {
      try {
        const { receiverId, content } = data;
        if (!content?.trim() || !receiverId) return;

        const id = uuidv4();
        await pool.query(
          'INSERT INTO messages (id, sender_id, receiver_id, content, message_type) VALUES (?, ?, ?, ?, ?)',
          [id, userId, receiverId, content.trim(), 'text']
        );

        const message = {
          id,
          sender_id: userId,
          sender_name: username,
          receiver_id: receiverId,
          content: content.trim(),
          message_type: 'text',
          created_at: new Date().toISOString(),
          is_read: false,
        };

        // Send to sender
        socket.emit('message:dm', message);

        // Send to receiver if online
        const receiverSockets = onlineUsers.get(receiverId);
        if (receiverSockets) {
          for (const sid of receiverSockets) {
            io.to(sid).emit('message:dm', message);
          }
        }

        // Notification
        const notifId = uuidv4();
        await pool.query(
          'INSERT INTO notifications (id, user_id, type, content, from_user_id) VALUES (?, ?, ?, ?, ?)',
          [notifId, receiverId, 'message', `${username} sent you a message`, userId]
        );
        if (receiverSockets) {
          for (const sid of receiverSockets) {
            io.to(sid).emit('notification:new', {
              id: notifId,
              type: 'message',
              content: `${username} sent you a message`,
              from_user_id: userId,
              from_username: username,
              created_at: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        console.error('message:dm error', err);
      }
    });

    // Typing indicators
    socket.on('typing:start', (data: { roomId?: string; receiverId?: string }) => {
      if (data.roomId) {
        socket.to(`room:${data.roomId}`).emit('typing:start', { userId, username, roomId: data.roomId });
      } else if (data.receiverId) {
        const receiverSockets = onlineUsers.get(data.receiverId);
        if (receiverSockets) {
          for (const sid of receiverSockets) {
            io.to(sid).emit('typing:start', { userId, username });
          }
        }
      }
    });

    socket.on('typing:stop', (data: { roomId?: string; receiverId?: string }) => {
      if (data.roomId) {
        socket.to(`room:${data.roomId}`).emit('typing:stop', { userId, username, roomId: data.roomId });
      } else if (data.receiverId) {
        const receiverSockets = onlineUsers.get(data.receiverId);
        if (receiverSockets) {
          for (const sid of receiverSockets) {
            io.to(sid).emit('typing:stop', { userId, username });
          }
        }
      }
    });

    // Notify file message sent via REST
    socket.on('message:file_sent', (message: any) => {
      if (message.room_id) {
        io.to(`room:${message.room_id}`).emit('message:room', message);
      } else if (message.receiver_id) {
        const receiverSockets = onlineUsers.get(message.receiver_id);
        if (receiverSockets) {
          for (const sid of receiverSockets) {
            io.to(sid).emit('message:dm', message);
          }
        }
        socket.emit('message:dm', message);
      }
    });

    // Disconnect
    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          await pool.query('UPDATE users SET is_online = FALSE, last_seen = NOW() WHERE id = ?', [userId]);
          io.emit('user:offline', { userId });
        }
      }
    });
  });

  return io;
}
