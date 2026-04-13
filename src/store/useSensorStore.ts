import { create } from 'zustand';
import { startWeatherUpdates as startWeatherService } from '../services/weatherService';

export interface Notification {
  id: number;
  timestamp: number;
  type: 'doorbell' | 'intruder';
}

export interface SensorState {
  // Telemetry (Incoming)
  temperature: number;
  humidity: number;
  lightState: number; // 1 = Daylight, 0 = Night
  airQuality: number;
  powerDrawRaw: number;
  temperatureHistory: number[];
  humidityHistory: number[];
  airQualityHistory: number[];
  powerDrawHistory: number[];

  // Hardware States (Outgoing/Local)
  warmLeds: number[]; // Array of 4
  whiteLeds: number[]; // Array of 4
  windowAngle: number; // 0 to 90 degrees

  // Camera & Security
  doorbellRinging: boolean;
  intruderDetected: boolean;
  notifications: Notification[];
  latestCameraFrame: string | null;

  // Network Meta
  deviceIp: string;
  setDeviceIp: (ip: string) => void;

  // Connection State
  wsInstance: WebSocket | null;
  isConnected: boolean;
  connectionError: string | null;
  systemLogs: string[];

  // Cloud Relay State
  relayUrl: string;
  relayConnected: boolean;
  relayWs: WebSocket | null;
  relayRole: 'controller' | 'remote' | null;

  // Weather API State
  useWeatherAPI: boolean;
  weatherLocation: string;

  // Actions
  connectToHome: (ipAddress: string) => void;
  disconnect: () => void;
  connectToRelay: (url: string, password: string, role: 'controller' | 'remote') => void;
  disconnectRelay: () => void;
  setRelayUrl: (url: string) => void;
  setAllLeds: (state: number) => void;
  setWarmLeds: (state: number) => void;
  setWhiteLeds: (state: number) => void;
  toggleIndividualLed: (type: 'warm' | 'white', index: number) => void;
  setWindow: (angle: number) => void;
  addLog: (msg: string) => void;

  // Camera & Security Actions
  triggerDoorbell: () => void;
  dismissDoorbell: () => void;
  setIntruderDetected: (detected: boolean) => void;
  dismissNotification: (id: number) => void;
  clearAllNotifications: () => void;

  // Weather API Actions
  startWeatherUpdates: () => void;
  stopWeatherUpdates: () => void;
  setUseWeatherAPI: (use: boolean) => void;
}

const getTimestamp = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
};

// Shared handler for incoming telemetry (used by both ESP32 and relay connections)
function handleIncomingTelemetry(
  data: Record<string, unknown>,
  set: (fn: (state: SensorState) => Partial<SensorState>) => void,
  get: () => SensorState,
) {
  set((state) => {
    const updates: Partial<SensorState> = {};

    // Skip temperature/humidity from ESP32 if using Weather API
    if (!state.useWeatherAPI) {
      if (data.temperature !== undefined) {
        updates.temperature = data.temperature as number;
        updates.temperatureHistory = [...state.temperatureHistory.slice(-29), data.temperature as number];
      }
      if (data.humidity !== undefined) {
        updates.humidity = data.humidity as number;
        updates.humidityHistory = [...state.humidityHistory.slice(-29), data.humidity as number];
      }
    }
    if (data.lightState !== undefined) updates.lightState = data.lightState as number;
    if (data.airQuality !== undefined) {
      updates.airQuality = data.airQuality as number;
      updates.airQualityHistory = [...state.airQualityHistory.slice(-29), data.airQuality as number];
    }

    // Calculate realistic power consumption based on actual component usage
    if (data.warmLeds !== undefined || data.whiteLeds !== undefined || data.windowAngle !== undefined || state.warmLeds || state.whiteLeds || state.windowAngle !== undefined) {
      const warmLeds = (data.warmLeds as number[]) || state.warmLeds;
      const whiteLeds = (data.whiteLeds as number[]) || state.whiteLeds;
      const windowAngle = (data.windowAngle as number) ?? state.windowAngle;

      // Realistic power calculation (in milliwatts)
      const esp32BasePower = 2500;           // ESP32 base: 500mA @ 5V = 2.5W = 2500mW
      const ledPowerEach = 100;              // Each LED: 20mA @ 5V = 0.1W = 100mW
      const servoPower = windowAngle > 0 ? 500 : 100; // Servo active: 500mW, idle: 100mW

      const numLedsOn = [...warmLeds, ...whiteLeds].filter(x => x === 1).length;
      const totalPower = esp32BasePower + (ledPowerEach * numLedsOn) + servoPower;

      updates.powerDrawRaw = totalPower;
      updates.powerDrawHistory = [...state.powerDrawHistory.slice(-29), totalPower];
    }
    if (data.warmLeds !== undefined) updates.warmLeds = data.warmLeds as number[];
    if (data.whiteLeds !== undefined) updates.whiteLeds = data.whiteLeds as number[];
    if (data.windowAngle !== undefined) updates.windowAngle = data.windowAngle as number;

    // Weather API data
    if (data.weatherLocation !== undefined) updates.weatherLocation = data.weatherLocation as string;

    if (data.doorbell === true) {
      updates.doorbellRinging = true;
      updates.notifications = [...state.notifications, { id: Date.now(), timestamp: Date.now(), type: 'doorbell' as const }];
      get().addLog('[CAM] Doorbell activated!');
    }
    if (data.intruder === true) {
      updates.intruderDetected = true;
      updates.notifications = [...state.notifications, { id: Date.now(), timestamp: Date.now(), type: 'intruder' as const }];
      get().addLog('[CAM] INTRUDER DETECTED! Motion alert triggered.');
    }
    return updates;
  });
}

