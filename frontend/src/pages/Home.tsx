import { useEffect, useState, useCallback } from 'react';
import {
  MessageCircle, Hash, Bell, LogOut, Plus,
  Wifi, WifiOff, MessageSquare
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Room, DMUser, ChatView } from '../types';
import api from '../api';
import RoomChat from '../components/RoomChat';
import DMChat from '../components/DMChat';
import RoomsBrowser from '../components/RoomsBrowser';
import NewDMModal from '../components/NewDMModal';

type Tab = 'rooms' | 'dms';

export default function Home() {
  const { user, logout } = useAuth();
  const { connected, unreadCount, notifications, markNotificationsRead } = useSocket();
  const [tab, setTab] = useState<Tab>('rooms');
  const [myRooms, setMyRooms] = useState<Room[]>([]);
  const [dmList, setDmList] = useState<DMUser[]>([]);
  const [activeView, setActiveView] = useState<ChatView | { type: 'browser' } | null>(null);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showNewDM, setShowNewDM] = useState(false);

  const fetchMyRooms = useCallback(() => {
    api.get('/rooms/my').then(r => setMyRooms(r.data));
  }, []);

  const fetchDMs = useCallback(() => {
    api.get('/messages/dm-list').then(r => setDmList(r.data));
  }, []);

  useEffect(() => {
    fetchMyRooms();
    fetchDMs();
  }, [fetchMyRooms, fetchDMs]);

  const handleJoinRoom = (roomId: string, roomName: string) => {
    setActiveView({ type: 'room', id: roomId, name: roomName });
    setTab('rooms');
    fetchMyRooms();
  };

  const handleOpenDM = (userId: string, username: string) => {
    setActiveView({ type: 'dm', id: userId, username });
    setTab('dms');
    setTimeout(fetchDMs, 500);
  };

  const handleLogout = async () => {
    await logout();
  };

  const initials = user?.username.slice(0, 2).toUpperCase() || '??';

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <MessageCircle size={20} color="var(--accent)" />
          <span className="sidebar-logo">ChatApp</span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className={`conn-badge ${connected ? 'online' : 'offline'}`}>
              {connected ? <Wifi size={10} /> : <WifiOff size={10} />}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="sidebar-tabs">
          <button
            className={`sidebar-tab ${tab === 'rooms' ? 'active' : ''}`}
            onClick={() => setTab('rooms')}
          >Rooms</button>
          <button
            className={`sidebar-tab ${tab === 'dms' ? 'active' : ''}`}
            onClick={() => setTab('dms')}
          >
            DMs
            {dmList.some(d => d.unread_count > 0) && (
              <span style={{ marginLeft: 4, width: 6, height: 6, borderRadius: '50%', background: 'var(--red)', display: 'inline-block' }} />
            )}
          </button>
        </div>

        <div className="sidebar-section">
          {tab === 'rooms' && (
            <>
              <div className="sidebar-section-label">Browse</div>
              <div
                className={`sidebar-item ${activeView?.type === 'browser' ? 'active' : ''}`}
                onClick={() => setActiveView({ type: 'browser' })}
              >
                <Hash size={14} />
                <span className="sidebar-item-name">All Rooms</span>
              </div>

              <div className="divider" />
              <div className="sidebar-section-label">My Rooms</div>
              {myRooms.map(room => (
                <div
                  key={room.id}
                  className={`sidebar-item ${activeView?.type === 'room' && activeView.id === room.id ? 'active' : ''}`}
                  onClick={() => setActiveView({ type: 'room', id: room.id, name: room.name })}
                >
                  <Hash size={14} />
                  <span className="sidebar-item-name">{room.name}</span>
                </div>
              ))}
              {myRooms.length === 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 10px' }}>
                  No rooms yet. Browse to join one.
                </div>
              )}
            </>
          )}

          {tab === 'dms' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px 4px' }}>
                <div className="sidebar-section-label" style={{ padding: 0 }}>Direct Messages</div>
                <button className="icon-btn" onClick={() => setShowNewDM(true)} title="New DM">
                  <Plus size={14} />
                </button>
              </div>
              {dmList.map(dm => (
                <div
                  key={dm.id}
                  className={`sidebar-item ${activeView?.type === 'dm' && activeView.id === dm.id ? 'active' : ''}`}
                  onClick={() => handleOpenDM(dm.id, dm.username)}
                >
                  <div className="avatar avatar-sm">
                    {dm.avatar_url ? <img src={dm.avatar_url} alt={dm.username} /> : dm.username.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="sidebar-item-name">{dm.username}</span>
                  {dm.unread_count > 0 && (
                    <span className="sidebar-item-badge">{dm.unread_count}</span>
                  )}
                </div>
              ))}
              {dmList.length === 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 10px' }}>
                  No messages yet. Start a conversation.
                </div>
              )}
              <div
                className="sidebar-item"
                onClick={() => setShowNewDM(true)}
                style={{ marginTop: 4, borderStyle: 'dashed' }}
              >
                <Plus size={14} />
                <span className="sidebar-item-name">New Message</span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="avatar" style={{ cursor: 'default' }}>{initials}</div>
          <div className="sidebar-footer-info">
            <div className="sidebar-footer-name">{user?.username}</div>
            <div className="sidebar-footer-status">● Online</div>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <div style={{ position: 'relative' }}>
              <button
                className="icon-btn"
                onClick={() => { setShowNotifs(s => !s); if (!showNotifs) markNotificationsRead(); }}
                title="Notifications"
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span style={{
                    position: 'absolute', top: -2, right: -2,
                    width: 14, height: 14, borderRadius: '50%',
                    background: 'var(--red)', color: 'white',
                    fontSize: 9, fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </button>

              {showNotifs && (
                <div className="notif-panel" style={{ bottom: '100%', top: 'auto', right: 0, marginBottom: 8 }}>
                  <div style={{ padding: '10px 16px 6px', fontWeight: 600, fontSize: 13, borderBottom: '1px solid var(--border)' }}>
                    Notifications
                  </div>
                  {notifications.length === 0 && (
                    <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                      No notifications
                    </div>
                  )}
                  {notifications.map(n => (
                    <div key={n.id} className={`notif-item ${!n.is_read ? 'unread' : ''}`}>
                      <div className="notif-item-content">{n.content}</div>
                      <div className="notif-item-time">
                        {new Date(n.created_at).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button className="icon-btn" onClick={handleLogout} title="Logout">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main area */}
      {!activeView && (
        <div className="splash">
          <MessageSquare size={48} color="var(--accent)" style={{ opacity: 0.5 }} />
          <div className="splash-title">Welcome to ChatApp</div>
          <div className="splash-sub">Join a room or start a DM to begin chatting</div>
          <button className="btn btn-primary" style={{ width: 'auto', marginTop: 8 }} onClick={() => setActiveView({ type: 'browser' })}>
            Browse Rooms
          </button>
        </div>
      )}

      {activeView?.type === 'browser' && (
        <RoomsBrowser onJoinRoom={handleJoinRoom} />
      )}

      {activeView?.type === 'room' && (
        <RoomChat key={activeView.id} roomId={activeView.id} roomName={activeView.name} />
      )}

      {activeView?.type === 'dm' && (
        <DMChat key={activeView.id} userId={activeView.id} username={activeView.username} />
      )}

      {showNewDM && (
        <NewDMModal
          onSelect={handleOpenDM}
          onClose={() => setShowNewDM(false)}
        />
      )}
    </div>
  );
}
