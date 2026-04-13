import { useState } from 'react';
import { Lock, Loader2, XCircle } from 'lucide-react';

interface Props {
  onAuthenticated: (password: string) => void;
}

export default function PasswordGate({ onAuthenticated }: Props) {
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting'>('idle');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setStatus('connecting');
    setError(false);
    onAuthenticated(password.trim());
  };

  return (
    <div className="min-h-screen bg-[#070b14] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold uppercase tracking-[6px] text-[#00f3ff] font-mono">OmniHome</h1>
          <p className="text-[10px] text-[#5a7a9a] uppercase tracking-[4px] mt-2">Cloud Remote Access</p>
        </div>

        {/* Password Card */}
        <form onSubmit={handleSubmit} className="bg-black/40 border border-[#00f3ff20] rounded-2xl p-8 backdrop-blur-md">
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 rounded-full bg-[#00f3ff10] border border-[#00f3ff30] flex items-center justify-center">
              <Lock size={28} className="text-[#00f3ff]" />
            </div>
          </div>

          <label className="text-[10px] uppercase tracking-widest text-[#5a7a9a] block mb-2">Access Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(false); }}
            placeholder="Enter relay password"
            autoFocus
            disabled={status === 'connecting'}
            className="w-full bg-[#00f3ff08] border border-[#00f3ff30] text-white text-base px-4 py-3 rounded-lg focus:outline-none focus:border-[#00f3ff] font-mono tracking-wider mb-4 disabled:opacity-50"
          />

          {error && (
            <div className="flex items-center gap-2 mb-4 p-3 bg-[#ff335510] border border-[#ff335530] rounded-lg">
              <XCircle size={16} className="text-[#ff3355] shrink-0" />
              <span className="text-[11px] text-[#ff3355]">Authentication failed. Check password.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={status === 'connecting' || !password.trim()}
            className="w-full py-3 rounded-lg bg-[#00f3ff] text-black font-bold uppercase tracking-widest text-sm hover:bg-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {status === 'connecting' ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Connecting...
              </>
            ) : (
              'Connect'
            )}
          </button>
        </form>

        <p className="text-center text-[9px] text-[#5a7a9a30] uppercase tracking-widest mt-6">Secured WebSocket Relay</p>
      </div>
    </div>
  );
}
