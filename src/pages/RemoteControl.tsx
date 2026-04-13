import { useState, useEffect } from 'react';
import { useSensorStore } from '../store/useSensorStore';
import { Thermometer, Droplets, Wind, Zap, Lightbulb, Camera, Bell, ShieldAlert, Trash2 } from 'lucide-react';
import CameraViewer from '../components/CameraViewer';
import PasswordGate from '../components/PasswordGate';

// Detect if we're served from the cloud relay (not localhost/dev)
const isCloudMode = !['localhost', '127.0.0.1', '0.0.0.0'].includes(window.location.hostname) &&
                    !window.location.hostname.startsWith('192.168.');

export default function RemoteControl() {
  const [activeTab, setActiveTab] = useState<'widgets' | 'controls' | 'surveillance'>('widgets');
  const [ipAddress, setIpAddress] = useState('192.168.31.254');
  const [doorbellPressed, setDoorbellPressed] = useState(false);
  const [authenticated, setAuthenticated] = useState(!isCloudMode);
  const [showVisitorAlert, setShowVisitorAlert] = useState(false);

  const isConnected = useSensorStore((s) => s.isConnected);
  const connectToHome = useSensorStore((s) => s.connectToHome);
  const disconnect = useSensorStore((s) => s.disconnect);
  const relayConnected = useSensorStore((s) => s.relayConnected);
  const connectToRelay = useSensorStore((s) => s.connectToRelay);
  const disconnectRelay = useSensorStore((s) => s.disconnectRelay);

  // Widgets Data
  const temperature = useSensorStore((s) => s.temperature);
  const humidity = useSensorStore((s) => s.humidity);
  const airQuality = useSensorStore((s) => s.airQuality);
  const powerDrawRaw = useSensorStore((s) => s.powerDrawRaw);

  // Controls Data
  const warmLeds = useSensorStore((s) => s.warmLeds);
  const whiteLeds = useSensorStore((s) => s.whiteLeds);
  const setAllLeds = useSensorStore((s) => s.setAllLeds);
  const setWarmLeds = useSensorStore((s) => s.setWarmLeds);
  const setWhiteLeds = useSensorStore((s) => s.setWhiteLeds);
  const toggleIndividualLed = useSensorStore((s) => s.toggleIndividualLed);
  const windowAngle = useSensorStore((s) => s.windowAngle);
  const setWindow = useSensorStore((s) => s.setWindow);

  // Security
  const triggerDoorbell = useSensorStore((s) => s.triggerDoorbell);
  const notifications = useSensorStore((s) => s.notifications);
  const dismissNotification = useSensorStore((s) => s.dismissNotification);
  const intruderDetected = useSensorStore((s) => s.intruderDetected);
  const doorbellRinging = useSensorStore((s) => s.doorbellRinging);
  const dismissDoorbell = useSensorStore((s) => s.dismissDoorbell);

  // In cloud mode, derive relay URL from current page origin
  const handleCloudAuth = (password: string) => {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const relayUrl = `${wsProtocol}//${window.location.host}/relay`;
    connectToRelay(relayUrl, password, 'remote');
    setAuthenticated(true);
  };

  const handleConnection = () => {
    if (isCloudMode) {
      if (relayConnected) disconnectRelay();
      // Can't reconnect without password - reset to gate
      if (relayConnected) return;
      setAuthenticated(false);
    } else {
      if (isConnected) disconnect();
      else connectToHome(ipAddress);
    }
  };

  // Effective connection state: local WS or cloud relay
  const effectiveConnected = isCloudMode ? relayConnected : isConnected;

  const handleDoorbell = () => {
    triggerDoorbell();
    setDoorbellPressed(true);
    // Visual feedback reset after 3s
    setTimeout(() => setDoorbellPressed(false), 3000);
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  };

  // Watch for doorbell press and show visitor alert
  useEffect(() => {
    if (doorbellRinging) {
      setShowVisitorAlert(true);
    }
  }, [doorbellRinging]);

  // Handle visitor alert actions
  const handleAcceptVisitor = () => {
    setShowVisitorAlert(false);
    dismissDoorbell();
    setActiveTab('surveillance'); // Navigate to surveillance tab
  };

  const handleRejectVisitor = () => {
    setShowVisitorAlert(false);
    dismissDoorbell();
  };

  // Show password gate in cloud mode before authentication
  if (isCloudMode && !authenticated) {
    return <PasswordGate onAuthenticated={handleCloudAuth} />;
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-white font-mono flex flex-col items-center">

      {/* Visitor Alert Modal */}
      {showVisitorAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-gradient-to-br from-[#ff8800] to-[#ff5500] p-1 rounded-2xl max-w-sm w-full mx-4 animate-in zoom-in duration-200">
            <div className="bg-[#0a0f1a] rounded-2xl p-8">
              {/* Bell Icon */}
              <div className="flex justify-center mb-6">
                <div className="w-20 h-20 rounded-full bg-[#ff880020] border-4 border-[#ff8800] flex items-center justify-center animate-pulse">
                  <Bell size={40} className="text-[#ff8800]" />
                </div>
              </div>

              {/* Alert Text */}
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold uppercase tracking-[4px] text-[#ff8800] mb-3">
                  Visitor Alert
                </h2>
                <p className="text-sm text-[#5a7a9a] uppercase tracking-widest">
                  Someone is at your door
                </p>
                <p className="text-xs text-[#5a7a9a] mt-2">
                  {formatTime(Date.now())}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={handleRejectVisitor}
                  className="flex-1 py-4 rounded-xl bg-[#ff335520] border-2 border-[#ff3355] text-[#ff3355] font-bold uppercase tracking-widest text-sm hover:bg-[#ff335540] transition-all active:scale-95"
                >
                  Reject
                </button>
                <button
                  onClick={handleAcceptVisitor}
                  className="flex-1 py-4 rounded-xl bg-[#00ff88] text-black font-bold uppercase tracking-widest text-sm hover:bg-white transition-all active:scale-95 shadow-lg shadow-[#00ff8840]"
                >
                  Accept
                </button>
              </div>

              <p className="text-center text-[9px] text-[#5a7a9a] mt-4 uppercase tracking-widest">
                Accept to view surveillance feed
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header Bar */}
      <div className="w-full max-w-md p-4 flex justify-between items-center border-b border-[#00f3ff20] bg-black/40">
        <h1 className="text-sm uppercase tracking-[3px] font-bold text-[#00f3ff]">OmniHome <span className="text-[#5a7a9a]">{isCloudMode ? 'Cloud' : 'Mobile'}</span></h1>

        <div className="flex gap-2">
           {!isCloudMode && !effectiveConnected && (
             <input
               value={ipAddress}
               onChange={e => setIpAddress(e.target.value)}
               placeholder="IP Address"
               className="bg-transparent border border-[#00f3ff40] text-[#00f3ff] text-[10px] w-24 px-2 py-1 rounded focus:outline-none"
             />
           )}
           <button
             onClick={handleConnection}
             className={`px-3 py-1 text-[10px] uppercase tracking-widest rounded border transition-all ${
               effectiveConnected ? 'bg-[#00ff8820] border-[#00ff88] text-[#00ff88]' : 'bg-[#ff335520] border-[#ff3355] text-[#ff3355]'
             }`}
           >
             {effectiveConnected ? 'Disconnect' : 'Connect'}
           </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="w-full max-w-md flex border-b border-[#00f3ff20] bg-black/20">
        <button
          className={`flex-1 py-5 text-sm font-bold uppercase tracking-[3px] transition-all ${activeTab === 'widgets' ? 'text-[#00f3ff] border-b-4 border-[#00f3ff] bg-[#00f3ff10]' : 'text-[#5a7a9a]'}`}
          onClick={() => setActiveTab('widgets')}
        >
          Widgets
        </button>
        <button
          className={`flex-1 py-5 text-sm font-bold uppercase tracking-[3px] transition-all ${activeTab === 'controls' ? 'text-[#00f3ff] border-b-4 border-[#00f3ff] bg-[#00f3ff10]' : 'text-[#5a7a9a]'}`}
          onClick={() => setActiveTab('controls')}
        >
          Controls
        </button>
        <button
          className={`flex-1 py-5 text-sm font-bold uppercase tracking-[3px] transition-all relative ${activeTab === 'surveillance' ? 'text-[#00f3ff] border-b-4 border-[#00f3ff] bg-[#00f3ff10]' : 'text-[#5a7a9a]'}`}
          onClick={() => setActiveTab('surveillance')}
        >
          Surveillance
          {intruderDetected && activeTab !== 'surveillance' && (
            <span className="absolute top-3 right-4 w-2.5 h-2.5 rounded-full bg-[#ff3355] animate-pulse" />
          )}
        </button>
      </div>

      {/* Content Area */}
      <div className="w-full max-w-md p-4 flex-1 overflow-y-auto pb-10">
        {!effectiveConnected && (
            <div className="mb-4 p-3 bg-[#ff335520] border border-[#ff335540] rounded text-center">
               <p className="text-[10px] text-[#ff3355] uppercase tracking-wider">{isCloudMode ? 'Cloud relay not connected. Controller offline.' : 'System Offline. Connect to sync hardware.'}</p>
            </div>
        )}

        {/* WIDGETS TAB */}
        {activeTab === 'widgets' && (
           <div className="flex flex-col gap-4">
              {/* Sensor Cards */}
              <div className="flex flex-col gap-4">
                <div className="bg-black/40 p-5 rounded-xl border border-[#00f3ff20] flex flex-col items-center justify-center">
                   <Thermometer size={28} className="text-[#00f3ff] mb-3" />
                   <span className="text-3xl font-bold">{temperature.toFixed(1)}&deg;C</span>
                   <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a] mt-2">Temperature</span>
                </div>
                <div className="bg-black/40 p-5 rounded-xl border border-[#00f3ff20] flex flex-col items-center justify-center">
                   <Droplets size={28} className="text-[#00f3ff] mb-3" />
                   <span className="text-3xl font-bold">{humidity.toFixed(0)}%</span>
                   <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a] mt-2">Humidity</span>
                </div>
                <div className="bg-black/40 p-5 rounded-xl border border-[#00f3ff20] flex flex-col items-center justify-center">
                   <Wind size={28} className="text-[#00f3ff] mb-3" />
                   <span className="text-3xl font-bold">{airQuality}</span>
                   <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a] mt-2">Air Quality IQ</span>
                </div>
                <div className="bg-black/40 p-5 rounded-xl border border-[#00f3ff20] flex flex-col items-center justify-center">
                   <Zap size={28} className="text-[#ffe066] mb-3" />
                   <span className="text-3xl font-bold text-[#ffe066]">{powerDrawRaw}W</span>
                   <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a] mt-2">Power Draw</span>
                </div>
              </div>

              {/* Doorbell Section */}
              <div className="mt-2 bg-black/40 p-6 rounded-xl border border-[#ff880040]">
                <h2 className="text-[12px] uppercase tracking-widest text-[#ff8800] mb-5 font-bold border-b border-[#ff880030] pb-2 flex items-center gap-2">
                  <Bell size={14} /> Doorbell
                </h2>

                <div className="flex flex-col items-center gap-4">
                  {/* Doorbell Button */}
                  <button
                    onClick={handleDoorbell}
                    disabled={!effectiveConnected}
                    className={`relative w-28 h-28 rounded-full border-4 transition-all duration-300 flex items-center justify-center ${
                      !effectiveConnected
                        ? 'border-[#5a7a9a40] opacity-40 cursor-not-allowed'
                        : doorbellPressed
                        ? 'border-[#00ff88] bg-[#00ff8830] shadow-[0_0_30px_#00ff8860,0_0_60px_#00ff8830] scale-95'
                        : 'border-[#ff8800] bg-[#ff880015] shadow-[0_0_20px_#ff880030] hover:shadow-[0_0_30px_#ff880060] hover:bg-[#ff880025] active:scale-90'
                    }`}
                  >
                    {doorbellPressed ? (
                      <span className="text-[#00ff88] text-xs uppercase tracking-widest font-bold">Sent!</span>
                    ) : (
                      <Bell size={36} className={effectiveConnected ? 'text-[#ff8800]' : 'text-[#5a7a9a]'} />
                    )}
                    {/* Ripple animation */}
                    {doorbellPressed && (
                      <>
                        <span className="absolute inset-0 rounded-full border-2 border-[#00ff88] animate-ping opacity-30" />
                        <span className="absolute inset-[-8px] rounded-full border border-[#00ff8840] animate-ping opacity-20" style={{ animationDelay: '0.2s' }} />
                      </>
                    )}
                  </button>
                  <p className="text-[10px] text-[#5a7a9a] uppercase tracking-widest">
                    {doorbellPressed ? 'Doorbell rang!' : effectiveConnected ? 'Tap to ring' : 'Connect to enable'}
                  </p>
                </div>
              </div>

              {/* Notifications Section */}
              {notifications.length > 0 && (
                <div className="bg-black/40 p-5 rounded-xl border border-[#ff335540]">
                  <h2 className="text-[12px] uppercase tracking-widest text-[#ff3355] mb-4 font-bold border-b border-[#ff335530] pb-2 flex items-center gap-2">
                    <ShieldAlert size={14} /> Security Alerts ({notifications.length})
                  </h2>
                  <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                    {[...notifications].reverse().map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-center gap-3 p-3 rounded-lg border ${
                          n.type === 'doorbell'
                            ? 'bg-[#ff880010] border-[#ff880030]'
                            : 'bg-[#ff335510] border-[#ff335530]'
                        }`}
                      >
                        {n.type === 'doorbell' ? (
                          <Bell size={14} className="text-[#ff8800] shrink-0" />
                        ) : (
                          <ShieldAlert size={14} className="text-[#ff3355] shrink-0" />
                        )}
                        <div className="flex-1">
                          <p className={`text-[11px] font-bold ${n.type === 'doorbell' ? 'text-[#ff8800]' : 'text-[#ff3355]'}`}>
                            {n.type === 'doorbell' ? 'Doorbell Rang' : 'Intruder Detected'}
                          </p>
                          <p className="text-[9px] text-[#5a7a9a]">{formatTime(n.timestamp)}</p>
                        </div>
                        <button
                          onClick={() => dismissNotification(n.id)}
                          className="text-[#5a7a9a] hover:text-white p-1"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
           </div>
        )}

        {/* CONTROLS TAB */}
        {activeTab === 'controls' && (
           <div className={`flex flex-col gap-6 ${!effectiveConnected ? 'opacity-50 pointer-events-none' : ''}`}>

             {/* LED Arrays */}
             <div className="bg-black/40 p-6 rounded-xl border border-[#00f3ff20]">
                <h2 className="text-[12px] uppercase tracking-widest text-[#5a7a9a] mb-5 font-bold border-b border-[#00f3ff20] pb-2">Lighting Matrix</h2>

                <div className="flex flex-col gap-3 mb-5">
                   <button
                     onClick={() => setAllLeds(warmLeds.every(l => l) && whiteLeds.every(l => l) ? 0 : 1)}
                     className={`w-full py-4 text-[13px] font-bold uppercase tracking-[2px] rounded-lg border transition-colors ${warmLeds.every(l => l) && whiteLeds.every(l => l) ? 'bg-[#00f3ff20] border-[#00f3ff] text-[#00f3ff]' : 'border-[#00f3ff40] text-[#5a7a9a]'}`}
                   >
                     ALL {warmLeds.every(l => l) && whiteLeds.every(l => l) ? 'OFF' : 'ON'}
                   </button>
                   <button
                     onClick={() => setWarmLeds(warmLeds.every(l => l) ? 0 : 1)}
                     className={`w-full py-4 text-[13px] font-bold uppercase tracking-[2px] rounded-lg border transition-colors ${warmLeds.every(l => l) ? 'bg-[#ffe06620] border-[#ffe066] text-[#ffe066]' : 'border-[#ffe06640] text-[#5a7a9a]'}`}
                   >
                     WARM
                   </button>
                   <button
                     onClick={() => setWhiteLeds(whiteLeds.every(l => l) ? 0 : 1)}
                     className={`w-full py-4 text-[13px] font-bold uppercase tracking-[2px] rounded-lg border transition-colors ${whiteLeds.every(l => l) ? 'bg-[#ffffff20] border-[#ffffff] text-[#ffffff]' : 'border-[#ffffff40] text-[#5a7a9a]'}`}
                   >
                     WHITE
                   </button>
                </div>

                <div className="grid grid-cols-4 gap-4">
                  {warmLeds.map((state, i) => (
                     <button
                        key={`w-${i}`}
                        onClick={() => toggleIndividualLed('warm', i)}
                        className={`flex justify-center items-center py-5 rounded-xl border transition-all ${state === 1 ? 'border-[#ffe066] bg-[#ffe06620]' : 'border-[#ffe06640]'}`}
                     >
                        <Lightbulb size={24} color={state === 1 ? '#ffe066' : '#5a7a9a'} />
                     </button>
                  ))}
                  {whiteLeds.map((state, i) => (
                     <button
                        key={`wh-${i}`}
                        onClick={() => toggleIndividualLed('white', i)}
                        className={`flex justify-center items-center py-5 rounded-xl border transition-all ${state === 1 ? 'border-[#ffffff] bg-[#ffffff20]' : 'border-[#ffffff40]'}`}
                     >
                        <Lightbulb size={24} color={state === 1 ? '#ffffff' : '#5a7a9a'} />
                     </button>
                  ))}
                </div>
             </div>

             {/* Ventilation Controls */}
             <div className="bg-black/40 p-6 rounded-xl border border-[#00f3ff20]">
                <div className="flex justify-between items-center mb-5">
                  <h2 className="text-[12px] uppercase tracking-widest text-[#5a7a9a] font-bold">Ventilation</h2>
                  <span className="text-[14px] uppercase tracking-widest text-[#00f3ff] font-bold">{windowAngle}&deg;</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="90"
                  step="1"
                  value={windowAngle}
                  onChange={(e) => setWindow(parseInt(e.target.value, 10))}
                  className="w-full accent-[#00f3ff] cursor-pointer h-3 bg-[#00f3ff20] rounded-lg appearance-none"
                />
             </div>

           </div>
        )}

        {/* SURVEILLANCE TAB */}
        {activeTab === 'surveillance' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[12px] uppercase tracking-widest text-[#00f3ff] font-bold flex items-center gap-2">
                <Camera size={14} /> Surveillance Feed
              </h2>
            </div>

            <CameraViewer cloudMode={isCloudMode} />

            {/* Intruder alert banner */}
            {intruderDetected && (
              <div className="flex items-center gap-3 p-4 bg-[#ff335520] border border-[#ff3355] rounded-xl animate-pulse">
                <ShieldAlert size={20} className="text-[#ff3355] shrink-0" />
                <div className="flex-1">
                  <p className="text-[#ff3355] text-sm font-bold uppercase tracking-widest">Intruder Detected</p>
                  <p className="text-[10px] text-[#5a7a9a]">Motion detected by surveillance camera</p>
                </div>
              </div>
            )}

            {/* Notifications in camera tab */}
            {notifications.filter(n => n.type === 'intruder').length > 0 && (
              <div className="bg-black/40 p-4 rounded-xl border border-[#ff335530]">
                <h3 className="text-[11px] uppercase tracking-widest text-[#5a7a9a] font-bold mb-3">Recent Motion Alerts</h3>
                <div className="flex flex-col gap-2 max-h-40 overflow-y-auto">
                  {[...notifications].filter(n => n.type === 'intruder').reverse().map((n) => (
                    <div key={n.id} className="flex items-center gap-2 p-2 bg-[#ff335510] rounded-lg border border-[#ff335520]">
                      <ShieldAlert size={12} className="text-[#ff3355] shrink-0" />
                      <span className="text-[10px] text-[#ff3355]">Motion Detected</span>
                      <span className="text-[9px] text-[#5a7a9a] ml-auto">{formatTime(n.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
