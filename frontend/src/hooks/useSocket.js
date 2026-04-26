import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

export function useSocket() {
  const socketRef = useRef(null);
  const [status, setStatus] = useState({ status: 'disconnected' });
  const [chats, setChats] = useState([]);
  const [stats, setStats] = useState(null);
  const [whitelist, setWhitelist] = useState(null);

  useEffect(() => {
    socketRef.current = io('http://localhost:3001');
    const s = socketRef.current;

    s.on('status', setStatus);
    s.on('chats', setChats);
    s.on('stats', setStats);
    s.on('whitelist', setWhitelist);
    s.on('message', ({ chatId, message }) => {
      setChats(prev =>
        prev.map(c =>
          c.id === chatId
            ? { ...c, messages: [...(c.messages || []), message], unread: message.fromMe ? c.unread : (c.unread || 0) + 1 }
            : c
        )
      );
    });

    return () => s.disconnect();
  }, []);

  return { status, chats, stats, whitelist, socket: socketRef.current };
}
