import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../db';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// Get all public rooms + rooms user is in
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const [rooms] = await pool.query(`
      SELECT r.*, u.username AS creator_name,
        (SELECT COUNT(*) FROM room_members rm WHERE rm.room_id = r.id) AS member_count,
        EXISTS(SELECT 1 FROM room_members rm2 WHERE rm2.room_id = r.id AND rm2.user_id = ?) AS is_member
      FROM rooms r
      JOIN users u ON r.created_by = u.id
      WHERE r.is_private = FALSE
      ORDER BY r.created_at DESC
    `, [req.userId]) as any[];
    return res.json(rooms);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get rooms the user has joined
router.get('/my', async (req: AuthRequest, res: Response) => {
  try {
    const [rooms] = await pool.query(`
      SELECT r.*, u.username AS creator_name,
        (SELECT COUNT(*) FROM room_members rm WHERE rm.room_id = r.id) AS member_count,
        (SELECT MAX(m.created_at) FROM messages m WHERE m.room_id = r.id) AS last_message_at
      FROM rooms r
      JOIN users u ON r.created_by = u.id
      JOIN room_members rm ON rm.room_id = r.id AND rm.user_id = ?
      ORDER BY last_message_at DESC, r.created_at DESC
    `, [req.userId]) as any[];
    return res.json(rooms);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Create a room
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });

    const id = uuidv4();
    await pool.query(
      'INSERT INTO rooms (id, name, description, created_by) VALUES (?, ?, ?, ?)',
      [id, name, description || null, req.userId]
    );
    // Auto-join creator
    await pool.query('INSERT INTO room_members (room_id, user_id) VALUES (?, ?)', [id, req.userId]);

    const [rows] = await pool.query('SELECT * FROM rooms WHERE id = ?', [id]) as any[];
    return res.status(201).json(rows[0]);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Join a room
router.post('/:roomId/join', async (req: AuthRequest, res: Response) => {
  try {
    const { roomId } = req.params;
    const [existing] = await pool.query(
      'SELECT 1 FROM room_members WHERE room_id = ? AND user_id = ?',
      [roomId, req.userId]
    ) as any[];
    if (existing.length > 0) return res.json({ message: 'Already a member' });

    await pool.query('INSERT INTO room_members (room_id, user_id) VALUES (?, ?)', [roomId, req.userId]);
    return res.json({ message: 'Joined' });
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Leave a room
router.delete('/:roomId/leave', async (req: AuthRequest, res: Response) => {
  try {
    await pool.query('DELETE FROM room_members WHERE room_id = ? AND user_id = ?', [req.params.roomId, req.userId]);
    return res.json({ message: 'Left room' });
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Get room members
router.get('/:roomId/members', async (req: AuthRequest, res: Response) => {
  try {
    const [members] = await pool.query(`
      SELECT u.id, u.username, u.avatar_url, u.is_online, u.last_seen
      FROM users u
      JOIN room_members rm ON rm.user_id = u.id
      WHERE rm.room_id = ?
      ORDER BY u.is_online DESC, u.username ASC
    `, [req.params.roomId]) as any[];
    return res.json(members);
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

export default router;
