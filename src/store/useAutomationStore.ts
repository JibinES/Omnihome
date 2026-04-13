import { create } from 'zustand';
import { useSensorStore } from './useSensorStore';

export interface ProfileCondition {
  type: 'time' | 'temperature' | 'humidity' | 'lightState';
  operator: '>' | '<' | '==';
  value: string | number; // e.g. "08:00" for time
}

export interface ProfileAction {
  target: 'vent' | 'warmLeds' | 'whiteLeds' | 'allLeds';
  value: number; // e.g. 45 for vent, 1 or 0 for LEDs
}

export interface AutomationProfile {
  id: string;
  name: string;
  enabled: boolean;
  conditions: ProfileCondition[];
  actions: ProfileAction[];
}

export interface AutomationState {
  profiles: AutomationProfile[];
  addProfile: (profile: Omit<AutomationProfile, 'id'>) => void;
  toggleProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
}

export const useAutomationStore = create<AutomationState>((set) => ({
  profiles: [
    {
      id: 'default-morning',
      name: 'Morning Ventilation',
      enabled: true,
      conditions: [{ type: 'time', operator: '==', value: '08:00' }],
      actions: [{ target: 'vent', value: 45 }],
    },
    {
      id: 'default-evening',
      name: 'Evening Warm Lights',
      enabled: false,
      conditions: [{ type: 'time', operator: '==', value: '18:00' }],
      actions: [{ target: 'warmLeds', value: 1 }],
    },
    {
      id: 'default-hot',
      name: 'Auto-Cooling',
      enabled: true,
      conditions: [{ type: 'temperature', operator: '>', value: 30 }],
      actions: [{ target: 'vent', value: 90 }],
    }
  ],
  addProfile: (profile) => set((state) => ({ 
    profiles: [...state.profiles, { ...profile, id: Date.now().toString() }] 
  })),
  toggleProfile: (id) => set((state) => ({
    profiles: state.profiles.map(p => p.id === id ? { ...p, enabled: !p.enabled } : p)
  })),
  deleteProfile: (id) => set((state) => ({
    profiles: state.profiles.filter(p => p.id !== id)
  })),
}));

// Background Automation Worker
setInterval(() => {
  const { profiles } = useAutomationStore.getState();
  const sensorState = useSensorStore.getState();
  
  if (!sensorState.isConnected) return; // Only automate if hardware is connected

  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  profiles.forEach(profile => {
    if (!profile.enabled) return;

    let allConditionsMet = true;
    profile.conditions.forEach(cond => {
       if (cond.type === 'time') {
          if (cond.operator === '==' && currentTime !== cond.value) allConditionsMet = false;
       } else {
          // Read value directly from the active sensor store
          const sensorValue = sensorState[cond.type as keyof typeof sensorState] as number;
          const targetValue = cond.value as number;
          if (cond.operator === '>' && !(sensorValue > targetValue)) allConditionsMet = false;
          if (cond.operator === '<' && !(sensorValue < targetValue)) allConditionsMet = false;
          if (cond.operator === '==' && !(sensorValue == targetValue)) allConditionsMet = false;
       }
    });

    if (allConditionsMet) {
      // Execute actions blindly to the websocket
      profile.actions.forEach(action => {
         if (action.target === 'vent') sensorState.setWindow(action.value);
         if (action.target === 'warmLeds') sensorState.setWarmLeds(action.value);
         if (action.target === 'whiteLeds') sensorState.setWhiteLeds(action.value);
         if (action.target === 'allLeds') sensorState.setAllLeds(action.value);
      });
    }
  });

}, 60000); // Evaluates rules once a minute
