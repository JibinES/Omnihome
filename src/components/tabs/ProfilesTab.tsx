import { useState } from 'react';
import { useAutomationStore } from '../../store/useAutomationStore';
import { Plus, Clock, Wind, Thermometer, Droplets, Trash2, Power } from 'lucide-react';

export default function ProfilesTab() {
  const profiles = useAutomationStore(s => s.profiles);
  const toggleProfile = useAutomationStore(s => s.toggleProfile);
  const deleteProfile = useAutomationStore(s => s.deleteProfile);
  const addProfile = useAutomationStore(s => s.addProfile);
  
  const [showAdd, setShowAdd] = useState(false);

  const getIconForType = (type: string) => {
     if (type === 'time') return <Clock size={16} />;
     if (type === 'temperature') return <Thermometer size={16} />;
     if (type === 'humidity') return <Droplets size={16} />;
     return <Wind size={16} />;
  }

  const handleAddNewDummy = () => {
    addProfile({
      name: 'Custom User Routing',
      enabled: true,
      conditions: [{ type: 'temperature', operator: '>', value: 28 }],
      actions: [{ target: 'vent', value: 90 }]
    });
    setShowAdd(false);
  };

  return (
    <div className="w-full h-full p-8 flex flex-col gap-6 overflow-y-auto relative">
       <div className="flex justify-between items-center border-b border-[#00f3ff20] pb-4">
         <h1 className="text-2xl font-bold uppercase tracking-[4px] text-[#00f3ff]">Automation Profiles</h1>
         <button 
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#00f3ff20] text-[#00f3ff] border border-[#00f3ff] hover:bg-[#00f3ff40] transition-colors rounded uppercase tracking-widest text-xs font-bold"
         >
            <Plus size={16} /> Create
         </button>
       </div>

       {showAdd && (
          <div className="bg-[#00f3ff10] border border-[#00f3ff] p-6 rounded-xl relative animation-in fade-in zoom-in duration-300">
             <h2 className="text-sm font-bold text-[#00f3ff] uppercase tracking-widest mb-4">New Routine</h2>
             <div className="flex gap-4">
                <div className="flex-1 bg-black/40 p-4 border border-[#00f3ff20] rounded text-sm text-[#5a7a9a]">
                   <span className="block text-[10px] uppercase tracking-widest text-white mb-2">If:</span>
                   [Temperature] [&gt;] [28°C]
                </div>
                <div className="flex-1 bg-black/40 p-4 border border-[#00f3ff20] rounded text-sm text-[#5a7a9a]">
                   <span className="block text-[10px] uppercase tracking-widest text-white mb-2">Then:</span>
                   [Ventilation] [=] [90° Open]
                </div>
             </div>
             <div className="flex justify-end gap-4 mt-6">
                <button onClick={() => setShowAdd(false)} className="text-[#5a7a9a] uppercase text-xs tracking-widest hover:text-white transition-colors">Cancel</button>
                <button onClick={handleAddNewDummy} className="bg-[#00f3ff] text-black px-6 py-2 uppercase font-bold text-xs tracking-[2px] rounded hover:bg-white transition-colors">Save Rule</button>
             </div>
          </div>
       )}

       <div className="flex flex-col gap-4">
          {profiles.map(profile => (
             <div key={profile.id} className={`bg-black/40 border p-6 rounded-xl flex items-center justify-between transition-colors ${profile.enabled ? 'border-[#00f3ff40]' : 'border-gray-800 opacity-50'}`}>
                <div className="flex flex-col gap-2">
                   <h2 className={`text-lg font-bold tracking-widest uppercase ${profile.enabled ? 'text-white' : 'text-gray-500'}`}>{profile.name}</h2>
                   <div className="flex flex-wrap gap-4 mt-1">
                      {profile.conditions.map((c, i) => (
                         <div key={i} className="flex items-center gap-2 bg-[#00f3ff10] px-3 py-1 rounded text-[#00f3ff] text-xs">
                            {getIconForType(c.type)} {c.type} {c.operator} {c.value}
                         </div>
                      ))}
                      <span className="text-[#5a7a9a] flex items-center">→</span>
                      {profile.actions.map((a, i) => (
                         <div key={i} className="flex items-center gap-2 bg-[#ffe06610] px-3 py-1 rounded text-[#ffe066] text-xs">
                            <Power size={16} /> {a.target} = {a.value}
                         </div>
                      ))}
                   </div>
                </div>
                <div className="flex gap-4">
                   <button 
                     onClick={() => toggleProfile(profile.id)}
                     className={`px-4 py-2 border rounded font-bold uppercase tracking-widest text-[10px] ${profile.enabled ? 'bg-[#00f3ff20] border-[#00f3ff] text-[#00f3ff]' : 'border-gray-600 text-gray-500 hover:border-gray-400'}`}
                   >
                     {profile.enabled ? 'Enabled' : 'Disabled'}
                   </button>
                   <button onClick={() => deleteProfile(profile.id)} className="p-2 text-[#ff3355] bg-[#ff335510] rounded hover:bg-[#ff335530] transition-colors">
                     <Trash2 size={20} />
                   </button>
                </div>
             </div>
          ))}
       </div>
    </div>
  );
}
