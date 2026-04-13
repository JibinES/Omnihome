import { useState } from 'react';
import { useSensorStore } from '../../store/useSensorStore';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Thermometer, Droplets, Wind, Zap } from 'lucide-react';

export default function WidgetsTab() {
  const [showPowerForecast, setShowPowerForecast] = useState(false);

  const temperature = useSensorStore((s) => s.temperature);
  const humidity = useSensorStore((s) => s.humidity);
  const airQuality = useSensorStore((s) => s.airQuality);
  const powerDrawRaw = useSensorStore((s) => s.powerDrawRaw);
  const useWeatherAPI = useSensorStore((s) => s.useWeatherAPI);
  const weatherLocation = useSensorStore((s) => s.weatherLocation);

  const temperatureHistory = useSensorStore((s) => s.temperatureHistory);
  const humidityHistory = useSensorStore((s) => s.humidityHistory);
  const airQualityHistory = useSensorStore((s) => s.airQualityHistory);
  const powerDrawHistory = useSensorStore((s) => s.powerDrawHistory);

  const mapToChartData = (arr: number[], label: string) => arr.map((val, i) => ({ time: i, [label]: val }));

  // Cost calculation
  // Assume KWh rate is ₹8 per unit (Indian rate)
  const KWH_RATE = 8;
  const avgPower = powerDrawHistory.length > 0 ? powerDrawHistory.reduce((a, b) => a + b, 0) / powerDrawHistory.length : 0;
  // avgPower is in mW, convert to kW: (mW / 1000 / 1000)
  const monthlyCost = ((avgPower / 1000000) * 24 * 30) * KWH_RATE;

  return (
    <div className="w-full h-full p-8 flex flex-col gap-6 overflow-y-auto">
       <h1 className="text-2xl font-bold uppercase tracking-[4px] text-[#00f3ff] mb-2 border-b border-[#00f3ff20] pb-4">Widgets & Historical Analytics</h1>
       
       <div className="grid grid-cols-2 gap-8">
          
          {/* Temperature Chart */}
          <div className="bg-black/40 border border-[#00f3ff20] rounded-xl p-6 relative overflow-hidden">
             <div className="flex justify-between items-center mb-2 relative z-10">
                <div className="flex items-center gap-3">
                   <Thermometer size={24} className="text-[#00f3ff]" />
                   <h2 className="uppercase tracking-widest text-[#5a7a9a] font-bold">Temperature</h2>
                </div>
                <span className="text-2xl font-bold text-[#00f3ff]">{temperature.toFixed(1)}°C</span>
             </div>
             {useWeatherAPI && (
               <div className="mb-4 relative z-10">
                 <span className="text-[9px] uppercase tracking-widest text-[#00ff88] bg-[#00ff8810] px-2 py-1 rounded-full border border-[#00ff8830]">
                   📍 {weatherLocation} • Weather API
                 </span>
               </div>
             )}
             <div className="h-[120px] w-full mt-2 relative z-10">
               <ResponsiveContainer width="100%" height="100%">
                 <LineChart data={mapToChartData(temperatureHistory, 'Temp')}>
                   <Line type="monotone" dataKey="Temp" stroke="#00f3ff" strokeWidth={3} dot={false} isAnimationActive={false} />
                   <Tooltip contentStyle={{ backgroundColor: '#070b14', border: '1px solid #00f3ff40', borderRadius: '8px' }} />
                 </LineChart>
               </ResponsiveContainer>
             </div>
          </div>

          {/* Humidity Chart */}
          <div className="bg-black/40 border border-[#00f3ff20] rounded-xl p-6 relative overflow-hidden">
             <div className="flex justify-between items-center mb-2 relative z-10">
                <div className="flex items-center gap-3">
                   <Droplets size={24} className="text-[#00f3ff]" />
                   <h2 className="uppercase tracking-widest text-[#5a7a9a] font-bold">Humidity</h2>
                </div>
                <span className="text-2xl font-bold text-[#00f3ff]">{humidity.toFixed(0)}%</span>
             </div>
             {useWeatherAPI && (
               <div className="mb-4 relative z-10">
                 <span className="text-[9px] uppercase tracking-widest text-[#00ff88] bg-[#00ff8810] px-2 py-1 rounded-full border border-[#00ff8830]">
                   📍 {weatherLocation} • Weather API
                 </span>
               </div>
             )}
             <div className="h-[120px] w-full mt-2 relative z-10">
               <ResponsiveContainer width="100%" height="100%">
                 <LineChart data={mapToChartData(humidityHistory, 'Hum')}>
                   <Line type="monotone" dataKey="Hum" stroke="#00f3ff" strokeWidth={3} dot={false} isAnimationActive={false} />
                   <Tooltip contentStyle={{ backgroundColor: '#070b14', border: '1px solid #00f3ff40', borderRadius: '8px' }} />
                 </LineChart>
               </ResponsiveContainer>
             </div>
          </div>

          {/* Air Quality Chart */}
          <div className="bg-black/40 border border-[#00f3ff20] rounded-xl p-6 relative overflow-hidden">
             <div className="flex justify-between items-center mb-6 relative z-10">
                <div className="flex items-center gap-3">
                   <Wind size={24} className="text-[#00f3ff]" />
                   <h2 className="uppercase tracking-widest text-[#5a7a9a] font-bold">Air Quality</h2>
                </div>
                <span className="text-2xl font-bold text-[#00f3ff]">{airQuality} IQ</span>
             </div>
             <div className="h-[120px] w-full mt-2 relative z-10">
               <ResponsiveContainer width="100%" height="100%">
                 <LineChart data={mapToChartData(airQualityHistory, 'AQ')}>
                   <Line type="monotone" dataKey="AQ" stroke="#00f3ff" strokeWidth={3} dot={false} isAnimationActive={false} />
                   <Tooltip contentStyle={{ backgroundColor: '#070b14', border: '1px solid #00f3ff40', borderRadius: '8px' }} />
                 </LineChart>
               </ResponsiveContainer>
             </div>
          </div>

          {/* Power Draw Chart (Interactive) */}
          <div 
             onClick={() => setShowPowerForecast(!showPowerForecast)}
             className={`bg-black/40 border ${showPowerForecast ? 'border-[#ffe066]' : 'border-[#00f3ff20]'} rounded-xl p-6 relative overflow-hidden cursor-pointer transition-colors group`}
          >
             <div className="flex justify-between items-center mb-6 relative z-10">
                <div className="flex items-center gap-3">
                   <Zap size={24} className={showPowerForecast ? "text-[#ffe066]" : "text-[#00f3ff] group-hover:text-[#ffe066] transition-colors"} />
                   <h2 className={`uppercase tracking-widest font-bold ${showPowerForecast ? 'text-[#ffe066]' : 'text-[#5a7a9a]'}`}>Power Draw</h2>
                </div>
                <span className={`text-2xl font-bold ${showPowerForecast ? 'text-[#ffe066]' : 'text-[#00f3ff]'}`}>{(powerDrawRaw / 1000).toFixed(2)}W</span>
             </div>

             {/* Standard Line Chart Mode */}
             {!showPowerForecast ? (
                 <div className="h-[120px] w-full mt-2 relative z-10">
                   <ResponsiveContainer width="100%" height="100%">
                     <LineChart data={mapToChartData(powerDrawHistory, 'W')}>
                       <Line type="monotone" dataKey="W" stroke="#ffe066" strokeWidth={3} dot={false} isAnimationActive={false} />
                       <Tooltip contentStyle={{ backgroundColor: '#070b14', border: '1px solid #ffe06640', borderRadius: '8px' }} />
                     </LineChart>
                   </ResponsiveContainer>
                 </div>
             ) : (
                 /* Forecast Bill Mode */
                 <div className="h-[120px] w-full mt-2 relative z-10 flex flex-col justify-center items-center gap-2 animate-in fade-in zoom-in duration-300">
                    <span className="text-[10px] uppercase tracking-widest text-[#5a7a9a]">Estimated Monthly Bill</span>
                    <span className="text-4xl font-bold text-[#ffe066]">${monthlyCost.toFixed(2)}</span>
                    <span className="text-[9px] uppercase tracking-widest text-[#5a7a9a]">At {KWH_RATE} $/kWh using rolling average of {avgPower.toFixed(0)}W</span>
                 </div>
             )}
          </div>
       </div>
    </div>
  );
}
