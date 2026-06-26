import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../db';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// Get room messages
router.get('/room/:roomId', async (req: AuthRequest, res: Response) => {
  try {
    const { roomId } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;
    const before = req.query.before as string;

    let query = `
      SELECT m.*, u.username AS sender_name, u.avatar_url AS sender_avatar
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.room_id = ?
    `;
    const params: any[] = [roomId];

    if (before) {
      query += ' AND m.created_at < ?';
      params.push(before);
    }

    query += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(limit);

    const [rows] = await pool.query(query, params) as any[];
    return res.json((rows as any[]).reverse());
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get DM messages between two users
router.get('/dm/:userId', async (req: AuthRequest, res: Response) => {
  try {
    const { userId } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;
    const before = req.query.before as string;

    let query = `
      SELECT m.*, u.username AS sender_name, u.avatar_url AS sender_avatar
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.room_id IS NULL
        AND ((m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?))
    `;
    const params: any[] = [req.userId, userId, userId, req.userId];

    if (before) {
      query += ' AND m.created_at < ?';
      params.push(before);
    }

    query += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(limit);

    const [rows] = await pool.query(query, params) as any[];

    // Mark as read
    await pool.query(
      'UPDATE messages SET is_read = TRUE WHERE sender_id = ? AND receiver_id = ? AND is_read = FALSE',
      [userId, req.userId]
    );

    return res.json((rows as any[]).reverse());
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get DM conversation list
router.get('/dm-list', async (req: AuthRequest, res: Response) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        u.id, u.username, u.avatar_url, u.is_online, u.last_seen,
        (SELECT COUNT(*) FROM messages m2 
         WHERE m2.sender_id = u.id AND m2.receiver_id = ? AND m2.is_read = FALSE) AS unread_count,
        (SELECT m3.content FROM messages m3
         WHERE m3.room_id IS NULL AND 
           ((m3.sender_id = ? AND m3.receiver_id = u.id) OR (m3.sender_id = u.id AND m3.receiver_id = ?))
         ORDER BY m3.created_at DESC LIMIT 1) AS last_message,
        (SELECT m4.created_at FROM messages m4
         WHERE m4.room_id IS NULL AND 
           ((m4.sender_id = ? AND m4.receiver_id = u.id) OR (m4.sender_id = u.id AND m4.receiver_id = ?))
         ORDER BY m4.created_at DESC LIMIT 1) AS last_message_at
      FROM users u
      WHERE u.id != ?
        AND EXISTS (
          SELECT 1 FROM messages m5
          WHERE m5.room_id IS NULL AND 
            ((m5.sender_id = ? AND m5.receiver_id = u.id) OR (m5.sender_id = u.id AND m5.receiver_id = ?))
        )
      ORDER BY last_message_at DESC
    `, [req.userId, req.userId, req.userId, req.userId, req.userId, req.userId, req.userId, req.userId]) as any[];
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Send room message (REST fallback)
router.post('/room/:roomId', async (req: AuthRequest, res: Response) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'Content required' });

    const id = uuidv4();
    await pool.query(
      'INSERT INTO messages (id, room_id, sender_id, content, message_type) VALUES (?, ?, ?, ?, ?)',
      [id, req.params.roomId, req.userId, content, 'text']
    );

    const [rows] = await pool.query(`
      SELECT m.*, u.username AS sender_name, u.avatar_url AS sender_avatar
      FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = ?
    `, [id]) as any[];
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get all users (for DMs)
router.get('/users', async (req: AuthRequest, res: Response) => {
  try {
    const search = req.query.search as string;
    let query = 'SELECT id, username, avatar_url, is_online, last_seen FROM users WHERE id != ?';
    const params: any[] = [req.userId];
    if (search) {
      query += ' AND username LIKE ?';
      params.push(`%${search}%`);
    }
    query += ' ORDER BY is_online DESC, username ASC LIMIT 50';
    const [rows] = await pool.query(query, params) as any[];
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get notifications
router.get('/notifications', async (req: AuthRequest, res: Response) => {
  try {
    const [rows] = await pool.query(`
      SELECT n.*, u.username AS from_username
      FROM notifications n
      LEFT JOIN users u ON n.from_user_id = u.id
      WHERE n.user_id = ?
      ORDER BY n.created_at DESC
      LIMIT 20
    `, [req.userId]) as any[];
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Mark notifications read
router.put('/notifications/read', async (req: AuthRequest, res: Response) => {
  try {
    await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [req.userId]);
    return res.json({ message: 'Marked read' });
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

export default router;
