export interface MemoryEvent {
  id: string;
  description: string;
  category: 'safety' | 'discovery' | 'action';
  timestamp: string;
  isMistake?: boolean;
  corrected?: boolean;
}

export interface LabState {
  currentExperiment: 1 | 2;
  xp: number;
  progress: number;
  sessionMemory: MemoryEvent[];
  experimentOne: {
    safetyGogglesWorn: boolean;
    sampleATested: boolean;
    sampleBTested: boolean;
    sampleAResult: 'acidic' | null;
    sampleBResult: 'not_acidic' | null;
    completed: boolean;
    verbalAnswered: boolean;
  };
  experimentTwo: {
    batteryConnected: boolean;
    bulbConnected: boolean;
    circuitComplete: boolean;
    switchOn: boolean;
    completed: boolean;
    verbalAnswered: boolean;
  };
  isLabComplete: boolean;
}

export const INITIAL_STATE: LabState = {
  currentExperiment: 1,
  xp: 0,
  progress: 0,
  sessionMemory: [],
  experimentOne: {
    safetyGogglesWorn: false,
    sampleATested: false,
    sampleBTested: false,
    sampleAResult: null,
    sampleBResult: null,
    completed: false,
    verbalAnswered: false,
  },
  experimentTwo: {
    batteryConnected: false,
    bulbConnected: false,
    circuitComplete: false,
    switchOn: false,
    completed: false,
    verbalAnswered: false,
  },
  isLabComplete: false,
};

export function addMemoryEvent(
  memory: MemoryEvent[],
  description: string,
  category: 'safety' | 'discovery' | 'action',
  isMistake: boolean = false
): MemoryEvent[] {
  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const eventExists = memory.some((m) => m.description === description);
  if (eventExists) return memory;
  return [
    ...memory,
    {
      id: Math.random().toString(36).substr(2, 9),
      description,
      category,
      timestamp: timeStr,
      isMistake,
    },
  ];
}
