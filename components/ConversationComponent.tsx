'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import AgoraRTC, {
  useRTCClient,
  useLocalMicrophoneTrack,
  useRemoteUsers,
  useClientEvent,
  useJoin,
  usePublish,
  RemoteUser,
  UID,
} from 'agora-rtc-react';
import {
  AgoraVoiceAI,
  AgoraVoiceAIEvents,
  AgentState,
  MessageSalStatus,
  TranscriptHelperMode,
  TurnStatus,
  type TranscriptHelperItem,
  type UserTranscription,
  type AgentTranscription,
} from 'agora-agent-client-toolkit';
import { MicButtonWithVisualizer } from 'agora-agent-uikit/rtc';
import { DEFAULT_AGENT_UID } from '@/lib/agora';
import {
  getCurrentInProgressMessage,
  getMessageList,
  mapAgentVisualizerState,
  normalizeTimestampMs,
  normalizeTranscript,
} from '@/lib/conversation';
import { MicrophoneSelector } from './MicrophoneSelector';
import {
  getConversationIssueSeverity,
  type ConnectionIssue,
} from './ConversationErrorCard';
import { QuickstartTranscriptPanel } from './QuickstartTranscriptPanel';
import type { ConversationComponentProps } from '@/types/conversation';
import type { QuickstartAgentMetric } from './QuickstartPipelineMetrics';

// LabQuest imports
import { LabHUD } from './LabHUD';
import { INITIAL_STATE, LabState, addMemoryEvent } from '@/lib/labState';

const Lab3D = dynamic(() => import('./Lab3D'), { ssr: false });


// Cap the displayed issues list to avoid overwhelming the UI during a cascade of errors.
const MAX_CONNECTION_ISSUES = 6;

type AgoraRtcWithParameters = typeof AgoraRTC & {
  setParameter?: (key: string, value: unknown) => void;
};

// Payload shape for signaling-level errors forwarded by the agent over RTM.
// The `module` field identifies which backend subsystem (LLM / ASR / TTS) raised the error.
type RtmMessageErrorPayload = {
  object: 'message.error';
  module?: string;
  code?: number;
  message?: string;
  send_ts?: number;
};

// Payload shape for SAL (Session Abstraction Layer) registration status messages.
// VP_REGISTER_FAIL and VP_REGISTER_DUPLICATE indicate RTM channel subscription problems.
type RtmSalStatusPayload = {
  object: 'message.sal_status';
  status?: string;
  timestamp?: number;
};

// Type guard for RTM signaling-level error payloads (object: 'message.error').
function isRtmMessageErrorPayload(
  value: unknown,
): value is RtmMessageErrorPayload {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as { object?: unknown }).object === 'message.error'
  );
}

// Type guard for RTM SAL status payloads (object: 'message.sal_status').
function isRtmSalStatusPayload(value: unknown): value is RtmSalStatusPayload {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as { object?: unknown }).object === 'message.sal_status'
  );
}

