'use client';

import React, { useState } from 'react';
import {
  Shield,
  Activity,
  CheckCircle,
  Circle,
  Award,
  Zap,
  ChevronDown,
  ChevronUp,
  Brain,
  Volume2,
  Lock,
  RefreshCw,
  MessageSquare,
  FlaskConical
} from 'lucide-react';
import { LabState } from '@/lib/labState';

interface LabHUDProps {
  state: LabState;
  connectionState: string;
  isAgentConnected: boolean;
  visualizerState: string;
  transcriptPanel: React.ReactNode;
  onReset: () => void;
  onManualSolve: () => void;
  onCompleteCircuitPath: () => void;
  onAddMessage: (msg: string) => void;
  onSelectExperiment?: (experiment: 1 | 2) => void;
}

export function LabHUD({
  state,
  connectionState,
  isAgentConnected,
  visualizerState,
  transcriptPanel,
  onReset,
  onManualSolve,
  onCompleteCircuitPath,
  onAddMessage,
  onSelectExperiment,
}: LabHUDProps) {
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [customText, setCustomText] = useState('');

  // Calculate scores for final report
  const safetyMistakes = state.sessionMemory.filter((m) => m.category === 'safety' && m.isMistake).length;
  const safetyScore = Math.max(100 - safetyMistakes * 50, 0);

  const observationScore = state.experimentOne.sampleATested && state.experimentOne.sampleBTested ? 100 : 50;
  const reasoningScore = state.experimentOne.completed && state.experimentTwo.completed ? 100 : 50;

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customText.trim()) return;
    onAddMessage(customText.trim());
    setCustomText('');
  };

  return (
    <div className="absolute inset-0 z-10 flex flex-col pointer-events-none text-white select-none">
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between px-6 py-3 bg-gradient-to-b from-black/80 to-transparent pointer-events-auto border-b border-cyan-500/20 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="relative">
            <span className="text-xl font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-purple-400 font-sans">
              LABQUEST
            </span>
            <div className="absolute -bottom-1 left-0 w-full h-[2px] bg-gradient-to-r from-cyan-500 via-purple-500 to-transparent animate-pulse" />
          </div>
          <span className="text-xs bg-cyan-950 border border-cyan-500/40 px-2 py-0.5 rounded text-cyan-400 font-semibold uppercase tracking-wider">
            MVP
          </span>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-sm bg-slate-950/60 border border-cyan-500/20 px-1 py-1 rounded-lg pointer-events-auto">
            <button
              onClick={() => onSelectExperiment?.(1)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                state.currentExperiment === 1
                  ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.4)] scale-105'
                  : 'text-cyan-400 hover:text-cyan-200 hover:bg-cyan-950/30'
              }`}
              title="Switch to Experiment 1: Identify the Acid"
            >
              <FlaskConical className={`w-3.5 h-3.5 ${state.currentExperiment === 1 ? 'animate-pulse' : ''}`} />
              <span>1. Litmus Test</span>
            </button>
            <div className="w-[1px] h-4 bg-cyan-500/20" />
            <button
              onClick={() => onSelectExperiment?.(2)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                state.currentExperiment === 2
                  ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.4)] scale-105'
                  : 'text-cyan-400 hover:text-cyan-200 hover:bg-cyan-950/30'
              }`}
              title="Switch to Experiment 2: Complete the Circuit"
            >
              <Zap className={`w-3.5 h-3.5 ${state.currentExperiment === 2 ? 'animate-pulse' : ''}`} />
              <span>2. Circuit</span>
            </button>
          </div>

          <div className="flex items-center gap-2 bg-purple-950/40 border border-purple-500/20 px-3 py-1 rounded-full text-purple-300 animate-pulse">
            <Award className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-medium">XP:</span>
            <span className="text-sm font-bold tracking-wider">{state.xp}</span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div
              className={`w-2 h-2 rounded-full ${
                connectionState === 'CONNECTED'
                  ? 'bg-emerald-500 animate-ping'
                  : connectionState === 'CONNECTING'
                  ? 'bg-yellow-500 animate-pulse'
                  : 'bg-rose-600'
              }`}
            />
            <span className="font-medium text-cyan-200/80 uppercase tracking-wider">
              {connectionState === 'CONNECTED'
                ? 'Agora Online'
                : connectionState === 'CONNECTING'
                ? 'Connecting...'
                : 'Offline'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Panels Layout */}
      <div className="flex-1 flex min-h-0 justify-between p-4 gap-4">
        {/* Left Panel - Lumi's Lab Notes */}
        <aside className="w-80 flex flex-col bg-slate-950/80 border border-cyan-500/10 rounded-lg pointer-events-auto backdrop-blur-md p-4 text-left">
          <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2 mb-3">
            <Brain className="w-5 h-5 text-cyan-400" />
            <span className="font-bold uppercase tracking-wider text-cyan-100">
              Lumi&apos;s Lab Notes
            </span>
          </div>
          <div className="flex-1 overflow-y-auto pr-1 space-y-3 scrollbar-thin">
            {state.sessionMemory.length === 0 ? (
              <div className="text-xs text-muted-foreground text-cyan-200/40 text-center py-10 italic">
                Lumi has no notes yet. Start interacting with objects...
              </div>
            ) : (
              state.sessionMemory.map((item) => (
                <div
                  key={item.id}
                  className={`text-xs p-2.5 rounded border ${
                    item.isMistake
                      ? 'bg-rose-950/20 border-rose-500/20 text-rose-300'
                      : item.category === 'safety'
                      ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300'
                      : item.category === 'discovery'
                      ? 'bg-yellow-950/20 border-yellow-500/20 text-yellow-300'
                      : 'bg-cyan-950/20 border-cyan-500/20 text-cyan-300'
                  } transition-all duration-300`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold uppercase tracking-wider text-[10px] opacity-75">
                      {item.isMistake ? '⚠ Mistake' : item.category}
                    </span>
                    <span className="text-[9px] opacity-50">{item.timestamp}</span>
                  </div>
                  <p className="leading-relaxed">{item.description}</p>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Center Panel (invisible for 3D clicks, but has status notification overlay) */}
        <div className="flex-1 flex flex-col items-center justify-between py-6">
          {/* Active Lumi Status */}
          <div className="bg-slate-900/60 border border-purple-500/20 px-4 py-2 rounded-full backdrop-blur-sm pointer-events-auto flex items-center gap-3">
            <Volume2 className={`w-4 h-4 ${visualizerState === 'talking' ? 'text-purple-400 animate-bounce' : 'text-cyan-400'}`} />
            <span className="text-xs font-semibold text-cyan-200/90 uppercase tracking-widest">
              LUMI IS {visualizerState.toUpperCase()}
            </span>
          </div>

        </div>

        {/* Right Panel - Mission & Transcript */}
        <aside className="w-80 flex flex-col gap-4">
          {/* Mission panel */}
          <div className="flex-1 flex flex-col bg-slate-950/80 border border-cyan-500/10 rounded-lg pointer-events-auto backdrop-blur-md p-4 text-left">
            <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2 mb-3">
              <Zap className="w-5 h-5 text-cyan-400" />
              <span className="font-bold uppercase tracking-wider text-cyan-100">
                Mission Objectives
              </span>
            </div>

            {state.currentExperiment === 1 ? (
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-cyan-400 tracking-wider uppercase">
                  Identify the Acid
                </h4>
                <ul className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentOne.safetyGogglesWorn ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <span className={state.experimentOne.safetyGogglesWorn ? 'line-through text-cyan-200/50' : ''}>
                      Wear safety goggles
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentOne.sampleATested && state.experimentOne.sampleBTested ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <span className={state.experimentOne.sampleATested && state.experimentOne.sampleBTested ? 'line-through text-cyan-200/50' : ''}>
                      Test Sample A and Sample B
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentOne.sampleATested ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <span className={state.experimentOne.sampleATested ? 'line-through text-cyan-200/50' : ''}>
                      Observe blue litmus color change
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100 font-semibold">
                    {state.experimentOne.completed ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5 animate-pulse" />
                    )}
                    <span className={state.experimentOne.completed ? 'line-through text-cyan-200/50' : ''}>
                      Identify the acid (Verbal or button)
                    </span>
                  </li>
                </ul>

                {!state.experimentOne.completed && state.experimentOne.sampleATested && (
                  <button
                    onClick={onManualSolve}
                    className="w-full mt-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-xs font-bold py-2 rounded text-white shadow-lg pointer-events-auto border border-emerald-400/20 uppercase tracking-widest transition-all"
                  >
                    Complete Experiment 1
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-cyan-400 tracking-wider uppercase">
                  Complete the Circuit
                </h4>
                <ul className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentTwo.batteryConnected ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <span className={state.experimentTwo.batteryConnected ? 'line-through text-cyan-200/50' : ''}>
                      Connect the Battery
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentTwo.bulbConnected ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <span className={state.experimentTwo.bulbConnected ? 'line-through text-cyan-200/50' : ''}>
                      Connect the Bulb
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentTwo.circuitComplete ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <button
                      type="button"
                      onClick={onCompleteCircuitPath}
                      disabled={state.experimentTwo.circuitComplete}
                      className={`text-left font-semibold transition-colors ${
                        state.experimentTwo.circuitComplete
                          ? 'line-through text-cyan-200/50 cursor-default'
                          : 'text-cyan-100 hover:text-cyan-300 underline decoration-cyan-500/50 underline-offset-4'
                      }`}
                      title={state.experimentTwo.circuitComplete ? 'Circuit path connected' : 'Connect the wire path'}
                    >
                      {state.experimentTwo.circuitComplete ? 'Path connected' : 'Complete the path'}
                    </button>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100">
                    {state.experimentTwo.switchOn ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5" />
                    )}
                    <span className={state.experimentTwo.switchOn ? 'line-through text-cyan-200/50' : ''}>
                      Turn on the switch
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs text-cyan-100 font-semibold">
                    {state.experimentTwo.completed ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-cyan-500/40 shrink-0 mt-0.5 animate-pulse" />
                    )}
                    <span className={state.experimentTwo.completed ? 'line-through text-cyan-200/50' : ''}>
                      Explain what happened to Lumi
                    </span>
                  </li>
                </ul>

                {!state.experimentTwo.completed && state.experimentTwo.switchOn && state.experimentTwo.circuitComplete && (
                  <button
                    onClick={onManualSolve}
                    className="w-full mt-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-xs font-bold py-2 rounded text-white shadow-lg pointer-events-auto border border-emerald-400/20 uppercase tracking-widest transition-all animate-pulse"
                  >
                    Complete Experiment 2
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Text chat is grouped with the transcript on the right side. */}
          <form
            onSubmit={handleSendText}
            className="bg-slate-950/90 border border-cyan-500/20 p-2 rounded-lg flex items-center gap-2 pointer-events-auto shadow-lg"
          >
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Message Lumi..."
              className="min-w-0 flex-1 bg-transparent border-0 text-sm text-white placeholder-cyan-500/40 focus:ring-0 focus:outline-none px-2"
            />
            <button
              type="submit"
              className="shrink-0 bg-cyan-500 hover:bg-cyan-600 px-3 py-1 rounded text-xs font-bold transition-colors uppercase tracking-wider"
            >
              Send
            </button>
          </form>

          {/* Transcript Panel (Collapsible) */}
          <div className="bg-slate-950/80 border border-cyan-500/10 rounded-lg pointer-events-auto backdrop-blur-md flex flex-col overflow-hidden max-h-64">
            <button
              onClick={() => setIsTranscriptOpen(!isTranscriptOpen)}
              className="flex items-center justify-between px-4 py-2 border-b border-cyan-500/20 text-xs font-bold uppercase tracking-wider text-cyan-100 hover:bg-slate-900 transition-colors"
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-cyan-400" />
                <span>Live Transcript</span>
              </div>
              {isTranscriptOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>

            {isTranscriptOpen && (
              <div className="flex-1 overflow-y-auto p-2 scrollbar-thin max-h-48 text-left">
                {transcriptPanel}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Final Completion Screen Overlay */}
      {state.isLabComplete && (
        <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-lg flex items-center justify-center pointer-events-auto z-50 p-6 overflow-y-auto">
          <div className="max-w-2xl w-full bg-slate-900 border border-cyan-500/30 rounded-xl p-8 text-left shadow-2xl relative">
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-cyan-950 border border-cyan-400 px-6 py-2 rounded-full shadow-lg">
              <span className="text-lg font-bold tracking-widest text-cyan-400 uppercase">
                🏆 LabQuest Complete
              </span>
            </div>

            <p className="text-center text-cyan-100 text-sm mt-4 mb-6">
              You successfully navigated the virtual 3D science laboratory and completed all experiments!
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="bg-slate-950/50 border border-cyan-500/15 p-4 rounded-lg">
                <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-widest border-b border-cyan-500/10 pb-2 mb-3">
                  🔬 Lumi&apos;s Final Report
                </h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-cyan-200/60">Shield Safety:</span>
                    <span className={`font-bold ${safetyScore === 100 ? 'text-emerald-400' : 'text-yellow-400'}`}>
                      {safetyScore}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-cyan-200/60">Observation:</span>
                    <span className="font-bold text-emerald-400">{observationScore}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-cyan-200/60">Scientific Reasoning:</span>
                    <span className="font-bold text-emerald-400">{reasoningScore}%</span>
                  </div>
                  <div className="flex justify-between border-t border-cyan-500/10 pt-2 font-semibold">
                    <span className="text-cyan-300">Final Earned XP:</span>
                    <span className="text-purple-400">{state.xp} XP</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950/50 border border-cyan-500/15 p-4 rounded-lg">
                <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-widest border-b border-cyan-500/10 pb-2 mb-3">
                  🧠 Things Lumi Remembered
                </h4>
                <ul className="text-xs space-y-2 text-cyan-100 max-h-36 overflow-y-auto scrollbar-thin">
                  {state.sessionMemory.map((item, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className={item.isMistake ? 'text-rose-400 font-bold shrink-0' : 'text-cyan-400 font-bold shrink-0'}>
                        {item.isMistake ? '⚠' : '✓'}
                      </span>
                      <span>{item.description}</span>
                    </li>
                  ))}
                  {state.sessionMemory.length === 0 && (
                    <li className="italic text-cyan-200/30 text-center py-4">No events were stored.</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="bg-cyan-950/20 border border-cyan-500/10 p-4 rounded-lg mb-8">
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-2">
                💡 Key Learnings Verified
              </h4>
              <ul className="text-xs space-y-2 text-cyan-200/80 leading-relaxed">
                <li>• **Identify the Acid**: Acids carry chemical properties that react with litmus dye, turning blue litmus paper red. Sample A is acidic.</li>
                <li>• **Complete the Circuit**: Electric current flows through conductors (wires, switches, filaments). A complete loop connecting the source (battery) to the load (bulb) is mandatory.</li>
              </ul>
            </div>

            <div className="flex justify-center gap-4">
              <button
                onClick={onReset}
                className="bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 text-xs font-bold py-3 px-8 rounded-full border border-cyan-400/20 tracking-widest uppercase transition-all shadow-lg shadow-cyan-500/20 hover:scale-105"
              >
                Restart LabQuest
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
