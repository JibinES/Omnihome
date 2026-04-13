import { useEffect, useRef } from 'react';
import { useSensorStore } from '../store/useSensorStore';
import { Activity, Lightbulb } from 'lucide-react';

export default function RightPanel() {
  const warmLeds = useSensorStore((s) => s.warmLeds);
  const whiteLeds = useSensorStore((s) => s.whiteLeds);
  const setAllLeds = useSensorStore((s) => s.setAllLeds);
  const setWarmLeds = useSensorStore((s) => s.setWarmLeds);
  const setWhiteLeds = useSensorStore((s) => s.setWhiteLeds);
  const toggleIndividualLed = useSensorStore((s) => s.toggleIndividualLed);
  const windowAngle = useSensorStore((s) => s.windowAngle);
  const setWindow = useSensorStore((s) => s.setWindow);
  const isConnected = useSensorStore((s) => s.isConnected);
  const systemLogs = useSensorStore((s) => s.systemLogs);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [systemLogs]);

  return (
    <div className="glass-panel p-6 w-[350px] flex flex-col gap-5">
      {/* Header */}
      <h2
        className="text-[11px] uppercase tracking-[3px] pb-2"
        style={{
          fontFamily: "'Orbitron', sans-serif",
          color: '#00f3ff',
          borderBottom: '1px solid rgba(0, 243, 255, 0.15)',
        }}
      >
        ◈ Command
      </h2>

      {/* Controls Container */}
      <div className={`flex flex-col gap-4 transition-opacity duration-300 ${!isConnected ? 'opacity-50 pointer-events-none' : ''}`}>
        {/* LED Control Panel */}
        <div className="bg-black/30 p-3 rounded-lg border border-[#00f3ff20]">
          <div className="flex justify-between items-center mb-3">
            <span className="text-[12px] uppercase tracking-wider text-[#5a7a9a] font-semibold">LED Matrix</span>
            <span className="text-[10px] uppercase tracking-widest text-[#00f3ff] opacity-50">8 Units</span>
          </div>
          
          {/* Master Toggles */}
          <div className="flex flex-col gap-3 mb-4">
             <button 
               onClick={() => setAllLeds(warmLeds.every(l => l) && whiteLeds.every(l => l) ? 0 : 1)}
               disabled={!isConnected}
               className={`w-full py-2.5 text-[11px] font-bold uppercase tracking-[3px] rounded-lg border transition-colors ${warmLeds.every(l => l) && whiteLeds.every(l => l) ? 'bg-[#00f3ff20] border-[#00f3ff] text-[#00f3ff]' : 'border-[#00f3ff40] text-[#5a7a9a] hover:bg-[#00f3ff10]'}`}
             >
               ALL {warmLeds.every(l => l) && whiteLeds.every(l => l) ? 'OFF' : 'ON'}
             </button>
             <button 
               onClick={() => setWarmLeds(warmLeds.every(l => l) ? 0 : 1)}
               disabled={!isConnected}
               className={`w-full py-2.5 text-[11px] font-bold uppercase tracking-[3px] rounded-lg border transition-colors ${warmLeds.every(l => l) ? 'bg-[#ffe06620] border-[#ffe066] text-[#ffe066]' : 'border-[#ffe06640] text-[#5a7a9a] hover:bg-[#ffe06610]'}`}
             >
               WARM
             </button>
             <button 
               onClick={() => setWhiteLeds(whiteLeds.every(l => l) ? 0 : 1)}
               disabled={!isConnected}
               className={`w-full py-2.5 text-[11px] font-bold uppercase tracking-[3px] rounded-lg border transition-colors ${whiteLeds.every(l => l) ? 'bg-[#ffffff20] border-[#ffffff] text-[#ffffff]' : 'border-[#ffffff40] text-[#5a7a9a] hover:bg-[#ffffff10]'}`}
             >
               WHITE
             </button>
          </div>

          {/* 4x2 Individual Grid */}
          <div className="grid grid-cols-4 gap-3">
            {warmLeds.map((state, i) => (
               <button
                  key={`w-${i}`}
                  onClick={() => toggleIndividualLed('warm', i)}
                  disabled={!isConnected}
                  className={`flex justify-center items-center py-3 rounded-lg border transition-all ${state === 1 ? 'border-[#ffe066] bg-[#ffe06620] shadow-[0_0_10px_rgba(255,224,102,0.3)]' : 'border-[#ffe06640] hover:bg-[#ffe06610]'}`}
               >
                  <Lightbulb size={16} color={state === 1 ? '#ffe066' : '#5a7a9a'} />
               </button>
            ))}
            {whiteLeds.map((state, i) => (
               <button
                  key={`wh-${i}`}
                  onClick={() => toggleIndividualLed('white', i)}
                  disabled={!isConnected}
                  className={`flex justify-center items-center py-3 rounded-lg border transition-all ${state === 1 ? 'border-[#ffffff] bg-[#ffffff20] shadow-[0_0_10px_rgba(255,255,255,0.3)]' : 'border-[#ffffff40] hover:bg-[#ffffff10]'}`}
               >
                  <Lightbulb size={16} color={state === 1 ? '#ffffff' : '#5a7a9a'} />
               </button>
            ))}
          </div>
        </div>

        {/* Ventilation Slider */}
        <div className="bg-black/30 p-4 rounded-lg border border-[#00f3ff20] mt-2">
          <div className="flex justify-between items-center mb-3">
            <span className="text-[12px] uppercase tracking-wider text-[#5a7a9a] font-semibold">Ventilation</span>
            <span className="text-[12px] uppercase tracking-wider text-[#00f3ff] font-bold">{windowAngle}°</span>
          </div>
          <input
            type="range"
            min="0"
            max="90"
            value={windowAngle}
            disabled={!isConnected}
            onChange={(e) => setWindow(parseInt(e.target.value))}
            className="w-full h-1 bg-[#00f3ff20] rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>

      {/* Status Badges */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Activity size={12} color={isConnected ? '#00ff88' : '#ff3355'} />
          <span
            className="text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider font-semibold transition-colors"
            style={{
              background: isConnected ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 51, 85, 0.1)',
              color: isConnected ? '#00ff88' : '#ff3355',
              border: `1px solid ${isConnected ? 'rgba(0, 255, 136, 0.3)' : 'rgba(255, 51, 85, 0.3)'}`,
            }}
          >
            System: {isConnected ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {/* Cognitive Terminal */}
      <div className="flex-1 flex flex-col min-h-0">
        <p
          className="text-[10px] uppercase tracking-[2px] mb-2"
          style={{ color: '#5a7a9a', fontFamily: "'Orbitron', sans-serif" }}
        >
          Cognitive Terminal
        </p>
        <div
          className="flex-1 overflow-y-auto max-h-[240px] rounded-lg p-3"
          style={{
            background: 'rgba(0, 10, 20, 0.6)',
            border: '1px solid rgba(0, 243, 255, 0.1)',
          }}
        >
          <ul className="terminal-log list-none">
            {systemLogs.map((log, i) => {
              let logColor = '#5a7a9a';
              if (log.includes('[WARN]')) logColor = '#ffcc00';
              else if (log.includes('[CMD]')) logColor = '#00f3ff';
              else if (log.includes('[AI]')) logColor = '#a78bfa';
              else if (log.includes('[AUTO]')) logColor = '#00ff88';
              else if (log.includes('[SYS]')) logColor = '#5a7a9a';

              return (
                <li key={i} style={{ color: logColor }}>
                  {log}
                </li>
              );
            })}
          </ul>
          <div ref={logsEndRef} />
        </div>
      </div>
    </div>
  );
}
