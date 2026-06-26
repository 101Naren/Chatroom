import { File, Download } from 'lucide-react';
import { format } from 'date-fns';
import { Message } from '../types';

interface Props {
  message: Message;
  isOwn: boolean;
  showSender: boolean;
}

function getInitials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

export default function MessageBubble({ message, isOwn, showSender }: Props) {
  const time = format(new Date(message.created_at), 'HH:mm');

  return (
    <div className={`msg-group ${isOwn ? 'own' : ''}`}>
      {!isOwn && (
        <div className="avatar avatar-sm" style={{ marginTop: 2 }}>
          {message.sender_avatar
            ? <img src={message.sender_avatar} alt={message.sender_name} />
            : getInitials(message.sender_name)}
        </div>
      )}

      <div className="msg-content">
        {showSender && !isOwn && (
          <span className="msg-sender">{message.sender_name}</span>
        )}

        {message.message_type === 'text' && (
          <div className="msg-bubble">{message.content}</div>
        )}

        {message.message_type === 'image' && message.file_url && (
          <div className="msg-image">
            <img
              src={message.file_url}
              alt={message.file_name || 'Image'}
              onClick={() => window.open(message.file_url!, '_blank')}
            />
          </div>
        )}

        {message.message_type === 'file' && message.file_url && (
          <a
            className="msg-file"
            href={message.file_url}
            target="_blank"
            rel="noopener noreferrer"
            download={message.file_name}
          >
            <File size={18} color="var(--accent)" />
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>
              {message.file_name || 'File'}
            </span>
            <Download size={14} />
          </a>
        )}

        <span className="msg-time">{time}</span>
      </div>
    </div>
  );
}
