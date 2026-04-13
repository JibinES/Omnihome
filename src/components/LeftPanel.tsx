import { useSensorStore } from '../store/useSensorStore';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  YAxis,
} from 'recharts';
import {
  Thermometer,
  Droplets,
  Wind,
  Sun,
  Zap,
} from 'lucide-react';

/* ── Individual Sensor Widget ── */
function SensorWidget({
  icon,
  label,
  value,
  unit,
  color,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  color: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="glass-panel px-5 py-4 min-w-[155px]">
      <div className="flex items-center gap-2.5 mb-2.5">
        <div
          className="flex items-center justify-center w-9 h-9 rounded-xl shrink-0"
          style={{ background: `${color}15`, border: `1px solid ${color}30` }}
        >
          {icon}
        </div>
        <p
          className="text-[10px] uppercase tracking-[2px] leading-tight"
          style={{ color: '#5a7a9a', fontFamily: "'Orbitron', sans-serif" }}
        >
          {label}
        </p>
      </div>
      <p
        className="text-3xl font-bold"
        style={{ fontFamily: "'Orbitron', sans-serif", color }}
      >
        {value}
        <span className="text-xs ml-1.5 opacity-50 font-normal">{unit}</span>
      </p>
      {children}
    </div>
  );
}

export default function LeftPanel() {
  const temperature = useSensorStore((s) => s.temperature);
  const humidity = useSensorStore((s) => s.humidity);
  const lightState = useSensorStore((s) => s.lightState);
  const airQuality = useSensorStore((s) => s.airQuality);
  const powerDrawRaw = useSensorStore((s) => s.powerDrawRaw);
  const temperatureHistory = useSensorStore((s) => s.temperatureHistory);

  const chartData = temperatureHistory.map((temp, i) => ({ idx: i, temp }));
  const tempColor = temperature > 30 ? '#ff8800' : temperature > 28 ? '#ffcc00' : '#00f3ff';
  const aqIsGood = airQuality < 50;
  const aqColor = aqIsGood ? '#00ff88' : '#ffcc00';
  const aqLabel = aqIsGood ? 'GOOD' : 'MODERATE';

  return (
    <div className="grid grid-cols-2 gap-3.5" style={{ width: '350px' }}>
      {/* ── Temperature ── */}
      <SensorWidget
        icon={<Thermometer size={14} color={tempColor} />}
        label="Temp"
        value={temperature.toFixed(1)}
        unit="°C"
        color={tempColor}
      >
        <div className="h-[35px] w-full mt-1.5">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <YAxis domain={[18, 37]} hide />
              <Line
                type="monotone"
                dataKey="temp"
                stroke={tempColor}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SensorWidget>

      {/* ── Humidity ── */}
      <SensorWidget
        icon={<Droplets size={14} color="#00b4d8" />}
        label="Humidity"
        value={humidity.toFixed(0)}
        unit="%"
        color="#00b4d8"
      />

      {/* ── Air Quality ── */}
      <SensorWidget
        icon={<Wind size={14} color={aqColor} />}
        label="Air Quality"
        value={airQuality.toString()}
        unit="PPM"
        color={aqColor}
      >
        <span
          className="inline-block text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider mt-1"
          style={{ background: `${aqColor}18`, color: aqColor, border: `1px solid ${aqColor}40` }}
        >
          {aqLabel}
        </span>
      </SensorWidget>

      {/* ── Light State ── */}
      <SensorWidget
        icon={<Sun size={14} color="#ffe066" />}
        label="Light"
        value={lightState === 1 ? 'DAY' : 'NIGHT'}
        unit=""
        color="#ffe066"
      >
        <span
          className="inline-block text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider mt-2"
          style={{ background: '#ffe06618', color: '#ffe066', border: '1px solid #ffe06640' }}
        >
          {lightState === 1 ? 'SOLAR ACTIVE' : 'LUNAR ACTIVE'}
        </span>
      </SensorWidget>

      {/* ── Power Draw ── */}
      <SensorWidget
        icon={<Zap size={14} color="#a78bfa" />}
        label="Power"
        value={powerDrawRaw.toString()}
        unit="W"
        color="#a78bfa"
      />
    </div>
  );
}
