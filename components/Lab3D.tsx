'use client';

import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import * as THREE from 'three';
import { LabState } from '@/lib/labState';

interface Lab3DProps {
  state: LabState;
  visualizerState: string;
  onWearGoggles: () => void;
  onSelectTool: (tool: 'litmus' | 'dropper' | null) => void;
  selectedTool: 'litmus' | 'dropper' | null;
  onTestSample: (sample: 'A' | 'B') => void;
  onSafetyWarning: (sample: string) => void;
  onToggleCircuitElement: (element: 'battery' | 'bulb' | 'wires' | 'switch') => void;
}

/* ─── Floating Lumi Orb (small, side-positioned) ─── */
function LumiOrb({ visualizerState }: { visualizerState: string }) {
  const orbRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  let coreColor = '#22d3ee';
  let emissiveColor = '#06b6d4';
  let pulseSpeed = 1.5;

  if (visualizerState === 'talking') {
    coreColor = '#34d399';
    emissiveColor = '#059669';
    pulseSpeed = 4.0;
  } else if (visualizerState === 'analyzing') {
    coreColor = '#c084fc';
    emissiveColor = '#9333ea';
    pulseSpeed = 6.0;
  } else if (visualizerState === 'listening') {
    coreColor = '#60a5fa';
    emissiveColor = '#2563eb';
    pulseSpeed = 3.0;
  }

  useFrame((s) => {
    const t = s.clock.getElapsedTime();
    if (orbRef.current) {
      orbRef.current.position.y = 2.4 + Math.sin(t * 1.5) * 0.08;
    }
    if (coreRef.current) {
      const p = 1.0 + Math.sin(t * pulseSpeed) * 0.06;
      coreRef.current.scale.set(p, p, p);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 1.2;
    }
  });

  return (
    <group ref={orbRef} position={[1.6, 2.4, -0.5]}>
      <pointLight color={coreColor} intensity={1.5} distance={3} decay={2} />
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.15, 24, 24]} />
        <meshStandardMaterial color={coreColor} emissive={emissiveColor} emissiveIntensity={1.5} roughness={0.1} metalness={0.8} />
      </mesh>
      {/* Eyes */}
      <mesh position={[0.04, 0.03, 0.13]}>
        <sphereGeometry args={[0.018, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-0.04, 0.03, 0.13]}>
        <sphereGeometry args={[0.018, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh ref={ringRef} rotation={[0.6, 0.3, 0]}>
        <torusGeometry args={[0.25, 0.008, 8, 48]} />
        <meshStandardMaterial color={coreColor} emissive={emissiveColor} emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

/* ─── Lab Room (walls, floor, ceiling, shelves) ─── */
function LabRoom() {
  return (
    <group>
      {/* Floor — light gray tiles */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#d1d5db" roughness={0.4} metalness={0.1} />
      </mesh>
      {/* Floor grid lines */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#9ca3af" wireframe />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, 2, -3]} receiveShadow>
        <planeGeometry args={[8, 4]} />
        <meshStandardMaterial color="#e8edf2" roughness={0.6} />
      </mesh>

      {/* Left wall */}
      <mesh position={[-4, 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[6, 4]} />
        <meshStandardMaterial color="#e0e7ef" roughness={0.6} />
      </mesh>

      {/* Right wall */}
      <mesh position={[4, 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[6, 4]} />
        <meshStandardMaterial color="#e0e7ef" roughness={0.6} />
      </mesh>

      {/* Wall accent stripe (teal lab stripe) */}
      <mesh position={[0, 1.2, -2.98]}>
        <planeGeometry args={[8, 0.08]} />
        <meshBasicMaterial color="#14b8a6" />
      </mesh>
      <mesh position={[-3.98, 1.2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[6, 0.08]} />
        <meshBasicMaterial color="#14b8a6" />
      </mesh>

      {/* Ceiling fluorescent light panels */}
      <mesh position={[-1, 3.95, -0.5]}>
        <boxGeometry args={[1.5, 0.04, 0.3]} />
        <meshStandardMaterial color="#ffffff" emissive="#f0f9ff" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[1, 3.95, -0.5]}>
        <boxGeometry args={[1.5, 0.04, 0.3]} />
        <meshStandardMaterial color="#ffffff" emissive="#f0f9ff" emissiveIntensity={0.8} />
      </mesh>

      {/* Back wall shelf */}
      <mesh position={[2, 2.2, -2.9]}>
        <boxGeometry args={[2, 0.05, 0.35]} />
        <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Shelf bottles (decorative) */}
      {[1.4, 1.7, 2.0, 2.4, 2.7].map((x, i) => (
        <group key={i} position={[x, 2.35, -2.8]}>
          <mesh>
            <cylinderGeometry args={[0.04, 0.04, 0.18, 8]} />
            <meshStandardMaterial
              color={['#3b82f6', '#22c55e', '#ef4444', '#eab308', '#8b5cf6'][i]}
              transparent opacity={0.6}
            />
          </mesh>
        </group>
      ))}

      {/* Lab poster on left wall */}
      <mesh position={[-3.96, 2.5, -1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.2, 0.8]} />
        <meshStandardMaterial color="#dbeafe" />
      </mesh>
      <mesh position={[-3.95, 2.5, -1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.1, 0.7]} />
        <meshStandardMaterial color="#eff6ff" />
      </mesh>
    </group>
  );
}

/* ─── Lab Table ─── */
function LabTable() {
  return (
    <group position={[0, 0, 0]}>
      {/* Table surface */}
      <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.06, 1.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.5} />
      </mesh>
      {/* Teal edge glow strip */}
      <mesh position={[0, 0.88, 0.6]}>
        <boxGeometry args={[2.4, 0.01, 0.01]} />
        <meshBasicMaterial color="#14b8a6" />
      </mesh>
      <mesh position={[0, 0.88, -0.6]}>
        <boxGeometry args={[2.4, 0.01, 0.01]} />
        <meshBasicMaterial color="#14b8a6" />
      </mesh>
      {/* Table legs */}
      {[[-1.05, 0.42, 0.5], [1.05, 0.42, 0.5], [-1.05, 0.42, -0.5], [1.05, 0.42, -0.5]].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]}>
          <cylinderGeometry args={[0.04, 0.04, 0.84, 8]} />
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

/* ─── Labels (Text placeholders using small colored boxes) ─── */
function Label({ text, position, color = '#1e293b', bgColor = '#ffffff' }: { text: string; position: [number, number, number]; color?: string; bgColor?: string }) {
  return (
    <group position={position}>
      <mesh>
        <planeGeometry args={[0.18, 0.08]} />
        <meshBasicMaterial color={bgColor} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[0.16, 0.06]} />
        <meshBasicMaterial color={color} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function LitmusResult({
  position,
  color,
  label,
}: {
  position: [number, number, number];
  color: string;
  label: string;
}) {
  return (
    <group position={position}>
      {/* The coloured strip is displayed on the front of the tested beaker. */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.07, 0.19, 0.008]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
      </mesh>
      <Text position={[0, 0.16, 0.01]} fontSize={0.03} color={color} anchorX="center" anchorY="middle">
        {label}
      </Text>
    </group>
  );
}

/* ─── Experiment 1: Identify the Acid ─── */
interface ExpOneProps {
  state: LabState;
  onWearGoggles: () => void;
  onSelectTool: (tool: 'litmus' | 'dropper' | null) => void;
  selectedTool: 'litmus' | 'dropper' | null;
  onTestSample: (sample: 'A' | 'B') => void;
  onSafetyWarning: (sample: string) => void;
}

function ExperimentOne({ state, onWearGoggles, onSelectTool, selectedTool, onTestSample, onSafetyWarning }: ExpOneProps) {
  const handleSampleClick = (sample: 'A' | 'B') => {
    if (!state.experimentOne.safetyGogglesWorn) {
      onSafetyWarning(sample);
      return;
    }

    // The beaker is the clear test target.  Selecting the paper remains a visual cue,
    // but it is no longer a hidden prerequisite that makes a beaker click appear broken.
    onTestSample(sample);
    onSelectTool(null);
  };

  const aTested = state.experimentOne.sampleATested;

  return (
    <group>
      {/* Safety Goggles */}
      {!state.experimentOne.safetyGogglesWorn ? (
        <group
          position={[0.8, 0.93, 0.32]}
          onClick={(e) => { e.stopPropagation(); onWearGoggles(); }}
        >
          {/* Two recognisable, top-facing goggle lenses with a bridge and elastic strap. */}
          {[-0.075, 0.075].map((x) => (
            <group key={x} position={[x, 0.03, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 1]}>
                <torusGeometry args={[0.055, 0.012, 10, 20]} />
                <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.45} metalness={0.5} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.115, 0.012, 0.082]} />
                <meshPhysicalMaterial color="#67e8f9" transparent opacity={0.35} roughness={0.05} transmission={0.85} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[0.045, 0.015, 0.02]} />
            <meshStandardMaterial color="#0891b2" />
          </mesh>
          <mesh position={[0, 0.015, -0.08]}>
            <torusGeometry args={[0.16, 0.009, 8, 24]} />
            <meshStandardMaterial color="#164e63" />
          </mesh>
          <Text position={[0, 0.12, 0.02]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.035} color="#67e8f9" anchorX="center">
            GOGGLES
          </Text>
          {/* Glow ring */}
          <pointLight color="#22d3ee" intensity={0.8} distance={0.8} />
        </group>
      ) : (
        /* Worn indicator: small green check on table corner */
        <mesh position={[0.85, 0.91, 0.3]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshBasicMaterial color="#22c55e" />
        </mesh>
      )}

      {/* Litmus Paper Strip */}
      <group
        position={[0, 0.91, 0.35]}
        onClick={(e) => { e.stopPropagation(); onSelectTool(selectedTool === 'litmus' ? null : 'litmus'); }}
      >
        <mesh rotation={[0, 0, 0.1]}>
          <boxGeometry args={[0.06, 0.25, 0.003]} />
          <meshStandardMaterial
            color={selectedTool === 'litmus' ? '#e2e8f0' : '#3b82f6'}
            emissive={selectedTool === 'litmus' ? '#22d3ee' : '#000000'}
            emissiveIntensity={selectedTool === 'litmus' ? 1.0 : 0}
          />
        </mesh>
        {selectedTool === 'litmus' && (
          <pointLight color="#22d3ee" intensity={0.6} distance={0.6} />
        )}
      </group>

      {/* Beaker A */}
      <group position={[-0.5, 0.88, 0]} onClick={() => handleSampleClick('A')}>
        {/* Glass cylinder */}
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.15, 0.125, 0.3, 24, 1, true]} />
          <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.26} roughness={0.05} transmission={0.85} thickness={0.04} side={THREE.DoubleSide} />
        </mesh>
        {/* Base */}
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.025, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.1} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.15, 0.008, 8, 24]} />
          <meshStandardMaterial color="#bae6fd" metalness={0.25} />
        </mesh>
        {/* Liquid */}
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.122, 0.122, 0.15, 24]} />
          <meshStandardMaterial
            color={aTested ? '#ef4444' : '#93c5fd'}
            emissive={aTested ? '#dc2626' : '#1d4ed8'}
            emissiveIntensity={aTested ? 0.6 : 0.1}
            transparent opacity={0.7}
          />
        </mesh>
        {aTested && <pointLight color="#ef4444" intensity={0.8} distance={1.5} />}
        <Label text="A" position={[0, 0.16, 0.145]} bgColor="#ffffff" color={aTested ? '#ef4444' : '#3b82f6'} />
        <Text position={[0, 0.16, 0.151]} fontSize={0.045} color={aTested ? '#dc2626' : '#1d4ed8'} anchorX="center" anchorY="middle">
          A
        </Text>
        {aTested && <LitmusResult position={[0, 0.12, 0.165]} color="#ef4444" label="ACIDIC" />}
      </group>

      {/* Beaker B */}
      <group position={[0.5, 0.88, 0]} onClick={() => handleSampleClick('B')}>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.15, 0.125, 0.3, 24, 1, true]} />
          <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.26} roughness={0.05} transmission={0.85} thickness={0.04} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.025, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.1} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.15, 0.008, 8, 24]} />
          <meshStandardMaterial color="#bae6fd" metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.122, 0.122, 0.15, 24]} />
          <meshStandardMaterial color="#93c5fd" emissive="#1d4ed8" emissiveIntensity={0.1} transparent opacity={0.7} />
        </mesh>
        <Label text="B" position={[0, 0.16, 0.145]} bgColor="#ffffff" color="#3b82f6" />
        <Text position={[0, 0.16, 0.151]} fontSize={0.045} color="#1d4ed8" anchorX="center" anchorY="middle">
          B
        </Text>
        {state.experimentOne.sampleBTested && <LitmusResult position={[0, 0.12, 0.165]} color="#2563eb" label="BASIC" />}
      </group>

      {/* Dropper */}
      <group position={[-0.85, 0.93, 0.1]} rotation={[0, 0, -0.35]}>
        <mesh>
          <cylinderGeometry args={[0.018, 0.018, 0.2, 12]} />
          <meshStandardMaterial color="#e2e8f0" transparent opacity={0.75} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#0f172a" roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.018, 0.06, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.6} />
        </mesh>
      </group>

      {/* Empty beaker (wash) */}
      <group position={[-0.85, 0.88, -0.25]}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.08, 0.07, 0.2, 12, 1, true]} />
          <meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.12} roughness={0.1} transmission={0.9} />
        </mesh>
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.02, 12]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      </group>
    </group>
  );
}

