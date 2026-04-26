import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Bot, Users, User, X, Shield, ToggleLeft, ToggleRight, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';

function ContactRow({ chatId, type, whitelist, onRemove, onConfigChange }) {
  const config = whitelist?.contacts?.[chatId] || {};
  const [expanded, setExpanded] = useState(false);
  const [promptText, setPromptText] = useState(config.customPrompt || '');
  const label = chatId.replace('@c.us', '').replace('@g.us', '');

  return (
    <div className="bg-surface-2 border border-surface-3 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 p-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${type === 'group' ? 'bg-purple-900/40' : 'bg-blue-900/40'}`}>
          {type === 'group' ? <Users className="w-4 h-4 text-purple-400" /> : <User className="w-4 h-4 text-blue-400" />}
        </div>
        <span className="flex-1 text-sm text-white font-mono">{label}</span>
        <button onClick={() => setExpanded(e => !e)} className="p-1 text-slate-500 hover:text-white transition-colors">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        <button onClick={() => onRemove(chatId)} className="p-1 text-slate-500 hover:text-red-400 transition-colors">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {expanded && (
        <div className="px-3 pb-3 border-t border-surface-3 pt-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-accent-purple" />
              <span className="text-xs text-slate-300">Auto-reply</span>
            </div>
            <button onClick={() => onConfigChange(chatId, { ...config, autoReply: config.autoReply === false ? true : false })}>
              {config.autoReply === false
                ? <ToggleLeft className="w-6 h-6 text-slate-500" />
                : <ToggleRight className="w-6 h-6 text-accent-green" />}
            </button>
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Custom AI prompt (optional)</label>
            <textarea
              rows={2}
              value={promptText}
              onChange={e => setPromptText(e.target.value)}
              onBlur={() => onConfigChange(chatId, { ...config, customPrompt: promptText })}
              placeholder="e.g. Reply in Tamil language. Keep it casual."
              className="w-full bg-surface-1 border border-surface-3 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-accent-green/50 resize-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function Settings({ whitelist, onClose, onToggleGlobal, onAdd, onRemove, onConfigChange }) {
  const [tab, setTab] = useState('contacts');
  const [addInput, setAddInput] = useState('');
  const [addType, setAddType] = useState('personal');
  const [addError, setAddError] = useState('');
  const [saved, setSaved] = useState(false);
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState('');

  const fetchGroups = async () => {
    setLoadingGroups(true);
    try {
      const res = await fetch('/api/groups');
      const data = await res.json();
      if (Array.isArray(data)) setGroups(data);
    } catch {}
    setLoadingGroups(false);
  };

  useEffect(() => {
    if (addType === 'group') fetchGroups();
    else { setGroups([]); setSelectedGroup(''); }
  }, [addType]);

  const handleAdd = () => {
    if (addType === 'group') {
      if (!selectedGroup) return;
      onAdd(selectedGroup, 'group', (err) => {
        if (err) setAddError(err);
        else { setSelectedGroup(''); setAddError(''); }
      });
    } else {
      const val = addInput.trim();
      if (!val) return;
      const chatId = val.endsWith('@c.us') ? val : `${val.replace(/\D/g, '')}@c.us`;
      onAdd(chatId, 'personal', (err) => {
        if (err) setAddError(err);
        else { setAddInput(''); setAddError(''); }
      });
    }
  };

  const personal = whitelist?.personal || [];
  const whitelistedGroups = whitelist?.groups || [];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface-1 border border-surface-3 rounded-2xl w-full max-w-lg shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-surface-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-accent-green" />
            <h2 className="font-semibold text-white">Settings & Whitelist</h2>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-surface-3 rounded-lg text-slate-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-surface-3">
          {['contacts', 'governance'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-3 text-sm font-medium capitalize transition-colors ${tab === t ? 'text-accent-green border-b-2 border-accent-green' : 'text-slate-500 hover:text-slate-300'}`}>
              {t}
            </button>
          ))}
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto">
          {tab === 'contacts' && (
            <div className="space-y-4">
              {/* Global toggle */}
              <div className="flex items-center justify-between p-3 bg-surface-2 border border-surface-3 rounded-xl">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-accent-purple" />
                  <span className="text-sm text-white">Global Auto-Reply</span>
                </div>
                <button onClick={onToggleGlobal}>
                  {whitelist?.autoReplyEnabled
                    ? <ToggleRight className="w-7 h-7 text-accent-green" />
                    : <ToggleLeft className="w-7 h-7 text-slate-500" />}
                </button>
              </div>

              {/* Add contact */}
              <div className="space-y-2">
                <label className="text-xs text-slate-400 font-medium uppercase tracking-wider">Add to Whitelist</label>
                <div className="flex gap-2">
                  <select
                    value={addType}
                    onChange={e => setAddType(e.target.value)}
                    className="bg-surface-2 border border-surface-3 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none"
                  >
                    <option value="personal">Personal</option>
                    <option value="group">Group</option>
                  </select>

                  {addType === 'group' ? (
                    <div className="flex-1 flex gap-2">
                      <select
                        value={selectedGroup}
                        onChange={e => setSelectedGroup(e.target.value)}
                        className="flex-1 bg-surface-2 border border-surface-3 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-accent-green/50"
                      >
                        <option value="">{loadingGroups ? 'Loading groups...' : '— Select a group —'}</option>
                        {groups.map(g => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                      <button onClick={fetchGroups} title="Refresh" className="px-2 py-2 bg-surface-2 border border-surface-3 rounded-lg text-slate-400 hover:text-white transition-colors">
                        <RefreshCw className={`w-4 h-4 ${loadingGroups ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={addInput}
                      onChange={e => setAddInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAdd()}
                      placeholder="+91XXXXXXXXXX"
                      className="flex-1 bg-surface-2 border border-surface-3 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-accent-green/50"
                    />
                  )}

                  <button onClick={handleAdd} className="px-3 py-2 bg-accent-green hover:bg-green-400 text-black rounded-lg transition-colors">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {addError && <p className="text-xs text-red-400">{addError}</p>}
                <p className="text-xs text-slate-600">
                  Limits: {personal.length}/20 personal · {whitelistedGroups.length}/2 groups
                </p>
              </div>

              {/* Lists */}
              {personal.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs text-slate-500 uppercase tracking-wider">Personal Contacts</label>
                  {personal.map(id => (
                    <ContactRow key={id} chatId={id} type="personal" whitelist={whitelist} onRemove={onRemove} onConfigChange={onConfigChange} />
                  ))}
                </div>
              )}
              {whitelistedGroups.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs text-slate-500 uppercase tracking-wider">Groups</label>
                  {whitelistedGroups.map(id => (
                    <ContactRow key={id} chatId={id} type="group" whitelist={whitelist} onRemove={onRemove} onConfigChange={onConfigChange} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'governance' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">These rules are enforced at runtime and cannot be bypassed.</p>
              {[
                { label: 'Min delay between messages', value: '5 seconds' },
                { label: 'Max auto-replies per contact/day', value: '10' },
                { label: 'Max messages per hour', value: '20' },
                { label: 'Max messages per day', value: '50' },
                { label: 'Max personal contacts', value: '20' },
                { label: 'Max groups', value: '2' },
                { label: 'Groups: auto-reply trigger', value: '@mention only' },
                { label: 'Cold outreach to strangers', value: 'Blocked' },
                { label: 'Broadcast / bulk messages', value: 'Blocked' },
                { label: 'AI reply if Claude unreachable', value: 'Skipped (safe)' },
              ].map(r => (
                <div key={r.label} className="flex justify-between items-center py-2 border-b border-surface-3">
                  <span className="text-sm text-slate-300">{r.label}</span>
                  <span className="text-sm font-mono text-accent-green">{r.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-surface-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-accent-green hover:bg-green-400 text-black font-semibold rounded-xl transition-all duration-200 hover:scale-105 text-sm"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
}
