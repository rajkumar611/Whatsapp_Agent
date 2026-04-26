import React, { useState, useEffect } from 'react';
import { useSocket } from './hooks/useSocket';
import QRScreen from './components/QRScreen';
import Sidebar from './components/Sidebar';
import ChatView from './components/ChatView';
import Settings from './components/Settings';
import StatsBar from './components/StatsBar';

export default function App() {
  const { status, chats, stats, whitelist, markRead } = useSocket();
  const [selectedChat, setSelectedChat] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [sendError, setSendError] = useState('');
  const [connectionInfo, setConnectionInfo] = useState(null);

  useEffect(() => {
    if (status.status === 'connected') {
      setConnectionInfo({ number: status.number, name: status.name });
    }
  }, [status]);

  // Sync selected chat with live data
  useEffect(() => {
    if (selectedChat) {
      const updated = chats.find(c => c.id === selectedChat.id);
      if (updated) setSelectedChat(updated);
    }
  }, [chats]);

  // Poll active chat every 3s to catch messages the socket event misses
  useEffect(() => {
    if (!selectedChat || status.status !== 'connected') return;
    const interval = setInterval(async () => {
      await fetch(`/api/refresh-chat/${encodeURIComponent(selectedChat.id)}`, { method: 'POST' });
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedChat?.id, status.status]);

  const handleConnect = async () => {
    await fetch('/api/connect', { method: 'POST' }).catch(() => {});
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect your WhatsApp? Session will be wiped.')) return;
    await fetch('/api/disconnect', { method: 'POST' }).catch(() => {});
    setConnectionInfo(null);
    setSelectedChat(null);
  };

  const handleSend = async (chatId, message) => {
    setSendError('');
    try {
      const res = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, message }),
      });
      const data = await res.json();
      if (!data.ok) setSendError(data.reason);
    } catch {
      setSendError('Network error — check backend');
    }
  };

  const handleAdd = async (chatId, type, cb) => {
    try {
      const res = await fetch('/api/whitelist/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, type }),
      });
      const data = await res.json();
      if (!data.ok) cb(data.reason);
      else cb(null);
    } catch {
      cb('Network error');
    }
  };

  const handleRemove = async (chatId) => {
    await fetch('/api/whitelist/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId }),
    }).catch(() => {});
  };

  const handleConfigChange = async (chatId, config) => {
    await fetch('/api/whitelist/contact-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId, ...config }),
    }).catch(() => {});
  };

  const handleToggleGlobal = async () => {
    await fetch('/api/whitelist/toggle-global', { method: 'POST' }).catch(() => {});
  };

  const isConnected = status.status === 'connected';

  return (
    <div className="h-screen flex flex-col bg-surface-0">
      {!isConnected ? (
        <QRScreen status={status} onConnect={handleConnect} />
      ) : (
        <>
          <div className="flex flex-1 overflow-hidden">
            <Sidebar
              chats={chats}
              selectedChat={selectedChat}
              onSelectChat={chat => { setSelectedChat(chat); setSendError(''); markRead(chat.id); }}
              whitelist={whitelist}
              connectionInfo={connectionInfo}
              onDisconnect={handleDisconnect}
              onSettings={() => setShowSettings(true)}
            />
            <div className="flex-1 flex flex-col overflow-hidden bg-surface-0">
              <ChatView
                chat={selectedChat}
                onSend={handleSend}
                blocked={sendError}
              />
              <StatsBar stats={stats} />
            </div>
          </div>

          {showSettings && (
            <Settings
              whitelist={whitelist}
              onClose={() => setShowSettings(false)}
              onToggleGlobal={handleToggleGlobal}
              onAdd={handleAdd}
              onRemove={handleRemove}
              onConfigChange={handleConfigChange}
            />
          )}
        </>
      )}
    </div>
  );
}
