import React from 'react';
import { BarChart2 } from 'lucide-react';

export default function StatsBar({ stats }) {
  if (!stats) return null;

  const hourPct = Math.round((stats.hourly.used / stats.hourly.limit) * 100);
  const dayPct = Math.round((stats.daily.used / stats.daily.limit) * 100);

  return (
    <div className="px-4 py-2 border-t border-surface-3 bg-surface-1 flex items-center gap-4">
      <BarChart2 className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
      <div className="flex gap-4 text-xs text-slate-500">
        <span>
          Hourly: <span className={hourPct > 80 ? 'text-yellow-400' : 'text-slate-400'}>{stats.hourly.used}/{stats.hourly.limit}</span>
        </span>
        <span>
          Daily: <span className={dayPct > 80 ? 'text-yellow-400' : 'text-slate-400'}>{stats.daily.used}/{stats.daily.limit}</span>
        </span>
      </div>
      <div className="flex-1 flex gap-2">
        <div className="flex-1 h-1 bg-surface-3 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${hourPct > 80 ? 'bg-yellow-400' : 'bg-accent-green'}`} style={{ width: `${hourPct}%` }} />
        </div>
      </div>
    </div>
  );
}