export default function ConversationComponent({
  agoraData,
  rtmClient,
  onTokenWillExpire,
  onEndConversation,
}: ConversationComponentProps) {
  const client = useRTCClient();
  const remoteUsers = useRemoteUsers();
  const [isEnabled, setIsEnabled] = useState(true);
  const [isAgentConnected, setIsAgentConnected] = useState(false);

  // Tracks granular RTC connection state for the status dot.
  // Agora states: DISCONNECTED | CONNECTING | CONNECTED | DISCONNECTING | RECONNECTING
  const [connectionState, setConnectionState] = useState<string>('CONNECTING');
  const agentUID = String(DEFAULT_AGENT_UID);
  const [joinedUID, setJoinedUID] = useState<UID>(0);

  // Transcript + agent state — managed with AgoraVoiceAI (see effect below).
  const [rawTranscript, setRawTranscript] = useState<
    TranscriptHelperItem<Partial<UserTranscription | AgentTranscription>>[]
  >([]);
  const [agentState, setAgentState] = useState<AgentState | null>(null);
  const [agentMetrics, setAgentMetrics] = useState<QuickstartAgentMetric[]>([]);
  const [connectionIssues, setConnectionIssues] = useState<ConnectionIssue[]>(
    [],
  );
  const addConnectionIssue = useCallback((issue: ConnectionIssue) => {
    setConnectionIssues((prev) => {
      const isDuplicate = prev.some(
        (x) =>
          x.agentUserId === issue.agentUserId &&
          x.code === issue.code &&
          x.message === issue.message &&
          Math.abs(x.timestamp - issue.timestamp) < 1500,
      );
      if (isDuplicate) return prev;
      return [issue, ...prev].slice(0, MAX_CONNECTION_ISSUES);
    });
  }, []);

  // StrictMode guard: delay `useJoin`'s ready flag until after the fake-unmount
  // cycle completes. React StrictMode fires cleanup synchronously before any
  // setTimeout callback, so the first (fake) mount's timeout is always cancelled.
  // Only the real second mount's timeout fires, meaning useJoin joins exactly once.
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => {
      if (!cancelled) setIsReady(true);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(id);
      setIsReady(false);
    };
  }, []);

  const { isConnected: joinSuccess } = useJoin(
    {
      appid: process.env.NEXT_PUBLIC_AGORA_APP_ID!,
      channel: agoraData.channel,
      token: agoraData.token,
      uid: parseInt(agoraData.uid, 10),
    },
    isReady,
  );

  // Create mic track only after the StrictMode fake-unmount cycle completes (isReady).
  // Passing `true` here creates two tracks in StrictMode — the first publishes, then
  // StrictMode cleanup closes it and the second takes over, causing a ~3s audio gap.
  // isReady uses the same setTimeout(fn,0) pattern as useJoin: StrictMode cleanup fires
  // synchronously before the timeout, so only the real second mount's timer fires.
  // Do NOT pass `isEnabled` — that ties track lifetime to mute state and breaks the Web Audio
  // graph inside MicButtonWithVisualizer. Mute uses track.setEnabled() only.
  const { localMicrophoneTrack } = useLocalMicrophoneTrack(isReady);

  // ENABLE_AUDIO_PTS is a module-level SDK parameter (not on the client instance).
  // It must be set before publishing audio for transcript timing to be accurate.
  useEffect(() => {
    if (!client) return;
    try {
      (AgoraRTC as AgoraRtcWithParameters).setParameter?.(
        'ENABLE_AUDIO_PTS',
        true,
      );
    } catch (error) {
      console.warn('Could not set ENABLE_AUDIO_PTS:', error);
    }
  }, [client]);

  // Track the auto-assigned RTC UID for token renewal and agent invite.
  useEffect(() => {
    if (joinSuccess && client) {
      const uid = client.uid;
      if (uid !== null && uid !== undefined) {
        setJoinedUID(uid);
      }
    }
  }, [joinSuccess, client]);

  // Initialize AgoraVoiceAI once the channel is joined.
  //
  // Gating on `isReady && joinSuccess` is critical for StrictMode safety:
  //   - `isReady` ensures we are past the initial fake-unmount cycle, so this
  //     effect only runs on the real mount (not the discarded fake one).
  //   - Once `isReady` is true, React does NOT double-invoke this effect for
  //     subsequent state changes (`joinSuccess` becoming true). That means
  //     AgoraVoiceAI.init() is called exactly once.
  useEffect(() => {
    if (!isReady || !joinSuccess) return;

    let cancelled = false;

    (async () => {
      try {
        const ai = await AgoraVoiceAI.init({
          rtcEngine: client,
          rtmConfig: { rtmEngine: rtmClient },
          renderMode: TranscriptHelperMode.TEXT,
          enableLog: true,
        });

        if (cancelled) {
          try {
            if (AgoraVoiceAI.getInstance() === ai) {
              // Tear down only the instance created by this effect run.
              ai.unsubscribe();
              ai.destroy();
            }
          } catch {}
          return;
        }

        ai.on(AgoraVoiceAIEvents.TRANSCRIPT_UPDATED, (t) => {
          setRawTranscript([...t]);
        });
        // Agent state drives the visualizer, independent of RTC audio presence.
        ai.on(AgoraVoiceAIEvents.AGENT_STATE_CHANGED, (_, event) =>
          setAgentState(event.state),
        );
        ai.on(AgoraVoiceAIEvents.AGENT_METRICS, (_, metrics) => {
          setAgentMetrics((prev) => [...prev, metrics].slice(-8));
        });
        ai.on(AgoraVoiceAIEvents.MESSAGE_ERROR, (agentUserId, error) => {
          addConnectionIssue({
            id: `${Date.now()}-${agentUserId}-message-error-${error.code}`,
            source: 'rtm',
            agentUserId,
            code: error.code,
            message: error.message,
            timestamp: normalizeTimestampMs(error.timestamp),
          });
        });
        // SAL status: capture raw RTM messages so message.sal_status surfaces even if higher-level events don't.
        ai.on(
          AgoraVoiceAIEvents.MESSAGE_SAL_STATUS,
          (agentUserId, salStatus) => {
            if (
              salStatus.status === MessageSalStatus.VP_REGISTER_FAIL ||
              salStatus.status === MessageSalStatus.VP_REGISTER_DUPLICATE
            ) {
              addConnectionIssue({
                id: `${Date.now()}-${agentUserId}-sal-${salStatus.status}`,
                source: 'rtm',
                agentUserId,
                code: salStatus.status,
                message: `SAL status: ${salStatus.status}`,
                timestamp: normalizeTimestampMs(salStatus.timestamp),
              });
            }
          },
        );
        // Agent error: capture raw RTM messages so message.error surfaces even if higher-level events don't.
        ai.on(AgoraVoiceAIEvents.AGENT_ERROR, (agentUserId, error) => {
          addConnectionIssue({
            id: `${Date.now()}-${agentUserId}-agent-error-${error.code}`,
            source: 'agent',
            agentUserId,
            code: error.code,
            message: `${error.type}: ${error.message}`,
            timestamp: normalizeTimestampMs(error.timestamp),
          });
        });
        // subscribeMessage binds the toolkit to both RTC stream messages and RTM payloads.
        ai.subscribeMessage(agoraData.channel);
      } catch (error) {
        if (!cancelled) {
          console.error('[AgoraVoiceAI] init failed:', error);
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        const ai = AgoraVoiceAI.getInstance();
        if (ai) {
          ai.unsubscribe();
          ai.destroy();
        }
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, joinSuccess]);

  // Raw RTM parsing is kept as a fallback for signaling-level errors and SAL status.
  useEffect(() => {
    const handleRtmMessage = (event: {
      message: string | Uint8Array;
      publisher: string;
    }) => {
      const payloadText =
        typeof event.message === 'string'
          ? event.message
          : new TextDecoder().decode(event.message);

      let parsed: unknown;
      try {
        parsed = JSON.parse(payloadText);
      } catch {
        return;
      }

      if (isRtmMessageErrorPayload(parsed)) {
        const p = parsed;
        addConnectionIssue({
          id: `${Date.now()}-${event.publisher}-rtm-msg-error-${p.code ?? 'unknown'}`,
          source: 'rtm-signaling',
          agentUserId: event.publisher,
          code: p.code ?? 'unknown',
          message: `${p.module ?? 'unknown'}: ${p.message ?? 'Unknown signaling error'}`,
          timestamp: normalizeTimestampMs(p.send_ts ?? Date.now()),
        });
        return;
      }

      if (isRtmSalStatusPayload(parsed)) {
        const p = parsed;
        if (
          p.status === 'VP_REGISTER_FAIL' ||
          p.status === 'VP_REGISTER_DUPLICATE'
        ) {
          addConnectionIssue({
            id: `${Date.now()}-${event.publisher}-rtm-sal-${p.status}`,
            source: 'rtm-signaling',
            agentUserId: event.publisher,
            code: p.status,
            message: `SAL status: ${p.status}`,
            timestamp: normalizeTimestampMs(p.timestamp ?? Date.now()),
          });
        }
      }
    };

    rtmClient.addEventListener('message', handleRtmMessage);
    return () => {
      rtmClient.removeEventListener('message', handleRtmMessage);
    };
  }, [rtmClient, addConnectionIssue]);

  // The toolkit uses uid="0" for local user speech — remap to actual RTC UID
  // so the transcript panel renders user messages on the correct side.
  // Also normalize punctuation spacing for display when upstream text arrives compacted.
  const transcript = useMemo(() => {
    return normalizeTranscript(rawTranscript, String(client.uid));
  }, [rawTranscript, client.uid]);

  // Completed (END + INTERRUPTED) messages shown as history.
  // INTERRUPTED must be included — if the agent's first turn is cut off,
  // messageList stays empty and the first interrupted turn is never shown.
  const messageList = useMemo(() => getMessageList(transcript), [transcript]);

  const currentInProgressMessage = useMemo(() => {
    // The live partial turn renders separately from the completed history list.
    return getCurrentInProgressMessage(transcript);
  }, [transcript]);

  // Publish local mic once the track exists; usePublish waits for RTC connection.
  usePublish([localMicrophoneTrack]);

  useClientEvent(client, 'user-joined', (user) => {
    if (user.uid.toString() === agentUID) setIsAgentConnected(true);
  });

  useClientEvent(client, 'user-left', (user) => {
    if (user.uid.toString() === agentUID) setIsAgentConnected(false);
  });

  // Sync isAgentConnected with remoteUsers (covers cases where user-joined/left are missed)
  useEffect(() => {
    const isAgentInRemoteUsers = remoteUsers.some(
      (user) => user.uid.toString() === agentUID,
    );
    setIsAgentConnected(isAgentInRemoteUsers);
  }, [remoteUsers, agentUID]);

  useClientEvent(client, 'connection-state-change', (curState) => {
    setConnectionState(curState);
  });



  const visualizerState = useMemo(
    () =>
      mapAgentVisualizerState(agentState, isAgentConnected, connectionState),
    [agentState, isAgentConnected, connectionState],
  );

  /**
   * Mute/unmute via track.setEnabled() only — usePublish owns publish state.
   * If we also unpublish in the toggle, usePublish and the button fight each other
   * and break the MicButtonWithVisualizer Web Audio graph.
   */
  const handleMicToggle = useCallback(async () => {
    const next = !isEnabled;
    const track = localMicrophoneTrack;
    if (!track) {
      setIsEnabled(next);
      return;
    }
    try {
      await track.setEnabled(next);
      setIsEnabled(next);
    } catch (error) {
      console.error('Failed to toggle microphone:', error);
    }
  }, [isEnabled, localMicrophoneTrack]);

  const handleTokenWillExpire = useCallback(async () => {
    if (!onTokenWillExpire || !joinedUID) return;
    try {
      // RTC and RTM renew independently, but the quickstart fetches both in one request.
      const { rtcToken, rtmToken } = await onTokenWillExpire(
        joinedUID.toString(),
      );
      await client?.renewToken(rtcToken);
      await rtmClient.renewToken(rtmToken);
    } catch (error) {
      console.error('Failed to renew Agora token:', error);
    }
  }, [client, onTokenWillExpire, joinedUID, rtmClient]);

  useClientEvent(client, 'token-privilege-will-expire', handleTokenWillExpire);

  // --- LabQuest Game State & Event Handlers ---
  const [labState, setLabState] = useState<LabState>(INITIAL_STATE);
  const [selectedTool, setSelectedTool] = useState<'litmus' | 'dropper' | null>(null);

  const sendAgentAction = useCallback(
    async (text: string) => {
      if (!agoraData.agentId) return;
      try {
        await fetch('/api/agent-action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentId: agoraData.agentId,
            text,
            channelName: agoraData.channel,
          }),
        });
      } catch (err) {
        console.error('Failed to trigger agent action:', err);
      }
    },
    [agoraData.agentId, agoraData.channel]
  );

  const handleWearGoggles = useCallback(async () => {
    setLabState((prev) => {
      const updatedMemory = addMemoryEvent(
        prev.sessionMemory,
        'Wore safety goggles before starting chemical experiments',
        'safety'
      );
      return {
        ...prev,
        xp: prev.xp + 20,
        experimentOne: {
          ...prev.experimentOne,
          safetyGogglesWorn: true,
        },
        sessionMemory: updatedMemory,
      };
    });
    await sendAgentAction(
      '[SYSTEM UPDATE: The student just put on their safety goggles. Acknowledge this encouragingly and tell them they can now select the litmus paper to test the samples.]'
    );
  }, [sendAgentAction]);

  const handleSafetyWarning = useCallback(async (sample: string) => {
    setLabState((prev) => {
      const updatedMemory = addMemoryEvent(
        prev.sessionMemory,
        `Attempted to touch Sample ${sample} without wearing safety goggles`,
        'safety',
        true
      );
      return {
        ...prev,
        sessionMemory: updatedMemory,
      };
    });
    await sendAgentAction(
      `[SYSTEM UPDATE: The student attempted to touch Sample ${sample} without wearing safety goggles! Intervene immediately, warn them about laboratory safety, and tell them to wear safety goggles first.]`
    );
  }, [sendAgentAction]);

  const handleTestSample = useCallback(async (sample: 'A' | 'B') => {
    if (sample === 'A') {
      setLabState((prev) => {
        const updatedMemory = addMemoryEvent(
          prev.sessionMemory,
          'Tested Sample A: Litmus paper turned red (acidic)',
          'discovery'
        );
        return {
          ...prev,
          xp: prev.xp + 50,
          experimentOne: {
            ...prev.experimentOne,
            sampleATested: true,
            sampleAResult: 'acidic',
          },
          sessionMemory: updatedMemory,
        };
      });
      await sendAgentAction(
        '[SYSTEM UPDATE: The student tested Sample A. The blue litmus paper turned RED! Ask them what this indicates about Sample A, but do not give the answer away.]'
      );
    } else {
      setLabState((prev) => {
        const updatedMemory = addMemoryEvent(
          prev.sessionMemory,
          'Tested Sample B: Litmus paper stayed blue (not acidic)',
          'discovery'
        );
        return {
          ...prev,
          xp: prev.xp + 50,
          experimentOne: {
            ...prev.experimentOne,
            sampleBTested: true,
            sampleBResult: 'not_acidic',
          },
          sessionMemory: updatedMemory,
        };
      });
      await sendAgentAction(
        '[SYSTEM UPDATE: The student tested Sample B. The blue litmus paper stayed blue (no change). Suggest they compare the result of Sample A and Sample B.]'
      );
    }
  }, [sendAgentAction]);

  const handleSolveExperimentOne = useCallback(async () => {
    setLabState((prev) => {
      if (prev.experimentOne.completed) return prev;
      const updatedMemory = addMemoryEvent(
        prev.sessionMemory,
        'Correctly identified Sample A as the acid',
        'action'
      );
      return {
        ...prev,
        xp: prev.xp + 100,
        currentExperiment: 2,
        experimentOne: {
          ...prev.experimentOne,
          completed: true,
        },
        sessionMemory: updatedMemory,
      };
    });
    await sendAgentAction(
      '[SYSTEM UPDATE: The student correctly identified Sample A as acidic (+100 XP awarded). Experiment 1 is complete! Transition the table to Experiment 2: Complete the Circuit. Introduce the circuit components (battery, bulb, wires, switch) and recall what happened in Experiment 1 (safety mistake or success).]'
    );
  }, [sendAgentAction]);

  const handleToggleCircuitElement = useCallback(async (element: 'battery' | 'bulb' | 'wires' | 'switch') => {
    setLabState((prev) => {
      const nextExpTwo = { ...prev.experimentTwo };
      let xpEarned = 0;
      let note = '';

      if (element === 'battery') {
        if (!nextExpTwo.batteryConnected) {
          xpEarned = 10;
          note = 'Connected battery to the circuit';
        }
        nextExpTwo.batteryConnected = !nextExpTwo.batteryConnected;
      } else if (element === 'bulb') {
        if (!nextExpTwo.bulbConnected) {
          xpEarned = 10;
          note = 'Connected bulb socket to the circuit';
        }
        nextExpTwo.bulbConnected = !nextExpTwo.bulbConnected;
      } else if (element === 'wires') {
        if (!nextExpTwo.circuitComplete) {
          xpEarned = 50;
          note = 'Connected wires to establish complete electrical path';
        }
        nextExpTwo.circuitComplete = !nextExpTwo.circuitComplete;
      } else if (element === 'switch') {
        nextExpTwo.switchOn = !nextExpTwo.switchOn;
        note = nextExpTwo.switchOn ? 'Toggled switch to ON' : 'Toggled switch to OFF';
      }

      // Check if circuit is complete and switch turned on
      const isCircuitFullyComplete = nextExpTwo.batteryConnected && nextExpTwo.bulbConnected && nextExpTwo.circuitComplete;
      const isLit = isCircuitFullyComplete && nextExpTwo.switchOn;

      let updatedMemory = prev.sessionMemory;
      if (note) {
        updatedMemory = addMemoryEvent(updatedMemory, note, 'action');
      }

      if (isLit) {
        updatedMemory = addMemoryEvent(updatedMemory, 'Bulb lit up successfully!', 'discovery');
        xpEarned += 100;
        sendAgentAction(
          '[SYSTEM UPDATE: The student successfully completed the circuit and the bulb lit up! Ask them to explain why it only works when there is a complete path. Do not explain it for them.]'
        );
      } else if (element === 'switch' && nextExpTwo.switchOn && !isCircuitFullyComplete) {
        updatedMemory = addMemoryEvent(updatedMemory, 'Toggled switch but bulb did not light (incomplete path)', 'safety', true);
        sendAgentAction(
          `[SYSTEM UPDATE: The student turned on the switch, but the bulb remained dark. Connection status: batteryConnected=${nextExpTwo.batteryConnected}, bulbConnected=${nextExpTwo.bulbConnected}, pathConnected=${nextExpTwo.circuitComplete}. Ask them to find the missing path component.]`
        );
      }

      return {
        ...prev,
        xp: prev.xp + xpEarned,
        experimentTwo: nextExpTwo,
        sessionMemory: updatedMemory,
      };
    });
  }, [sendAgentAction]);

  const handleSolveExperimentTwo = useCallback(async () => {
    setLabState((prev) => {
      if (prev.experimentTwo.completed) return prev;
      const updatedMemory = addMemoryEvent(
        prev.sessionMemory,
        'Explained electrical flow and completed both experiments!',
        'action'
      );
      return {
        ...prev,
        xp: prev.xp + 200,
        isLabComplete: true,
        experimentTwo: {
          ...prev.experimentTwo,
          completed: true,
        },
        sessionMemory: updatedMemory,
      };
    });
    await sendAgentAction(
      '[SYSTEM UPDATE: The student explained the circuit correctly (+200 XP awarded). Both experiments are complete! Congratulate them on graduating LabQuest and tell them to check their final report on the screen.]'
    );
  }, [sendAgentAction]);

  const handleSelectExperiment = useCallback(async (exp: 1 | 2) => {
    setLabState((prev) => ({
      ...prev,
      currentExperiment: exp,
    }));
    await sendAgentAction(
      `[SYSTEM UPDATE: The student manually switched to Experiment ${exp === 1 ? '1: Identify the Acid' : '2: Complete the Circuit'}. Lumi should acknowledge this transition and prompt the student appropriately based on the selected experiment's goals.]`
    );
  }, [sendAgentAction]);

  const handleReset = useCallback(async () => {
    setLabState(INITIAL_STATE);
    await sendAgentAction(
      '[SYSTEM UPDATE: The lab has been reset. Introduce yourself as Lumi again and ask the student if they are ready to begin.]'
    );
  }, [sendAgentAction]);

  const handleAddMessage = useCallback(async (msg: string) => {
    await sendAgentAction(msg);
  }, [sendAgentAction]);

  // Transcript monitoring for verbal confirmation of correctness
  useEffect(() => {
    if (transcript.length === 0) return;
    const lastItem = transcript[transcript.length - 1];

    if (lastItem.status !== TurnStatus.END && lastItem.status !== TurnStatus.INTERRUPTED) {
      return;
    }

    const text = (lastItem.text || '').toLowerCase();
    const isLumi = lastItem.uid === agentUID;

    if (isLumi) {
      // Check Experiment 1 correct response
      if (labState.currentExperiment === 1 && !labState.experimentOne.completed && labState.experimentOne.sampleATested) {
        if (
          text.includes('correct') ||
          text.includes('perfect') ||
          text.includes('exactly') ||
          text.includes('spot on') ||
          text.includes('right') ||
          text.includes('acidic')
        ) {
          handleSolveExperimentOne();
        }
      }

      // Check Experiment 2 correct response
      if (labState.currentExperiment === 2 && !labState.experimentTwo.completed && labState.experimentTwo.switchOn && labState.experimentTwo.batteryConnected && labState.experimentTwo.bulbConnected && labState.experimentTwo.circuitComplete) {
        if (
          text.includes('correct') ||
          text.includes('perfect') ||
          text.includes('exactly') ||
          text.includes('spot on') ||
          text.includes('congrats') ||
          text.includes('complete') ||
          text.includes('finished') ||
          text.includes('bulb lit')
        ) {
          handleSolveExperimentTwo();
        }
      }
    }
  }, [transcript, labState, agentUID, handleSolveExperimentOne, handleSolveExperimentTwo]);

  const handleEndConversation = useCallback(async () => {
    onEndConversation();
  }, [onEndConversation]);

  return (
    <div className="relative flex flex-col w-full h-full min-h-screen bg-slate-950 text-white overflow-hidden">
      {/* 3D Lab Canvas */}
      <div className="absolute inset-0 z-0 pointer-events-auto">
        <Lab3D
          state={labState}
          visualizerState={visualizerState}
          onWearGoggles={handleWearGoggles}
          onSelectTool={setSelectedTool}
          selectedTool={selectedTool}
          onTestSample={handleTestSample}
          onSafetyWarning={handleSafetyWarning}
          onToggleCircuitElement={handleToggleCircuitElement}
        />
      </div>

      {/* LabHUD Layout */}
      <LabHUD
        state={labState}
        connectionState={connectionState}
        isAgentConnected={isAgentConnected}
        visualizerState={visualizerState}
        transcriptPanel={
          <QuickstartTranscriptPanel
            messageList={messageList}
            currentInProgressMessage={currentInProgressMessage}
            agentUID={agentUID}
          />
        }
        onReset={handleReset}
        onManualSolve={
          labState.currentExperiment === 1
            ? handleSolveExperimentOne
            : handleSolveExperimentTwo
        }
        onCompleteCircuitPath={() => handleToggleCircuitElement('wires')}
        onAddMessage={handleAddMessage}
        onSelectExperiment={handleSelectExperiment}
      />

      {/* Centered Voice Controls Drawer */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-4 bg-slate-950/90 border border-cyan-500/20 px-5 py-2.5 rounded-full backdrop-blur shadow-2xl">
        <div className="conversation-mic-host flex items-center justify-center">
          <MicButtonWithVisualizer
            isEnabled={isEnabled}
            setIsEnabled={setIsEnabled}
            track={localMicrophoneTrack}
            onToggle={handleMicToggle}
            className="overflow-visible"
            aria-label={isEnabled ? 'Mute microphone' : 'Unmute microphone'}
            enabledColor="hsl(var(--primary))"
            disabledColor="hsl(var(--destructive))"
          />
        </div>
        <MicrophoneSelector localMicrophoneTrack={localMicrophoneTrack} />

        <div className="w-[1px] h-6 bg-cyan-500/20" />

        <button
          onClick={handleEndConversation}
          className="bg-rose-950/60 hover:bg-rose-900 border border-rose-500/30 text-rose-300 text-xs font-semibold px-4 py-2 rounded-full transition-all tracking-wider uppercase"
        >
          Exit Lab
        </button>
      </div>

      {/* Remote sound output users */}
      {remoteUsers.map((user) => (
        <div key={user.uid} className="hidden">
          <RemoteUser user={user} />
        </div>
      ))}
    </div>
  );

}
