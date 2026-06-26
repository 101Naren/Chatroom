export interface User {
  id: string;
  username: string;
  email: string;
  avatar_url: string | null;
  bio: string | null;
  is_online: boolean;
  last_seen?: string;
}

export interface Room {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  creator_name: string;
  member_count: number;
  is_member: boolean | number;
  created_at: string;
  last_message_at?: string;
}

export interface Message {
  id: string;
  room_id?: string | null;
  sender_id: string;
  sender_name: string;
  sender_avatar?: string | null;
  receiver_id?: string | null;
  content?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  file_type?: string | null;
  message_type: 'text' | 'image' | 'file';
  is_read: boolean;
  created_at: string;
}

export interface DMUser extends User {
  unread_count: number;
  last_message?: string;
  last_message_at?: string;
}

export interface AppNotification {
  id: string;
  type: 'message' | 'room_invite' | 'mention';
  content: string;
  from_user_id?: string;
  from_username?: string;
  room_id?: string;
  is_read: boolean;
  created_at: string;
}

export type ChatView =
  | { type: 'room'; id: string; name: string }
  | { type: 'dm'; id: string; username: string };