/* ─── Experiment 2: Complete the Circuit ─── */
interface ExpTwoProps {
  state: LabState;
  onToggleCircuitElement: (element: 'battery' | 'bulb' | 'wires' | 'switch') => void;
}

interface CircuitWireProps {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
}

/** A cylinder is used so each lead visibly reaches its component terminal. */
function CircuitWire({ from, to, color }: CircuitWireProps) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const midpoint = start.clone().add(end).multiplyScalar(0.5);
  const orientation = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.clone().normalize(),
  );

  return (
    <mesh position={midpoint} quaternion={orientation}>
      <cylinderGeometry args={[0.018, 0.018, direction.length(), 12]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.28} metalness={0.65} roughness={0.3} />
    </mesh>
  );
}

function ExperimentTwo({ state, onToggleCircuitElement }: ExpTwoProps) {
  const isLit = state.experimentTwo.circuitComplete && state.experimentTwo.switchOn && state.experimentTwo.batteryConnected && state.experimentTwo.bulbConnected;
  const wireColor = state.experimentTwo.circuitComplete ? '#22c55e' : '#64748b';

  return (
    <group>
      {/* Battery */}
      <group position={[-0.7, 0.91, 0.15]} onClick={(e) => { e.stopPropagation(); onToggleCircuitElement('battery'); }}>
        <mesh>
          <boxGeometry args={[0.28, 0.14, 0.16]} />
          <meshStandardMaterial color={state.experimentTwo.batteryConnected ? '#1e293b' : '#64748b'} roughness={0.5} />
        </mesh>
        {/* + terminal */}
        <mesh position={[-0.1, 0.09, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.04, 8]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
        {/* - terminal */}
        <mesh position={[0.1, 0.09, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.04, 8]} />
          <meshBasicMaterial color="#3b82f6" />
        </mesh>
        {state.experimentTwo.batteryConnected && <pointLight color="#22c55e" intensity={0.3} distance={0.5} />}
      </group>

      {/* Bulb */}
      <group position={[0.0, 0.91, -0.3]} onClick={(e) => { e.stopPropagation(); onToggleCircuitElement('bulb'); }}>
        {/* Socket */}
        <mesh>
          <cylinderGeometry args={[0.06, 0.07, 0.08, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Glass bulb */}
        <mesh position={[0, 0.1, 0]}>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshPhysicalMaterial
            color={isLit ? '#fef08a' : '#f1f5f9'}
            emissive={isLit ? '#eab308' : '#000000'}
            emissiveIntensity={isLit ? 3.5 : 0}
            transparent opacity={isLit ? 0.9 : 0.4}
            roughness={0.1}
            transmission={isLit ? 0 : 0.8}
          />
        </mesh>
        {isLit && <pointLight color="#fbbf24" intensity={4} distance={4} decay={1.5} position={[0, 0.1, 0]} />}
      </group>

      {/* Switch */}
      <group position={[0.7, 0.91, 0.15]} onClick={(e) => { e.stopPropagation(); onToggleCircuitElement('switch'); }}>
        <mesh>
          <boxGeometry args={[0.2, 0.06, 0.14]} />
          <meshStandardMaterial color="#334155" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[state.experimentTwo.switchOn ? -0.5 : 0.5, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.1, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.04, 0.05]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshBasicMaterial color={state.experimentTwo.switchOn ? '#22c55e' : '#ef4444'} />
        </mesh>
      </group>

      {/* Wires */}
      <group onClick={(e) => { e.stopPropagation(); onToggleCircuitElement('wires'); }}>
        {/* The three leads form one clear, closed loop: battery -> switch -> bulb -> battery. */}
        <CircuitWire from={[-0.6, 1.02, 0.15]} to={[0.6, 0.98, 0.15]} color={wireColor} />
        <CircuitWire from={[0.8, 0.98, 0.15]} to={[0.06, 0.96, -0.3]} color={wireColor} />
        <CircuitWire from={[-0.06, 0.96, -0.3]} to={[-0.8, 1.02, 0.15]} color={wireColor} />

        {/* Generous, transparent hit target makes the path selectable without changing the circuit logic. */}
        <mesh position={[0, 0.88, -0.07]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.9, 0.9]} />
          <meshBasicMaterial transparent opacity={0.001} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/* ─── Main 3D Lab Canvas ─── */
export default function Lab3D({
  state,
  visualizerState,
  onWearGoggles,
  onSelectTool,
  selectedTool,
  onTestSample,
  onSafetyWarning,
  onToggleCircuitElement,
}: Lab3DProps) {
  return (
    <div className="w-full h-full min-h-[30rem] rounded-xl overflow-hidden relative border border-teal-800/20 pointer-events-auto"
      style={{ background: 'linear-gradient(135deg, #0f1b2d 0%, #162032 50%, #1a2740 100%)' }}
    >
      <Canvas camera={{ position: [0, 2.8, 3.5], fov: 42 }} shadows>
        {/* Lighting — bright overhead lab lighting */}
        <ambientLight intensity={0.6} color="#f0f9ff" />
        <directionalLight position={[2, 5, 3]} intensity={1.2} color="#f8fafc" castShadow />
        <directionalLight position={[-2, 4, -1]} intensity={0.4} color="#e0f2fe" />
        {/* Subtle teal accent from below */}
        <pointLight position={[0, 0.5, 0]} intensity={0.3} color="#14b8a6" distance={5} />

        <OrbitControls
          enableDamping
          dampingFactor={0.08}
          maxPolarAngle={Math.PI / 2.2}
          minPolarAngle={0.3}
          minDistance={2}
          maxDistance={6}
          target={[0, 1.0, 0]}
        />

        {/* Lab Room */}
        <LabRoom />

        {/* Lab Table */}
        <LabTable />

        {/* Lumi Orb (small, to the side) */}
        <LumiOrb visualizerState={visualizerState} />

        {/* Experiment objects */}
        {state.currentExperiment === 1 ? (
          <ExperimentOne
            state={state}
            onWearGoggles={onWearGoggles}
            onSelectTool={onSelectTool}
            selectedTool={selectedTool}
            onTestSample={onTestSample}
            onSafetyWarning={onSafetyWarning}
          />
        ) : (
          <ExperimentTwo state={state} onToggleCircuitElement={onToggleCircuitElement} />
        )}
      </Canvas>

      {/* Floating lab instructions overlay */}
      <div className="absolute bottom-4 left-4 pointer-events-none bg-slate-900/70 border border-teal-600/30 px-3 py-2 rounded-lg text-xs text-teal-100 backdrop-blur-sm max-w-xs">
        {state.currentExperiment === 1 ? (
          <div>
            {state.experimentOne.safetyGogglesWorn ? (
              <p className="text-emerald-400 font-medium">🛡 Safety goggles equipped</p>
            ) : (
              <p className="text-amber-400 font-medium animate-pulse">⚠ Click the safety goggles first!</p>
            )}
            <p className="opacity-60 mt-1">Select litmus paper → click a beaker to test</p>
          </div>
        ) : (
          <div>
            <p className="text-teal-300 font-medium">⚡ Circuit experiment active</p>
            <p className="opacity-60 mt-1">Click battery, bulb, wires to connect → flip the switch</p>
          </div>
        )}
      </div>
    </div>
  );
}
