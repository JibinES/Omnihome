import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Stars, OrbitControls, Line } from '@react-three/drei';
import { useSensorStore } from '../store/useSensorStore';
import * as THREE from 'three';

/* ─────────────────────────────────────────────
   Edge-based wireframe box helper
   Uses EdgesGeometry so only clean edges render
   ───────────────────────────────────────────── */
function WireBox({
  size,
  position = [0, 0, 0] as [number, number, number],
  color,
}: {
  size: [number, number, number];
  position?: [number, number, number];
  color: string;
}) {
  const geo = useMemo(() => {
    const box = new THREE.BoxGeometry(...size);
    return new THREE.EdgesGeometry(box);
  }, [size]);

  return (
    <lineSegments position={position} geometry={geo}>
      <lineBasicMaterial color={color} />
    </lineSegments>
  );
}

/* ─────────────────────────────────────────────
   Proper House Model with clean edge wireframes
   ───────────────────────────────────────────── */
function HouseModel() {
  const groupRef = useRef<THREE.Group>(null!);
  const isConnected = useSensorStore((s) => s.isConnected);
  const warmLeds = useSensorStore((s) => s.warmLeds);
  const whiteLeds = useSensorStore((s) => s.whiteLeds);
  const windowAngle = useSensorStore((s) => s.windowAngle);
  
  const isAnyWarmOn = warmLeds.some((l) => l === 1);
  const isAnyWhiteOn = whiteLeds.some((l) => l === 1);
  const isAnyLedOn = isAnyWarmOn || isAnyWhiteOn;
  
  const internalLightColor = isAnyWhiteOn && !isAnyWarmOn ? '#ffffff' : isAnyWhiteOn && isAnyWarmOn ? '#fff0b3' : '#ffe066';

  // Gentle idle bobbing
  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.15) * 0.05;
      groupRef.current.position.y = -0.3 + Math.sin(state.clock.elapsedTime * 0.5) * 0.03;
    }
  });

  // Base color depending on connection state
  const wireColor = useMemo(() => {
    return isConnected ? '#00ff88' : '#ff3355';
  }, [isConnected]);

  /* ── Roof as Line segments (clean gable) ── */
  const roofLines = useMemo(() => {
    // Gable roof vertices
    const fl = [-2.2, 1.0, 1.7] as const;  // front-left
    const fr = [2.2, 1.0, 1.7] as const;   // front-right
    const bl = [-2.2, 1.0, -1.7] as const; // back-left
    const br = [2.2, 1.0, -1.7] as const;  // back-right
    const fp = [0, 2.4, 1.7] as const;     // front-peak
    const bp = [0, 2.4, -1.7] as const;    // back-peak

    return [
      // Front gable triangle
      [fl, fp], [fp, fr],
      // Back gable triangle
      [bl, bp], [bp, br],
      // Ridge
      [fp, bp],
      // Eaves (connecting front to back at base of roof)
      [fl, bl], [fr, br],
      // Overhangs: extend roof slightly
      [[-2.4, 0.9, 1.9], [0, 2.4, 1.9]],
      [[0, 2.4, 1.9], [2.4, 0.9, 1.9]],
      [[-2.4, 0.9, -1.9], [0, 2.4, -1.9]],
      [[0, 2.4, -1.9], [2.4, 0.9, -1.9]],
      [[-2.4, 0.9, 1.9], [-2.4, 0.9, -1.9]],
      [[2.4, 0.9, 1.9], [2.4, 0.9, -1.9]],
    ] as Array<[readonly [number, number, number], readonly [number, number, number]]>;
  }, []);

  /* ── Window helper points ── */
  const windowOutline = (cx: number, cy: number, cz: number, w: number, h: number) => {
    const hw = w / 2, hh = h / 2;
    return [
      [cx - hw, cy - hh, cz],
      [cx + hw, cy - hh, cz],
      [cx + hw, cy + hh, cz],
      [cx - hw, cy + hh, cz],
      [cx - hw, cy - hh, cz], // close
    ] as [number, number, number][];
  };

  const windowCross = (cx: number, cy: number, cz: number, w: number, h: number) => {
    const hw = w / 2, hh = h / 2;
    return {
      h: [[cx - hw, cy, cz], [cx + hw, cy, cz]] as [[number, number, number], [number, number, number]],
      v: [[cx, cy - hh, cz], [cx, cy + hh, cz]] as [[number, number, number], [number, number, number]],
    };
  };

  const windowOutlineSide = (cx: number, cy: number, cz: number, w: number, h: number) => {
    const hw = w / 2, hh = h / 2;
    return [
      [cx, cy - hh, cz - hw],
      [cx, cy - hh, cz + hw],
      [cx, cy + hh, cz + hw],
      [cx, cy + hh, cz - hw],
      [cx, cy - hh, cz - hw], // close
    ] as [number, number, number][];
  };

  const windowCrossSide = (cx: number, cy: number, cz: number, w: number, h: number) => {
    const hw = w / 2, hh = h / 2;
    return {
      h: [[cx, cy, cz - hw], [cx, cy, cz + hw]] as [[number, number, number], [number, number, number]],
      v: [[cx, cy - hh, cz], [cx, cy + hh, cz]] as [[number, number, number], [number, number, number]],
    };
  };

  /* ── Door outline ── */
  const doorOutline = useMemo(() => {
    return [
      [-0.45, -1.0, 1.701],
      [0.45, -1.0, 1.701],
      [0.45, 0.2, 1.701],
      [0.1, 0.45, 1.701],
      [-0.1, 0.45, 1.701],
      [-0.45, 0.2, 1.701],
      [-0.45, -1.0, 1.701],
    ] as [number, number, number][];
  }, []);

  /* ── Chimney edges ── */
  const chimneyGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(0.4, 1.0, 0.4);
    return new THREE.EdgesGeometry(box);
  }, []);

  /* ── Steps / Porch ── */
  const porchGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(1.6, 0.12, 0.5);
    return new THREE.EdgesGeometry(box);
  }, []);

  // Front windows
  const win1 = windowOutline(-1.3, 0.15, 1.701, 0.65, 0.6);
  const win1Cross = windowCross(-1.3, 0.15, 1.702, 0.65, 0.6);
  const win2 = windowOutline(1.3, 0.15, 1.701, 0.65, 0.6);
  const win2Cross = windowCross(1.3, 0.15, 1.702, 0.65, 0.6);
  // Side windows (YZ plane)
  const winSide1 = windowOutlineSide(-2.201, 0.15, 0, 0.6, 0.55);
  const winSide1Cross = windowCrossSide(-2.201, 0.15, 0, 0.6, 0.55);
  const winSide2 = windowOutlineSide(2.201, 0.15, 0, 0.6, 0.55);

  return (
    <group ref={groupRef} position={[0, -0.3, 0]}>
      {/* ── Main House Body (clean edges only) ── */}
      <WireBox size={[4.4, 2.0, 3.4]} position={[0, 0, 0]} color={wireColor} />

      {/* ── Roof Lines ── */}
      {roofLines.map(([start, end], i) => (
        <Line
          key={`roof-${i}`}
          points={[start as [number, number, number], end as [number, number, number]]}
          color={wireColor}
          lineWidth={1.5}
        />
      ))}

      {/* ── Chimney ── */}
      <lineSegments position={[1.0, 2.2, -0.7]} geometry={chimneyGeo}>
        <lineBasicMaterial color={wireColor} />
      </lineSegments>

      {/* ── Door ── */}
      <Line points={doorOutline} color={wireColor} lineWidth={1.5} />
      {/* Door handle */}
      <mesh position={[0.25, -0.2, 1.72]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshBasicMaterial color={wireColor} />
      </mesh>

      {/* ── Porch Step ── */}
      <lineSegments position={[0, -1.06, 1.95]} geometry={porchGeo}>
        <lineBasicMaterial color={wireColor} />
      </lineSegments>

      {/* ── Front Windows ── */}
      <Line points={win1} color={wireColor} lineWidth={1.2} />
      <Line points={[win1Cross.h[0], win1Cross.h[1]]} color={wireColor} lineWidth={0.8} />
      <Line points={[win1Cross.v[0], win1Cross.v[1]]} color={wireColor} lineWidth={0.8} />

      <Line points={win2} color={wireColor} lineWidth={1.2} />
      <Line points={[win2Cross.h[0], win2Cross.h[1]]} color={wireColor} lineWidth={0.8} />
      <Line points={[win2Cross.v[0], win2Cross.v[1]]} color={wireColor} lineWidth={0.8} />

      <Line points={winSide1} color={wireColor} lineWidth={1.2} />
      <Line points={[winSide1Cross.h[0], winSide1Cross.h[1]]} color={wireColor} lineWidth={0.8} />
      <Line points={[winSide1Cross.v[0], winSide1Cross.v[1]]} color={wireColor} lineWidth={0.8} />

      {/* ── Active Right Wall Vent ── */}
      {/* Outer frame for the hole so the wall still has a defined opening */}
      <Line points={winSide2} color={wireColor} lineWidth={1.2} />
      
      {/* Vent hinge at the top edge of the window opening */}
      <group position={[2.2, 0.425, 0]} rotation={[0, 0, (windowAngle / 180) * Math.PI]}>
        {/* Draw a main outline for the openable vent panel */}
        <lineSegments position={[0, -0.275, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(0.02, 0.55, 0.6)]} />
          <lineBasicMaterial color={wireColor} />
        </lineSegments>
        
        {/* Cross bars matching the original window styling */}
        <lineSegments position={[0, -0.275, 0]}>
           <edgesGeometry args={[new THREE.BoxGeometry(0.02, 0.55, 0.02)]} />
           <lineBasicMaterial color={wireColor} />
        </lineSegments>
        <lineSegments position={[0, -0.275, 0]}>
           <edgesGeometry args={[new THREE.BoxGeometry(0.02, 0.02, 0.6)]} />
           <lineBasicMaterial color={wireColor} />
        </lineSegments>

        <mesh position={[0.02, -0.5, 0]}> {/* Handle */}
           <sphereGeometry args={[0.03, 8, 8]} />
           <meshBasicMaterial color={wireColor} />
        </mesh>
      </group>

      {/* ── 8 Individual LED Orbs ── */}
      {warmLeds.map((isOn, i) => isOn === 1 && (
         <mesh key={`warm-orb-${i}`} position={[-1.5 + i * 1.0, 0.8, -0.6]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshBasicMaterial color="#ffe066" transparent opacity={0.9} />
         </mesh>
      ))}
      
      {whiteLeds.map((isOn, i) => isOn === 1 && (
         <mesh key={`white-orb-${i}`} position={[-1.5 + i * 1.0, 0.8, 0.6]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
         </mesh>
      ))}

      {/* ── Dynamic Upper Ceiling Gradient & Ambient Light ── */}
      {isAnyLedOn && (
        <>
          <pointLight
            position={[0, 0.8, 0]}
            color={internalLightColor}
            intensity={5}
            distance={8}
            decay={2}
          />
          
          {/* Seamless Volumetric Radiance using additive blending spherical fog layers */}
          {[...Array(12)].map((_, j) => (
            <mesh key={`radiance-${j}`} position={[0, 0.5, 0]}>
              <sphereGeometry args={[0.3 + j * 0.22, 24, 24]} />
              <meshBasicMaterial
                color={internalLightColor}
                transparent
                opacity={0.012}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                side={THREE.BackSide} /* Allows passing through without popping */
              />
            </mesh>
          ))}

          {/* Window soft glows */}
          <mesh position={[0, 0.15, 1.702]}>
            <planeGeometry args={[3.6, 1.4]} />
            <meshBasicMaterial color={internalLightColor} transparent opacity={0.04} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        </>
      )}
    </group>
  );
}

/* ─── Floor Grid ─── */
function FloorGrid() {
  return (
    <gridHelper
      args={[40, 40, '#00f3ff15', '#00f3ff08']}
      position={[0, -1.35, 0]}
    />
  );
}

/* ─── Main Canvas ─── */
export default function HologramCanvas() {
  const lightState = useSensorStore((s) => s.lightState);
  const controlsRef = useRef<any>(null);

  const resetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };
  
  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        camera={{ position: [6, 4, 6], fov: 45 }}
        gl={{ antialias: true, alpha: false }}
        style={{ background: '#060d1a' }}
      >
        <ambientLight intensity={lightState === 0 ? 0.01 : 0.08} />
        <HouseModel />
        <FloorGrid />
        <Stars
          radius={60}
          depth={80}
          count={2000}
          factor={3}
          saturation={0}
          fade
          speed={0.3}
        />
        {/* User can orbit, zoom, pan with mouse */}
        <OrbitControls
          ref={controlsRef}
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={3}
          maxDistance={20}
          minPolarAngle={0.2}
          maxPolarAngle={Math.PI / 2.1}
          autoRotate
          autoRotateSpeed={0.4}
          target={[0, 0.3, 0]}
        />
      </Canvas>

      <button
        onClick={resetCamera}
        className="absolute bottom-8 right-8 z-20 pointer-events-auto glass-panel px-4 py-2 text-[10px] tracking-widest uppercase text-[#00f3ff] hover:bg-[#00f3ff20] transition-colors border border-[#00f3ff40] rounded-2xl flex items-center gap-2"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        Reset Camera
      </button>
    </div>
  );
}