// Send command through the appropriate WebSocket (ESP32 local or cloud relay)
function sendCmd(get: () => SensorState, payload: Record<string, unknown>) {
  const { wsInstance, isConnected, relayWs, relayConnected, relayRole } = get();
  const msg = JSON.stringify(payload);

  // If in remote cloud mode, send through relay
  if (relayRole === 'remote' && relayWs && relayConnected) {
    relayWs.send(msg);
    return;
  }
  // Otherwise send through ESP32 direct connection
  if (wsInstance && isConnected) {
    wsInstance.send(msg);
  }
}

export const useSensorStore = create<SensorState>((set, get) => ({
  temperature: 24.5,
  humidity: 48,
  lightState: 1,
  airQuality: 35,
  powerDrawRaw: 2600, // Default: 2.6W (ESP32 base power in mW)
  temperatureHistory: [24.5, 24.8, 25.0, 24.7, 24.3, 24.9, 25.2, 24.6, 24.4, 25.1],
  humidityHistory: [45, 46, 48, 47, 49, 50, 48, 47, 46, 48],
  airQualityHistory: [35, 34, 35, 36, 38, 37, 35, 33, 31, 35],
  powerDrawHistory: [2500, 2600, 2700, 2800, 3200, 3500, 3100, 2900, 2700, 2600], // Realistic power in mW (2.5-3.5W)

  warmLeds: [0, 0, 0, 0],
  whiteLeds: [0, 0, 0, 0],
  windowAngle: 0,

  doorbellRinging: false,
  intruderDetected: false,
  notifications: [],
  latestCameraFrame: null,

  relayUrl: '',
  relayConnected: false,
  relayWs: null,
  relayRole: null,

  useWeatherAPI: true, // Default to weather API since DHT11 is broken
  weatherLocation: 'Fetching...',

  deviceIp: typeof window !== 'undefined' ? (localStorage.getItem('omnihome_esp32_ip') || '192.168.31.254') : '192.168.31.254',
  setDeviceIp: (ip) => {
    localStorage.setItem('omnihome_esp32_ip', ip);
    set({ deviceIp: ip });
  },
  setRelayUrl: (url) => set({ relayUrl: url }),

  wsInstance: null,
  isConnected: false,
  connectionError: null,
  systemLogs: [
    `[${getTimestamp()}] [SYS] OmniHome WebSocket Engine initialized.`,
  ],

  connectToHome: (ipAddress: string) => {
    const { wsInstance, addLog, disconnect } = get();
    if (wsInstance) {
      disconnect();
    }

    try {
      const wsUrl = `ws://${ipAddress}:81`;
      addLog(`[NET] Attempting connection to ${wsUrl}...`);
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        set({ isConnected: true, connectionError: null });
        get().addLog(`[NET] Connected to physical hardware.`);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleIncomingTelemetry(data, set, get);

          // Cloud bridge: forward ESP32 telemetry to relay if connected as controller
          const { relayWs, relayConnected, relayRole } = get();
          if (relayWs && relayConnected && relayRole === 'controller') {
            relayWs.send(event.data);
          }
        } catch (err) {
          get().addLog(`[ERR] Failed to parse message: ${event.data}`);
        }
      };

      ws.onerror = () => {
        set({ isConnected: false, connectionError: 'WebSocket connection error' });
        get().addLog(`[ERR] WebSocket connection error.`);
      };

      ws.onclose = () => {
        set({ isConnected: false, wsInstance: null });
        get().addLog(`[NET] Disconnected from hardware.`);
      };

      set({ wsInstance: ws });
    } catch (error) {
      set({ connectionError: String(error) });
      addLog(`[ERR] Failed to initialize WebSocket: ${String(error)}`);
    }
  },

  disconnect: () => {
    const { wsInstance, addLog } = get();
    if (wsInstance) {
      wsInstance.close();
      set({ wsInstance: null, isConnected: false });
      addLog(`[CMD] Disconnect requested.`);
    }
  },

  connectToRelay: (url: string, password: string, role: 'controller' | 'remote') => {
    const { relayWs, addLog, disconnectRelay } = get();
    if (relayWs) disconnectRelay();

    try {
      const wsUrl = url.includes('://') ? url : `ws://${url}/relay`;
      addLog(`[CLOUD] Connecting to relay as ${role}...`);
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        // Send auth as first message
        ws.send(JSON.stringify({ type: 'auth', password, role }));
        addLog(`[CLOUD] Authenticating...`);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          // Handle auth response
          if (data.type === 'auth') {
            if (data.success) {
              set({ relayConnected: true, relayRole: role, relayUrl: url });
              addLog(`[CLOUD] Connected as ${role}.`);
            } else {
              addLog(`[ERR] Relay auth failed - wrong password.`);
              ws.close();
            }
            return;
          }

          if (role === 'remote') {
            // Remote receives telemetry from controller → update store
            handleIncomingTelemetry(data, set, get);
          } else {
            // Controller receives commands from remote → forward to ESP32
            const { wsInstance, isConnected } = get();
            if (wsInstance && isConnected) {
              wsInstance.send(event.data);
              addLog(`[CLOUD] Forwarded command to ESP32.`);
            }
          }
        } catch {
          // Non-JSON data — likely a camera frame (data URI)
          if (role === 'remote' && typeof event.data === 'string' && event.data.startsWith('data:image/')) {
            set({ latestCameraFrame: event.data });
          }
        }
      };

      ws.onerror = () => {
        set({ relayConnected: false });
        addLog(`[ERR] Relay connection error.`);
      };

      ws.onclose = () => {
        set({ relayConnected: false, relayWs: null, relayRole: null });
        addLog(`[CLOUD] Disconnected from relay.`);
      };

      set({ relayWs: ws });
    } catch (error) {
      addLog(`[ERR] Relay connection failed: ${String(error)}`);
    }
  },

  disconnectRelay: () => {
    const { relayWs, addLog } = get();
    if (relayWs) {
      relayWs.close();
      set({ relayWs: null, relayConnected: false, relayRole: null });
      addLog(`[CLOUD] Relay disconnected.`);
    }
  },

  setAllLeds: (state: number) => {
    const newArr = [state, state, state, state];
    set({ warmLeds: newArr, whiteLeds: newArr });
    get().addLog(`[CMD] ALL LEDs set to ${state === 1 ? 'ON' : 'OFF'}`);
    sendCmd(get, { warmLeds: newArr, whiteLeds: newArr });
  },

  setWarmLeds: (state: number) => {
    const { whiteLeds } = get();
    const newArr = [state, state, state, state];
    set({ warmLeds: newArr });
    get().addLog(`[CMD] WARM LEDs set to ${state === 1 ? 'ON' : 'OFF'}`);
    sendCmd(get, { warmLeds: newArr, whiteLeds });
  },

  setWhiteLeds: (state: number) => {
    const { warmLeds } = get();
    const newArr = [state, state, state, state];
    set({ whiteLeds: newArr });
    get().addLog(`[CMD] WHITE LEDs set to ${state === 1 ? 'ON' : 'OFF'}`);
    sendCmd(get, { warmLeds, whiteLeds: newArr });
  },

  toggleIndividualLed: (type: 'warm' | 'white', index: number) => {
    const { warmLeds, whiteLeds } = get();
    if (type === 'warm') {
      const newArr = [...warmLeds];
      newArr[index] = newArr[index] === 1 ? 0 : 1;
      set({ warmLeds: newArr });
      get().addLog(`[CMD] WARM[${index}] set to ${newArr[index] === 1 ? 'ON' : 'OFF'}`);
      sendCmd(get, { warmLeds: newArr, whiteLeds });
    } else {
      const newArr = [...whiteLeds];
      newArr[index] = newArr[index] === 1 ? 0 : 1;
      set({ whiteLeds: newArr });
      get().addLog(`[CMD] WHITE[${index}] set to ${newArr[index] === 1 ? 'ON' : 'OFF'}`);
      sendCmd(get, { warmLeds, whiteLeds: newArr });
    }
  },

  setWindow: (angle: number) => {
    set({ windowAngle: angle });
    get().addLog(`[CMD] Window set to ${angle}°`);
    sendCmd(get, { servo: angle });
  },

  addLog: (message: string) => {
    set((state) => ({
      systemLogs: [...state.systemLogs, `[${getTimestamp()}] ${message}`],
    }));
  },

  triggerDoorbell: () => {
    get().addLog('[CAM] Doorbell signal sent.');
    sendCmd(get, { doorbell: true });
  },

  dismissDoorbell: () => {
    set({ doorbellRinging: false });
    get().addLog('[CAM] Doorbell dismissed.');
  },

  setIntruderDetected: (detected: boolean) => {
    set({ intruderDetected: detected });
    if (detected) {
      get().addLog('[CAM] INTRUDER DETECTED! Motion alert triggered.');
      sendCmd(get, { intruder: true });
    } else {
      get().addLog('[CAM] Intruder alert cleared.');
    }
  },

  dismissNotification: (id: number) => {
    set((state) => ({
      notifications: state.notifications.filter(n => n.id !== id),
    }));
  },

  clearAllNotifications: () => {
    set({ notifications: [] });
  },

  // Weather API Actions
  startWeatherUpdates: () => {
    const cleanup = startWeatherService((weather: any) => {
      // Update local state
      set({
        temperature: weather.temperature,
        humidity: weather.humidity,
        weatherLocation: weather.location,
      });

      // Update history
      set((state) => ({
        temperatureHistory: [...state.temperatureHistory.slice(-29), weather.temperature],
        humidityHistory: [...state.humidityHistory.slice(-29), weather.humidity],
      }));

      // Broadcast to cloud relay if connected as controller
      const state = get();
      if (state.relayWs && state.relayConnected && state.relayRole === 'controller') {
        state.relayWs.send(JSON.stringify({
          temperature: weather.temperature,
          humidity: weather.humidity,
          weatherLocation: weather.location,
          weatherCondition: weather.condition,
        }));
      }

      get().addLog(`[Weather] Updated: ${weather.temperature}°C, ${weather.humidity}%, ${weather.location}`);
    });

    // Store cleanup function
    (window as any).__weatherCleanup = cleanup;
  },

  stopWeatherUpdates: () => {
    if ((window as any).__weatherCleanup) {
      (window as any).__weatherCleanup();
      (window as any).__weatherCleanup = null;
    }
  },

  setUseWeatherAPI: (use: boolean) => {
    set({ useWeatherAPI: use });
    if (use) {
      get().startWeatherUpdates();
    } else {
      get().stopWeatherUpdates();
    }
  },
}));
