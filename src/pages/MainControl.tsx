import { useState, useEffect } from 'react';
import HologramCanvas from '../components/HologramCanvas';
import DashboardOverlay from '../components/DashboardOverlay';
import { Home, LayoutGrid, Cpu, Bot, Camera, Settings as SettingsIcon } from 'lucide-react';
import { useSensorStore } from '../store/useSensorStore';

import WidgetsTab from '../components/tabs/WidgetsTab';
import ProfilesTab from '../components/tabs/ProfilesTab';
import AssistantTab from '../components/tabs/AssistantTab';
import SettingsTab from '../components/tabs/SettingsTab';
import CameraTab from '../components/tabs/CameraTab';

export default function MainControl() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'widgets' | 'profiles' | 'assistant' | 'camera' | 'settings'>('dashboard');
  const doorbellRinging = useSensorStore((s) => s.doorbellRinging);
  const intruderDetected = useSensorStore((s) => s.intruderDetected);
  const hasAlert = doorbellRinging || intruderDetected;

  const useWeatherAPI = useSensorStore((s) => s.useWeatherAPI);
  const startWeatherUpdates = useSensorStore((s) => s.startWeatherUpdates);
  const stopWeatherUpdates = useSensorStore((s) => s.stopWeatherUpdates);

  // Start weather updates when using weather API
  useEffect(() => {
    if (useWeatherAPI) {
      startWeatherUpdates();
      return () => stopWeatherUpdates();
    }
  }, [useWeatherAPI, startWeatherUpdates, stopWeatherUpdates]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070b14] text-white flex">
      {/* Background 3D Canvas (Persistent for aesthetic) */}
      <HologramCanvas />

      {/* Global Vertical Navbar */}
      <nav className="z-50 w-[90px] h-full glass-panel border-r border-[#00f3ff20] flex flex-col items-center py-10 gap-8 backdrop-blur-xl">

         <button onClick={() => setActiveTab('dashboard')} className={`p-4 rounded-2xl transition-all ${activeTab === 'dashboard' ? 'bg-[#00f3ff20] text-[#00f3ff] shadow-[0_0_15px_#00f3ff40]' : 'text-[#5a7a9a] hover:text-[#00f3ff] hover:bg-[#00f3ff10]'}`}>
           <Home size={28} />
         </button>
         <button onClick={() => setActiveTab('widgets')} className={`p-4 rounded-2xl transition-all ${activeTab === 'widgets' ? 'bg-[#00f3ff20] text-[#00f3ff] shadow-[0_0_15px_#00f3ff40]' : 'text-[#5a7a9a] hover:text-[#00f3ff] hover:bg-[#00f3ff10]'}`}>
           <LayoutGrid size={28} />
         </button>
         <button onClick={() => setActiveTab('profiles')} className={`p-4 rounded-2xl transition-all ${activeTab === 'profiles' ? 'bg-[#00f3ff20] text-[#00f3ff] shadow-[0_0_15px_#00f3ff40]' : 'text-[#5a7a9a] hover:text-[#00f3ff] hover:bg-[#00f3ff10]'}`}>
           <Cpu size={28} />
         </button>
         <button onClick={() => setActiveTab('assistant')} className={`p-4 rounded-2xl transition-all ${activeTab === 'assistant' ? 'bg-[#00f3ff20] text-[#00f3ff] shadow-[0_0_15px_#00f3ff40]' : 'text-[#5a7a9a] hover:text-[#00f3ff] hover:bg-[#00f3ff10]'}`}>
           <Bot size={28} />
         </button>
         {/* Camera tab with alert badge */}
         <button onClick={() => setActiveTab('camera')} className={`relative p-4 rounded-2xl transition-all ${activeTab === 'camera' ? 'bg-[#00f3ff20] text-[#00f3ff] shadow-[0_0_15px_#00f3ff40]' : 'text-[#5a7a9a] hover:text-[#00f3ff] hover:bg-[#00f3ff10]'}`}>
           <Camera size={28} />
           {hasAlert && activeTab !== 'camera' && (
             <span className="absolute top-2 right-2 w-3 h-3 rounded-full bg-[#ff3355] animate-pulse shadow-[0_0_8px_#ff3355]" />
           )}
         </button>
         <div className="flex-1" />
         <button onClick={() => setActiveTab('settings')} className={`p-4 rounded-2xl transition-all ${activeTab === 'settings' ? 'bg-[#00f3ff20] text-[#00f3ff] shadow-[0_0_15px_#00f3ff40]' : 'text-[#5a7a9a] hover:text-[#00f3ff] hover:bg-[#00f3ff10]'}`}>
           <SettingsIcon size={28} />
         </button>
      </nav>

      {/* Main Content Area */}
      <main className="relative flex-1 h-full pointer-events-none z-40">
        {/* Child Components inject their own pointer-events-auto */}
        {activeTab === 'dashboard' && <DashboardOverlay />}

        {/* For full screen tabs, we wrap in a glass panel container */}
        {activeTab !== 'dashboard' && (
           <div className="absolute inset-0 p-8 pointer-events-none">
             <div className="w-full h-full glass-panel pointer-events-auto overflow-hidden flex flex-col bg-black/40 backdrop-blur-md">
               {activeTab === 'widgets' && <WidgetsTab />}
               {activeTab === 'profiles' && <ProfilesTab />}
               {activeTab === 'assistant' && <AssistantTab />}
               {activeTab === 'camera' && <CameraTab />}
               {activeTab === 'settings' && <SettingsTab />}
             </div>
           </div>
        )}
      </main>
    </div>
  );
}
