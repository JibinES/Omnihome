import CameraFeed from '../CameraFeed';
import { useSensorStore } from '../../store/useSensorStore';
import { Bell, ShieldAlert, Trash2 } from 'lucide-react';

export default function CameraTab() {
  const notifications = useSensorStore((s) => s.notifications);
  const dismissNotification = useSensorStore((s) => s.dismissNotification);
  const clearAllNotifications = useSensorStore((s) => s.clearAllNotifications);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  };

  return (
    <div className="flex h-full gap-4 p-6">
      {/* Camera Feed - Main Area */}
      <div className="flex-1 min-w-0">
        <div className="mb-4 flex items-center justify-between">
          <h2
            className="text-lg font-bold uppercase tracking-[4px]"
            style={{ fontFamily: "'Orbitron', sans-serif", color: '#00f3ff' }}
          >
            Surveillance Camera
          </h2>
          <span className="text-[10px] text-[#5a7a9a] uppercase tracking-widest">
            USB Doorbell Cam
          </span>
        </div>
        <div className="h-[calc(100%-3rem)]">
          <CameraFeed />
        </div>
      </div>

      {/* Notifications Panel - Right Side */}
      <div className="w-72 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs uppercase tracking-widest text-[#5a7a9a] font-bold">
            Alerts ({notifications.length})
          </h3>
          {notifications.length > 0 && (
            <button
              onClick={clearAllNotifications}
              className="text-[10px] text-[#ff3355] hover:text-[#ff5577] transition-colors flex items-center gap-1"
            >
              <Trash2 size={10} /> Clear
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {notifications.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-[#5a7a9a] text-xs">No alerts</p>
            </div>
          ) : (
            [...notifications].reverse().map((n) => (
              <div
                key={n.id}
                className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                  n.type === 'doorbell'
                    ? 'bg-[#ff880010] border-[#ff880040]'
                    : 'bg-[#ff335510] border-[#ff335540]'
                }`}
              >
                {n.type === 'doorbell' ? (
                  <Bell size={16} className="text-[#ff8800] shrink-0" />
                ) : (
                  <ShieldAlert size={16} className="text-[#ff3355] shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold ${n.type === 'doorbell' ? 'text-[#ff8800]' : 'text-[#ff3355]'}`}>
                    {n.type === 'doorbell' ? 'Doorbell' : 'Intruder'}
                  </p>
                  <p className="text-[10px] text-[#5a7a9a]">{formatTime(n.timestamp)}</p>
                </div>
                <button
                  onClick={() => dismissNotification(n.id)}
                  className="text-[#5a7a9a] hover:text-white transition-colors shrink-0"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
