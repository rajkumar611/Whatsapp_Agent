import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Users, Shield, RefreshCw, Mic, MicOff, Radio } from 'lucide-react';

const AUTO_SEND_TIMEOUT_MS = 5000;
const MAX_RECORDING_MS = 30000;

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function Message({ msg }) {
  const isOut = msg.fromMe;
  const isAuto = msg.sender?.includes('Auto');

  return (
    <div className={`flex ${isOut ? 'justify-end' : 'justify-start'} mb-2 animate-fade-in`}>
      <div className={`max-w-[70%] px-3 py-2 ${isOut ? (isAuto ? 'message-bubble-auto' : 'message-bubble-out') : 'message-bubble-in'}`}>
        {!isOut && msg.sender && (
          <p className="text-xs text-accent-green font-medium mb-1">{msg.sender}</p>
        )}
        <p className="text-sm text-slate-100 leading-relaxed">{msg.body}</p>
        <div className="flex items-center justify-end gap-1 mt-1">
          {isAuto && <Bot className="w-3 h-3 text-purple-400" title="Auto-reply by AI" />}
          <span className="text-xs text-slate-500">{formatTime(msg.timestamp)}</span>
        </div>
      </div>
    </div>
  );
}

export default function ChatView({ chat, onSend, blocked }) {
  const [input, setInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [listening, setListening] = useState(false);
  const [wakeMode, setWakeMode] = useState(false);
  const recognitionRef = useRef(null);
  const wakeRef = useRef(null);
  const wakeModeRef = useRef(false);
  const bottomRef = useRef(null);

  const handleRefresh = async () => {
    if (!chat) return;
    setRefreshing(true);
    await fetch(`/api/refresh-chat/${encodeURIComponent(chat.id)}`, { method: 'POST' });
    setRefreshing(false);
  };

  const autoSendTimerRef = useRef(null);
  const maxDurationTimerRef = useRef(null);
  const inputRef = useRef('');
  const wakeTriggeredRef = useRef(false);
  const chatIdRef = useRef(chat?.id);
  const onSendRef = useRef(onSend);
  useEffect(() => { chatIdRef.current = chat?.id; }, [chat?.id]);
  useEffect(() => { onSendRef.current = onSend; }, [onSend]);

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  // Store functions in refs so they can reference each other without stale closures
  const startWakeWordRef = useRef(null);
  const startRecordingRef = useRef(null);

  startRecordingRef.current = () => {
    if (!SR) return;
    wakeRef.current?.stop();

    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    recognitionRef.current = rec;

    rec.onresult = (e) => {
      const transcript = Array.from(e.results).map(r => r[0].transcript).join('');
      inputRef.current = transcript;
      setInput(transcript);

      if (/\bsend\b\s*$/i.test(transcript)) {
        const clean = transcript.replace(/\bsend\b\s*$/i, '').trim();
        rec.stop();
        clearTimeout(autoSendTimerRef.current);
        setListening(false);
        if (clean) { onSendRef.current(chatIdRef.current, clean); setInput(''); inputRef.current = ''; }
        return;
      }

      clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = setTimeout(() => {
        rec.stop();
        setListening(false);
        const clean = inputRef.current.trim();
        if (clean) { onSendRef.current(chatIdRef.current, clean); setInput(''); inputRef.current = ''; }
      }, AUTO_SEND_TIMEOUT_MS);
    };

    rec.onend = () => { setListening(false); clearTimeout(maxDurationTimerRef.current); if (wakeModeRef.current) startWakeWordRef.current(); };
    rec.onerror = () => { setListening(false); clearTimeout(autoSendTimerRef.current); clearTimeout(maxDurationTimerRef.current); if (wakeModeRef.current) startWakeWordRef.current(); };

    rec.start();
    setListening(true);
    maxDurationTimerRef.current = setTimeout(() => rec.stop(), MAX_RECORDING_MS);
  };

  startWakeWordRef.current = () => {
    if (!SR || !wakeModeRef.current) return;
    const wake = new SR();
    wake.lang = 'en-US';
    wake.interimResults = false;
    wake.continuous = false;
    wakeRef.current = wake;

    wake.onresult = (e) => {
      const heard = Array.from(e.results).map(r => r[0].transcript).join('').toLowerCase();
      if (heard.includes('listen')) {
        wakeTriggeredRef.current = true;
        wake.stop();
        setTimeout(() => startRecordingRef.current(), 200);
      }
    };
    wake.onend = () => {
      if (wakeModeRef.current && !wakeTriggeredRef.current) setTimeout(() => startWakeWordRef.current(), 300);
      wakeTriggeredRef.current = false;
    };
    wake.onerror = () => { wakeTriggeredRef.current = false; if (wakeModeRef.current) setTimeout(() => startWakeWordRef.current(), 1000); };

    try { wake.start(); } catch {}
  };

  const toggleWakeMode = () => {
    if (!SR) { alert('Speech recognition not supported. Use Chrome or Edge.'); return; }
    const next = !wakeMode;
    wakeModeRef.current = next;
    setWakeMode(next);
    if (next) startWakeWordRef.current();
    else { wakeRef.current?.stop(); recognitionRef.current?.stop(); clearTimeout(autoSendTimerRef.current); setListening(false); }
  };

  const toggleMic = () => {
    if (!SR) { alert('Speech recognition not supported. Use Chrome or Edge.'); return; }
    if (listening) { recognitionRef.current?.stop(); clearTimeout(autoSendTimerRef.current); setListening(false); }
    else startRecordingRef.current();
  };

  useEffect(() => () => {
    wakeModeRef.current = false;
    wakeRef.current?.stop();
    recognitionRef.current?.stop();
    clearTimeout(autoSendTimerRef.current);
    clearTimeout(maxDurationTimerRef.current);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat?.messages?.length]);

  if (!chat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-3">
        <div className="w-16 h-16 rounded-2xl bg-surface-2 flex items-center justify-center">
          <span className="text-3xl">💬</span>
        </div>
        <p className="text-sm">Select a chat to start messaging</p>
      </div>
    );
  }

  const handleSend = () => {
    if (!input.trim()) return;
    onSend(chat.id, input.trim());
    setInput('');
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Chat header */}
      <div className="px-6 py-4 border-b border-surface-3 bg-surface-1 flex items-center gap-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${chat.type === 'group' ? 'bg-accent-purple/20' : 'bg-accent-blue/20'}`}>
          {chat.type === 'group' ? <Users className="w-5 h-5 text-purple-400" /> : <User className="w-5 h-5 text-blue-400" />}
        </div>
        <div>
          <h2 className="font-semibold text-white">{chat.name}</h2>
          <p className="text-xs text-slate-500">{chat.type === 'group' ? 'Group • @mention to trigger AI' : 'Personal contact'}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={handleRefresh} disabled={refreshing} title="Refresh messages" className="p-1.5 hover:bg-surface-3 rounded-lg text-slate-400 hover:text-white transition-colors disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={toggleWakeMode}
            title={wakeMode ? 'Wake word ON — say "listen" to record' : 'Enable wake word mode'}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs transition-colors ${wakeMode ? 'bg-accent-green/20 text-accent-green' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <Radio className={`w-3.5 h-3.5 ${wakeMode ? 'animate-pulse' : ''}`} />
            {wakeMode ? 'Listening for "listen"' : 'Wake word'}
          </button>
          <Shield className="w-4 h-4 text-accent-green" title="Governance protected" />
          <span className="text-xs text-slate-500">Governed</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {(!chat.messages || chat.messages.length === 0) && (
          <div className="text-center text-slate-600 text-sm mt-8">No messages yet</div>
        )}
        {chat.messages?.map((msg, i) => <Message key={msg.id || i} msg={msg} />)}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-surface-3 bg-surface-1">
        {blocked && (
          <div className="mb-2 px-3 py-1.5 bg-red-900/30 border border-red-800/50 rounded-lg text-xs text-red-400 flex items-center gap-2">
            <Shield className="w-3 h-3" /> {blocked}
          </div>
        )}
        <div className="flex gap-3 items-end">
          <textarea
            rows={1}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder={listening ? 'Listening...' : 'Type a message... (Enter to send)'}
            className={`flex-1 bg-surface-2 border rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none max-h-32 ${listening ? 'border-red-500/70 focus:border-red-500' : 'border-surface-3 focus:border-accent-green/50'}`}
            style={{ minHeight: '44px' }}
          />
          <button
            onClick={toggleMic}
            title={listening ? 'Stop recording' : 'Voice input'}
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 flex-shrink-0 ${listening ? 'bg-red-500 hover:bg-red-400 text-white animate-pulse' : 'bg-surface-2 border border-surface-3 text-slate-400 hover:text-white hover:border-slate-500'}`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="w-11 h-11 bg-accent-green hover:bg-green-400 disabled:bg-surface-3 disabled:text-slate-600 text-black rounded-xl flex items-center justify-center transition-all duration-200 hover:scale-105 disabled:scale-100 flex-shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
