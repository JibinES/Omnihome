import { useState } from 'react';
import { useSensorStore } from '../store/useSensorStore';
import LeftPanel from './LeftPanel';
import RightPanel from './RightPanel';

export default function DashboardOverlay() {
  const [ip, setIp] = useState('192.168.31.254');
  const connectToHome = useSensorStore((s) => s.connectToHome);
  const disconnect = useSensorStore((s) => s.disconnect);
  const isConnected = useSensorStore((s) => s.isConnected);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col">
      {/* Top Header */}
      <header className="flex flex-col items-center justify-center pt-6 pb-2">
        <div className="text-center mb-4">
          <h1
            className="text-2xl font-bold tracking-[6px] uppercase"
            style={{
              fontFamily: "'Orbitron', sans-serif",
              color: '#00f3ff',
              textShadow: '0 0 20px rgba(0, 243, 255, 0.5), 0 0 40px rgba(0, 243, 255, 0.2)',
            }}
          >
            OmniHome
          </h1>
          <p
            className="text-[10px] tracking-[4px] uppercase mt-1"
            style={{ color: '#5a7a9a' }}
          >
            Holographic Command Center
          </p>
        </div>

        {/* Connection Manager */}
        <div className="pointer-events-auto flex items-center justify-center gap-3 backdrop-blur-md bg-black/40 px-5 py-2 rounded-full border border-[#00f3ff30]">
          <input 
            type="text" 
            value={ip} 
            onChange={(e) => setIp(e.target.value)}
            disabled={isConnected}
            className="bg-transparent text-[#00f3ff] text-sm font-mono outline-none w-36 border-b border-[#00f3ff20] focus:border-[#00f3ff] px-1 pb-0.5 text-center"
            placeholder="ESP32 IP Address"
          />
          <button 
            onClick={() => isConnected ? disconnect() : connectToHome(ip)}
            className={`text-[10px] tracking-widest uppercase px-4 py-1.5 rounded-full border ${
              isConnected ? 'border-[#ff3355] text-[#ff3355] hover:bg-[#ff335520]' : 'border-[#00ff88] text-[#00ff88] hover:bg-[#00ff8820]'
            } transition-colors`}
          >
            {isConnected ? 'Disconnect' : 'Connect'}
          </button>
          
          <div className="flex items-center gap-1.5 ml-2 border-l border-[#5a7a9a40] pl-4">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-[#00ff88] animate-pulse-glow' : 'bg-[#ff3355]'}`} />
            <span className={`text-[9px] uppercase tracking-wider font-bold ${isConnected ? 'text-[#00ff88]' : 'text-[#ff3355]'}`}>
              {isConnected ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>
      </header>

      {/* Side Panels */}
      <div className="flex justify-between items-start px-6 pt-4 flex-1 h-[calc(100vh-140px)]">
        <div className="pointer-events-auto">
          <LeftPanel />
        </div>

        {/* Center spacer — keeps 3D visible */}
        <div className="flex-1" />

        <div className="pointer-events-auto">
          <RightPanel />
        </div>
      </div>

      {/* Bottom Scan Line */}
      <div
        className="fixed bottom-0 left-0 right-0 h-px"
        style={{
          background: 'linear-gradient(90deg, transparent, #00f3ff40, transparent)',
        }}
      />
    </div>
  );
}
