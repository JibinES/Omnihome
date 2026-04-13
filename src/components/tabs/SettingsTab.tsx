import { useState } from 'react';
import { useSensorStore } from '../../store/useSensorStore';
import { Network, Cloud, CheckCircle2, XCircle } from 'lucide-react';

export default function SettingsTab() {
  const deviceIp = useSensorStore(s => s.deviceIp);
  const setDeviceIp = useSensorStore(s => s.setDeviceIp);
  const isConnected = useSensorStore(s => s.isConnected);
  const connectToHome = useSensorStore(s => s.connectToHome);
  const disconnect = useSensorStore(s => s.disconnect);

  const relayUrl = useSensorStore(s => s.relayUrl);
  const relayConnected = useSensorStore(s => s.relayConnected);
  const relayRole = useSensorStore(s => s.relayRole);
  const connectToRelay = useSensorStore(s => s.connectToRelay);
  const disconnectRelay = useSensorStore(s => s.disconnectRelay);

  const [localIp, setLocalIp] = useState(deviceIp);

  // Hardcoded cloud relay credentials
  const CLOUD_RELAY_URL = 'ws://omini.online:3001/relay';
  const CLOUD_RELAY_PASSWORD = 'omini';

  const handleSave = () => {
     setDeviceIp(localIp);
     // Reconnect automatically to new IP
     disconnect();
     setTimeout(() => {
        connectToHome(localIp);
     }, 500);
  };

  return (
    <div className="w-full h-full p-8 flex flex-col gap-6 overflow-y-auto">
       <div className="border-b border-[#00f3ff20] pb-4 mb-2">
         <h1 className="text-2xl font-bold uppercase tracking-[4px] text-[#00f3ff]">System Settings</h1>
         <p className="text-xs text-[#5a7a9a] uppercase tracking-widest mt-2">Core hardware configuration</p>
       </div>

       <div className="bg-black/40 border border-[#00f3ff20] p-6 rounded-xl max-w-2xl">
          <h2 className="text-[13px] font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-3">
             <Network size={20} className="text-[#00f3ff]" />
             Network Uplink (ESP32)
          </h2>
          
          <div className="flex flex-col gap-4">
             <div className="flex flex-col gap-2">
                <label className="text-[10px] uppercase tracking-widest text-[#5a7a9a]">Local IPv4 Address</label>
                <div className="flex gap-4">
                   <input 
                     value={localIp}
                     onChange={(e) => setLocalIp(e.target.value)}
                     className="bg-[#00f3ff10] border border-[#00f3ff40] text-[#00f3ff] text-base px-4 py-3 rounded-lg focus:outline-none flex-1 font-mono tracking-widest"
                   />
                   <button 
                     onClick={handleSave}
                     className="bg-[#00f3ff] text-black px-6 py-3 uppercase tracking-widest text-xs font-bold rounded-lg hover:bg-white transition-colors"
                   >
                     Update Binding
                   </button>
                </div>
             </div>

             <div className={`mt-4 p-4 rounded-lg flex items-center gap-4 ${isConnected ? 'bg-[#00ff8810] border border-[#00ff8840]' : 'bg-[#ff335510] border border-[#ff335540]'}`}>
                {isConnected ? <CheckCircle2 size={24} className="text-[#00ff88]" /> : <XCircle size={24} className="text-[#ff3355]" />}
                <div className="flex flex-col">
                   <span className={`text-xs font-bold uppercase tracking-widest ${isConnected ? 'text-[#00ff88]' : 'text-[#ff3355]'}`}>
                      {isConnected ? 'Handshake Established' : 'Connection Fails / Timeout'}
                   </span>
                   <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a]">
                      {isConnected ? `Data securely streaming from ${deviceIp}:81` : 'Check IP address and ensure ESP32 is powered via 5v rail.'}
                   </span>
                </div>
             </div>
          </div>
       </div>

       {/* Cloud Relay Section */}
       <div className="bg-black/40 border border-[#00f3ff20] p-6 rounded-xl max-w-2xl">
          <h2 className="text-[13px] font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-3">
             <Cloud size={20} className="text-[#a855f7]" />
             Cloud Relay (EC2)
          </h2>

          <div className="flex flex-col gap-4">
             <div className="bg-[#a855f710] border border-[#a855f730] rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a]">Server</span>
                  <span className="text-xs text-[#a855f7] font-mono">omini.online:3001</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a]">Authentication</span>
                  <span className="text-xs text-[#a855f7]">Secured (Pre-configured)</span>
                </div>
             </div>

             <div className="flex gap-3">
                {!relayConnected ? (
                  <button
                    onClick={() => connectToRelay(CLOUD_RELAY_URL, CLOUD_RELAY_PASSWORD, 'controller')}
                    className="bg-[#a855f7] text-black px-6 py-3 uppercase tracking-widest text-xs font-bold rounded-lg hover:bg-[#c084fc] transition-colors w-full"
                  >
                    Connect to Cloud Relay
                  </button>
                ) : (
                  <button
                    onClick={disconnectRelay}
                    className="bg-[#ff335520] border border-[#ff3355] text-[#ff3355] px-6 py-3 uppercase tracking-widest text-xs font-bold rounded-lg hover:bg-[#ff335540] transition-colors w-full"
                  >
                    Disconnect Relay
                  </button>
                )}
             </div>

             <div className={`mt-2 p-4 rounded-lg flex items-center gap-4 ${relayConnected ? 'bg-[#a855f710] border border-[#a855f740]' : 'bg-[#5a7a9a10] border border-[#5a7a9a30]'}`}>
                {relayConnected ? <CheckCircle2 size={24} className="text-[#a855f7]" /> : <XCircle size={24} className="text-[#5a7a9a]" />}
                <div className="flex flex-col">
                   <span className={`text-xs font-bold uppercase tracking-widest ${relayConnected ? 'text-[#a855f7]' : 'text-[#5a7a9a]'}`}>
                      {relayConnected ? `Cloud Bridge Active (${relayRole})` : 'Cloud Relay Offline'}
                   </span>
                   <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a]">
                      {relayConnected ? 'Telemetry is being forwarded to remote clients' : 'Connect to enable remote access via EC2 relay'}
                   </span>
                </div>
             </div>
          </div>
       </div>
    </div>
  );
}
