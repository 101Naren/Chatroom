import { useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';
import { User } from '../types';
import api from '../api';
import { useSocket } from '../context/SocketContext';

interface Props {
  onSelect: (userId: string, username: string) => void;
  onClose: () => void;
}

export default function NewDMModal({ onSelect, onClose }: Props) {
  const { onlineUsers } = useSocket();
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      api.get(`/messages/users?search=${search}`)
        .then(r => setUsers(r.data))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div className="modal-title" style={{ marginBottom: 0 }}>New Message</div>
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ position: 'relative', marginBottom: 12 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="form-input"
            style={{ paddingLeft: 32 }}
            placeholder="Search users..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            autoFocus
          />
        </div>

        <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {loading && <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>Searching...</div>}
          {!loading && users.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>No users found</div>
          )}
          {users.map(u => (
            <div
              key={u.id}
              className="sidebar-item"
              style={{ padding: '10px 8px' }}
              onClick={() => { onSelect(u.id, u.username); onClose(); }}
            >
              <div className="avatar avatar-sm">
                {u.avatar_url ? <img src={u.avatar_url} alt={u.username} /> : u.username.slice(0, 2).toUpperCase()}
              </div>
              <span className="sidebar-item-name">{u.username}</span>
              <span className={`presence-dot ${onlineUsers.has(u.id) || u.is_online ? 'online' : 'offline'}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
