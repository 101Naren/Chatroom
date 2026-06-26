import { useState, useRef, useCallback, KeyboardEvent } from 'react';
import { Send, Paperclip, X } from 'lucide-react';
import api from '../api';
import { Message } from '../types';

interface Props {
  onSendText: (content: string) => void;
  onFileSent: (msg: Message) => void;
  onTypingStart: () => void;
  onTypingStop: () => void;
  roomId?: string;
  receiverId?: string;
  disabled?: boolean;
}

export default function ChatInput({
  onSendText, onFileSent, onTypingStart, onTypingStop,
  roomId, receiverId, disabled
}: Props) {
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTyping = useRef(false);

  const handleTextChange = (val: string) => {
    setText(val);
    if (!isTyping.current) {
      isTyping.current = true;
      onTypingStart();
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      isTyping.current = false;
      onTypingStop();
    }, 1500);
  };

  const handleSend = useCallback(() => {
    const t = text.trim();
    if (!t && !selectedFile) return;

    if (selectedFile) {
      handleFileUpload(selectedFile);
      setSelectedFile(null);
      setText('');
      return;
    }

    if (t) {
      onSendText(t);
      setText('');
      if (isTyping.current) {
        isTyping.current = false;
        onTypingStop();
      }
    }
  }, [text, selectedFile, onSendText, onTypingStop]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
    e.target.value = '';
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (roomId) fd.append('roomId', roomId);
      if (receiverId) fd.append('receiverId', receiverId);
      const r = await api.post('/upload', fd);
      onFileSent(r.data);
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="chat-input-area">
      {selectedFile && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, padding: '6px 12px', background: 'var(--surface)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
          <Paperclip size={14} color="var(--accent)" />
          <span style={{ flex: 1, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedFile.name}</span>
          <button className="icon-btn" onClick={() => setSelectedFile(null)}><X size={14} /></button>
        </div>
      )}

      <div className="chat-input-row">
        <input
          type="file"
          ref={fileRef}
          onChange={handleFileChange}
          style={{ display: 'none' }}
          accept="image/*,application/pdf,text/plain,.doc,.docx,video/mp4,audio/mpeg"
        />

        <button
          className="icon-btn"
          onClick={() => fileRef.current?.click()}
          title="Attach file"
          disabled={disabled || uploading}
        >
          <Paperclip size={18} />
        </button>

        <textarea
          className="chat-input"
          placeholder={disabled ? 'Select a conversation...' : 'Type a message... (Enter to send)'}
          value={text}
          onChange={e => handleTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || uploading}
          rows={1}
          style={{ overflowY: text.split('\n').length > 3 ? 'auto' : 'hidden' }}
        />

        <button
          className="send-btn"
          onClick={handleSend}
          disabled={disabled || uploading || (!text.trim() && !selectedFile)}
          title="Send"
        >
          {uploading ? (
            <span style={{ fontSize: 12, padding: '0 4px' }}>...</span>
          ) : (
            <Send size={16} />
          )}
        </button>
      </div>
    </div>
  );
}
