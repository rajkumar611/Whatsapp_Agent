import React from 'react';
import { Smartphone, Wifi, WifiOff, Loader2 } from 'lucide-react';

export default function QRScreen({ status, onConnect }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-8 p-8">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-accent-green/20 flex items-center justify-center">
          <span className="text-2xl">💬</span>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">WhatsApp AI Agent</h1>
          <p className="text-sm text-slate-400">Powered by Claude</p>
        </div>
      </div>

      {/* Status card */}
      <div className="bg-surface-1 border border-surface-3 rounded-2xl p-8 max-w-sm w-full text-center shadow-xl">
        {status.status === 'disconnected' && (
          <>
            <WifiOff className="w-12 h-12 text-slate-500 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-white mb-2">Not Connected</h2>
            <p className="text-sm text-slate-400 mb-6">Connect your WhatsApp to start using the agent</p>
            <button
              onClick={onConnect}
              className="w-full bg-accent-green hover:bg-green-400 text-black font-semibold py-3 px-6 rounded-xl transition-all duration-200 hover:scale-105"
            >
              Connect WhatsApp
            </button>
          </>
        )}

        {status.status === 'connecting' && (
          <>
            <Loader2 className="w-12 h-12 text-accent-blue mx-auto mb-4 animate-spin" />
            <h2 className="text-lg font-semibold text-white mb-2">Authenticating...</h2>
            <p className="text-sm text-slate-400">Please wait while we verify your session</p>
          </>
        )}

        {status.status === 'qr' && status.qr && (
          <>
            <div className="flex items-center gap-2 justify-center mb-4">
              <Smartphone className="w-5 h-5 text-accent-green" />
              <h2 className="text-lg font-semibold text-white">Scan QR Code</h2>
            </div>
            <img
              src={status.qr}
              alt="WhatsApp QR Code"
              className="w-48 h-48 mx-auto rounded-xl border-4 border-white mb-4"
            />
            <ol className="text-xs text-slate-400 text-left space-y-1 mt-4">
              <li>1. Open WhatsApp on your phone</li>
              <li>2. Tap <strong className="text-slate-200">Settings → Linked Devices</strong></li>
              <li>3. Tap <strong className="text-slate-200">Link a Device</strong></li>
              <li>4. Scan this QR code</li>
            </ol>
          </>
        )}
      </div>

      {/* Info pills */}
      <div className="flex gap-3 flex-wrap justify-center">
        {['Whitelist protected', 'Rate limited', 'AI-powered replies', 'One-click logout'].map(f => (
          <span key={f} className="px-3 py-1 bg-surface-2 border border-surface-3 rounded-full text-xs text-slate-400">
            ✓ {f}
          </span>
        ))}
      </div>
    </div>
  );
}
