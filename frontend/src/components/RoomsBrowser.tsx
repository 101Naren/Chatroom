import { useEffect, useState } from 'react';
import { Hash, Plus, Users, Search } from 'lucide-react';
import { Room } from '../types';
import api from '../api';

interface Props {
  onJoinRoom: (roomId: string, roomName: string) => void;
}

export default function RoomsBrowser({ onJoinRoom }: Props) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.get('/rooms').then(r => setRooms(r.data)).finally(() => setLoading(false));
  }, []);

  const handleJoin = async (room: Room) => {
    if (!room.is_member) {
      await api.post(`/rooms/${room.id}/join`);
    }
    onJoinRoom(room.id, room.name);
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await api.post('/rooms', { name: newName.trim(), description: newDesc.trim() || undefined });
      const r = await api.get('/rooms');
      setRooms(r.data);
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
    } finally {
      setCreating(false);
    }
  };

  const filtered = rooms.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="rooms-page">
      <div className="rooms-header">
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Rooms</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{rooms.length} public rooms</div>
        </div>
        <button className="btn btn-primary" style={{ width: 'auto', gap: 6 }} onClick={() => setShowCreate(true)}>
          <Plus size={16} /> New Room
        </button>
      </div>

      <div className="search-wrapper">
        <Search size={14} className="search-icon" />
        <input
          className="search-input"
          placeholder="Search rooms..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="rooms-grid">
        {loading && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
            Loading rooms...
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
            No rooms found. Create one!
          </div>
        )}
        {filtered.map(room => (
          <div key={room.id} className="room-card" onClick={() => handleJoin(room)}>
            <div className="room-card-name">
              <Hash size={15} color="var(--accent)" />
              {room.name}
              {room.is_member ? (
                <span className="badge badge-green" style={{ marginLeft: 'auto' }}>Joined</span>
              ) : null}
            </div>
            <div className="room-card-desc">{room.description || 'No description'}</div>
            <div className="room-card-meta">
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Users size={11} />
                {room.member_count} members
              </span>
              <span>by {room.creator_name}</span>
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <div className="modal-title">Create a Room</div>
            <div className="form-group">
              <label className="form-label">Room Name</label>
              <input
                className="form-input"
                placeholder="e.g. general"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">Description (optional)</label>
              <input
                className="form-input"
                placeholder="What's this room about?"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleCreate} disabled={creating || !newName.trim()}>
                {creating ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
