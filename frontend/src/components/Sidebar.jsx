import React, { useState } from 'react';
import { Users, User, Search, Bot, Settings, LogOut } from 'lucide-react';

function Avatar({ name, type }) {
  const initials = name?.slice(0, 2).toUpperCase() || '??';
  const bg = type === 'group' ? 'bg-accent-purple/30 text-purple-300' : 'bg-accent-blue/20 text-blue-300';
  return (
    <div className={`w-10 h-10 rounded-full ${bg} flex items-center justify-center text-sm font-bold flex-shrink-0`}>
      {type === 'group' ? <Users className="w-4 h-4" /> : initials}
    </div>
  );
}

export default function Sidebar({ chats, selectedChat, onSelectChat, whitelist, connectionInfo, onDisconnect, onSettings }) {
  const [search, setSearch] = useState('');

  const allowed = [...(whitelist?.personal || []), ...(whitelist?.groups || [])];
  const filtered = chats
    .filter(c => allowed.includes(c.id))
    .filter(c => c.name?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const aLast = a.messages?.[a.messages.length - 1]?.timestamp || 0;
      const bLast = b.messages?.[b.messages.length - 1]?.timestamp || 0;
      return bLast - aLast;
    });

  return (
    <div className="w-80 bg-surface-1 border-r border-surface-3 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-surface-3">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-accent-green animate-pulse-green" />
            <span className="text-sm font-semibold text-white truncate max-w-[140px]">
              {connectionInfo?.name || connectionInfo?.number || 'Connected'}
            </span>
          </div>
          <div className="flex gap-1">
            <button onClick={onSettings} className="p-1.5 rounded-lg hover:bg-surface-3 text-slate-400 hover:text-white transition-colors" title="Settings">
              <Settings className="w-4 h-4" />
            </button>
            <button onClick={onDisconnect} className="p-1.5 rounded-lg hover:bg-red-900/40 text-slate-400 hover:text-red-400 transition-colors" title="Disconnect">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search chats..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-surface-2 border border-surface-3 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-accent-green/50"
          />
        </div>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-sm">
            <p>No whitelisted chats yet.</p>
            <p className="mt-1 text-xs">Add contacts in Settings →</p>
          </div>
        ) : (
          filtered.map(chat => {
            const lastMsg = chat.messages?.[chat.messages.length - 1];
            const isSelected = selectedChat?.id === chat.id;
            const contactConfig = whitelist?.contacts?.[chat.id];
            const autoReplyOn = contactConfig?.autoReply !== false && whitelist?.autoReplyEnabled;

            return (
              <button
                key={chat.id}
                onClick={() => onSelectChat(chat)}
                className={`w-full p-3 flex gap-3 items-center hover:bg-surface-2 transition-colors text-left ${isSelected ? 'bg-surface-2 border-l-2 border-accent-green' : ''}`}
              >
                <Avatar name={chat.name} type={chat.type} />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center mb-0.5">
                    <span className="text-sm font-medium text-white truncate">{chat.name}</span>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {autoReplyOn && <Bot className="w-3 h-3 text-accent-purple" title="Auto-reply on" />}
                      {chat.unread > 0 && (
                        <span className="bg-accent-green text-black text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
                          {chat.unread}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {lastMsg ? (lastMsg.fromMe ? '↗ ' : '') + lastMsg.body : 'No messages yet'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Global auto-reply toggle */}
      <div className="p-3 border-t border-surface-3">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-accent-purple" />
            <span className="text-xs text-slate-400">Global Auto-Reply</span>
          </div>
          <span className={`text-xs font-medium ${whitelist?.autoReplyEnabled ? 'text-accent-green' : 'text-slate-500'}`}>
            {whitelist?.autoReplyEnabled ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>
    </div>
  );
}
