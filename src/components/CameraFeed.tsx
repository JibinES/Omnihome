import { useRef, useEffect, useState } from 'react';
import { useSensorStore } from '../store/useSensorStore';
import { Camera, CameraOff, ShieldAlert, ShieldCheck, ChevronDown } from 'lucide-react';
import { WebRTCBroadcaster } from '../services/WebRTCBroadcaster';

interface VideoDevice {
  deviceId: string;
  label: string;
}

export default function CameraFeed() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgModelRef = useRef<Float32Array | null>(null); // Rolling average background
  const consecutiveMotionRef = useRef(0); // Consecutive frames with motion
  const relayWsRef = useRef<WebSocket | null>(null);
  const motionCooldownRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const webrtcBroadcasterRef = useRef<WebRTCBroadcaster | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [motionLevel, setMotionLevel] = useState(0);
  const [activeZones, setActiveZones] = useState(0);
  const [relayConnected, setRelayConnected] = useState(false);
  const [devices, setDevices] = useState<VideoDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [sensitivity, setSensitivity] = useState(3); // 1-5 scale

  const doorbellRinging = useSensorStore((s) => s.doorbellRinging);
  const intruderDetected = useSensorStore((s) => s.intruderDetected);
  const setIntruderDetected = useSensorStore((s) => s.setIntruderDetected);
  const dismissDoorbell = useSensorStore((s) => s.dismissDoorbell);
  const addLog = useSensorStore((s) => s.addLog);

  // Enumerate available cameras
  useEffect(() => {
    const loadDevices = async () => {
      try {
        // Need a temporary stream to get device labels (browser security)
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
        tempStream.getTracks().forEach((t) => t.stop());

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = allDevices
          .filter((d) => d.kind === 'videoinput')
          .map((d) => ({ deviceId: d.deviceId, label: d.label || `Camera ${d.deviceId.slice(0, 6)}` }));

        setDevices(videoDevices);

        // Auto-select: prefer USB/external camera (not FaceTime/built-in)
        const external = videoDevices.find(
          (d) => !d.label.toLowerCase().includes('facetime') && !d.label.toLowerCase().includes('built-in')
        );
        const pick = external || videoDevices[0];
        if (pick) {
          setSelectedDeviceId(pick.deviceId);
          addLog(`[CAM] Found ${videoDevices.length} camera(s). Selected: ${pick.label}`);
        }
      } catch (err) {
        setCameraError(err instanceof Error ? err.message : 'Camera access denied');
        addLog(`[ERR] Camera enumeration failed: ${err}`);
      }
    };

    loadDevices();
  }, [addLog]);

  // Start camera when selectedDeviceId changes
  useEffect(() => {
    if (!selectedDeviceId) return;

    let cancelled = false;

    const startCamera = async () => {
      // Stop previous stream
      streamRef.current?.getTracks().forEach((t) => t.stop());

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
          setCameraError(null);
          bgModelRef.current = null; // Reset motion detection for new camera
          const label = devices.find((d) => d.deviceId === selectedDeviceId)?.label || 'Unknown';
          addLog(`[CAM] Camera started: ${label}`);
        }
      } catch (err) {
        setCameraError(err instanceof Error ? err.message : 'Camera access denied');
        addLog(`[ERR] Camera start failed: ${err}`);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      setCameraActive(false);
    };
  }, [selectedDeviceId, addLog, devices]);

  // Connect to camera relay WebSocket (for streaming to RemoteControl)
  useEffect(() => {
    const host = window.location.hostname;
    const ws = new WebSocket(`ws://${host}:8766`);
    relayWsRef.current = ws;

    ws.onopen = () => {
      setRelayConnected(true);
      addLog('[CAM] Camera relay connected.');
    };
    ws.onerror = () => setRelayConnected(false);
    ws.onclose = () => {
      setRelayConnected(false);
      // Auto-reconnect after 3s
      setTimeout(() => {
        if (relayWsRef.current?.readyState === WebSocket.CLOSED) {
          const reconnectWs = new WebSocket(`ws://${host}:8766`);
          relayWsRef.current = reconnectWs;
          reconnectWs.onopen = () => setRelayConnected(true);
          reconnectWs.onclose = () => setRelayConnected(false);
        }
      }, 3000);
    };

    return () => ws.close();
  }, [addLog]);

  // Initialize WebRTC broadcaster when cloud relay is connected
  useEffect(() => {
    const cloudRelayWs = useSensorStore.getState().relayWs;
    const cloudRelayConnected = useSensorStore.getState().relayConnected;
    const cloudRelayRole = useSensorStore.getState().relayRole;

    // Only initialize if we're connected as controller and have a camera stream
    if (cloudRelayWs && cloudRelayConnected && cloudRelayRole === 'controller' && streamRef.current) {
      addLog('[WebRTC] Initializing broadcaster for cloud streaming');

      const broadcaster = new WebRTCBroadcaster((msg) => addLog(`[WebRTC] ${msg}`));
      broadcaster.init(streamRef.current, cloudRelayWs);
      webrtcBroadcasterRef.current = broadcaster;

      addLog('[WebRTC] Broadcaster ready. Remote viewers can connect.');

      return () => {
        broadcaster.destroy();
        webrtcBroadcasterRef.current = null;
        addLog('[WebRTC] Broadcaster destroyed');
      };
    }
  }, [cameraActive, addLog]); // Re-init when camera state changes

  // Reset background model when camera changes
  useEffect(() => {
    bgModelRef.current = null;
    consecutiveMotionRef.current = 0;
  }, [selectedDeviceId]);

  // Motion detection + frame relay loop
  useEffect(() => {
    if (!cameraActive) return;

    // Sensitivity presets: [pixelThreshold, zoneThreshold%, requiredZones, requiredConsecutiveFrames]
    const PRESETS: Record<number, [number, number, number, number]> = {
      1: [50, 15, 4, 5], // Low  - needs big obvious motion
      2: [40, 12, 3, 4],
      3: [30, 10, 3, 3], // Medium (default)
      4: [25, 8, 2, 2],
      5: [20, 6, 2, 2],  // High - triggers on smaller motion
    };

    const [pixelThresh, zoneThreshPct, requiredZones, requiredFrames] = PRESETS[sensitivity];

    const FRAME_W = 320;
    const FRAME_H = 240;
    const GRID_COLS = 4;
    const GRID_ROWS = 3;
    const ZONE_W = FRAME_W / GRID_COLS; // 80
    const ZONE_H = FRAME_H / GRID_ROWS; // 80
    const BG_LEARN_RATE = 0.05; // How fast background adapts (lower = slower, more stable)

    const interval = setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      canvas.width = FRAME_W;
      canvas.height = FRAME_H;
      ctx.drawImage(video, 0, 0, FRAME_W, FRAME_H);

      const frame = ctx.getImageData(0, 0, FRAME_W, FRAME_H);
      const data = frame.data;

      // Convert current frame to grayscale array
      const totalPixels = FRAME_W * FRAME_H;
      const gray = new Float32Array(totalPixels);
      for (let i = 0; i < totalPixels; i++) {
        const idx = i * 4;
        // Luminance formula: 0.299R + 0.587G + 0.114B
        gray[i] = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
      }

      // Initialize background model on first frame
      if (!bgModelRef.current) {
        bgModelRef.current = new Float32Array(gray);
        // Send frame to relay even on first frame
        if (relayWsRef.current?.readyState === WebSocket.OPEN) {
          relayWsRef.current.send(canvas.toDataURL('image/jpeg', 0.4));
        }
        return;
      }

      const bg = bgModelRef.current;

      // --- Zone-based motion detection ---
      let totalChangedPixels = 0;
      let zonesActive = 0;

      for (let gy = 0; gy < GRID_ROWS; gy++) {
        for (let gx = 0; gx < GRID_COLS; gx++) {
          let zoneChanged = 0;
          let zoneTotal = 0;

          const startX = gx * ZONE_W;
          const startY = gy * ZONE_H;

          // Sample every 2nd pixel in each zone for performance
          for (let y = startY; y < startY + ZONE_H; y += 2) {
            for (let x = startX; x < startX + ZONE_W; x += 2) {
              const pi = y * FRAME_W + x;
              const diff = Math.abs(gray[pi] - bg[pi]);
              if (diff > pixelThresh) zoneChanged++;
              zoneTotal++;
            }
          }

          const zonePct = (zoneChanged / zoneTotal) * 100;
          if (zonePct > zoneThreshPct) zonesActive++;
          totalChangedPixels += zoneChanged;
        }
      }

      const overallMotion = (totalChangedPixels / (totalPixels / 4)) * 100; // /4 because we sampled every 2nd pixel in both axes
      setMotionLevel(Math.round(Math.min(overallMotion, 100)));
      setActiveZones(zonesActive);

      // --- Consecutive frame confirmation ---
      if (!motionCooldownRef.current) {
        if (zonesActive >= requiredZones) {
          consecutiveMotionRef.current++;
        } else {
          consecutiveMotionRef.current = Math.max(0, consecutiveMotionRef.current - 1); // Decay slowly
        }

        if (consecutiveMotionRef.current >= requiredFrames && !intruderDetected) {
          setIntruderDetected(true);
          playAlertSound();
          consecutiveMotionRef.current = 0;
          // Cooldown: don't re-trigger for 30 seconds
          motionCooldownRef.current = true;
          setTimeout(() => {
            motionCooldownRef.current = false;
          }, 30000);
        }
      }

      // --- Update background model (exponential moving average) ---
      // Only update where there's NO motion (so moving objects don't get absorbed into background)
      for (let i = 0; i < totalPixels; i++) {
        const diff = Math.abs(gray[i] - bg[i]);
        if (diff <= pixelThresh) {
          bg[i] = bg[i] * (1 - BG_LEARN_RATE) + gray[i] * BG_LEARN_RATE;
        }
      }

      // Send frame to local relay for RemoteControl viewers
      const jpeg = canvas.toDataURL('image/jpeg', 0.4);
      if (relayWsRef.current?.readyState === WebSocket.OPEN) {
        relayWsRef.current.send(jpeg);
      }

      // Also forward through cloud relay if connected as controller
      const { relayWs: cloudWs, relayConnected: cloudConn, relayRole } = useSensorStore.getState();
      if (cloudWs && cloudConn && relayRole === 'controller' && cloudWs.readyState === WebSocket.OPEN) {
        cloudWs.send(jpeg);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [cameraActive, intruderDetected, setIntruderDetected, sensitivity]);

  // Play doorbell sound when triggered
  useEffect(() => {
    if (doorbellRinging) {
      playDoorbellSound();
    }
  }, [doorbellRinging]);

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Camera Feed */}
      <div className="relative flex-1 bg-black rounded-xl overflow-hidden border border-[#00f3ff20]">
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
            <CameraOff size={48} className="text-[#ff3355]" />
            <p className="text-[#ff3355] text-sm">{cameraError}</p>
            <p className="text-[#5a7a9a] text-xs">Grant camera permission to enable surveillance</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        )}
        <canvas ref={canvasRef} className="hidden" />

        {/* Status overlay - top left */}
        <div className="absolute top-3 left-3 flex flex-col gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md text-[10px] uppercase tracking-widest font-bold ${
            cameraActive ? 'bg-[#00ff8820] text-[#00ff88] border border-[#00ff8840]' : 'bg-[#ff335520] text-[#ff3355] border border-[#ff335540]'
          }`}>
            <span className={`w-2 h-2 rounded-full ${cameraActive ? 'bg-[#00ff88] animate-pulse' : 'bg-[#ff3355]'}`} />
            {cameraActive ? 'LIVE' : 'OFFLINE'}
          </div>

          {relayConnected && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md bg-[#00f3ff10] border border-[#00f3ff30] text-[10px] uppercase tracking-widest font-bold text-[#00f3ff]">
              RELAY ACTIVE
            </div>
          )}
        </div>

        {/* Camera selector - top center */}
        {devices.length > 1 && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20">
            <div className="relative flex items-center gap-1 px-3 py-1.5 rounded-full backdrop-blur-md bg-black/60 border border-[#00f3ff30]">
              <Camera size={12} className="text-[#00f3ff]" />
              <select
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="bg-transparent text-[#00f3ff] text-[10px] uppercase tracking-widest font-bold outline-none cursor-pointer appearance-none pr-4 max-w-[180px]"
              >
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId} className="bg-[#070b14] text-white">
                    {d.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={10} className="text-[#00f3ff] absolute right-2 pointer-events-none" />
            </div>
          </div>
        )}

        {/* Mode badge - top right */}
        <div className="absolute top-3 right-3">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md text-[10px] uppercase tracking-widest font-bold ${
            doorbellRinging
              ? 'bg-[#ff880030] text-[#ff8800] border border-[#ff880060] animate-pulse'
              : intruderDetected
              ? 'bg-[#ff335530] text-[#ff3355] border border-[#ff335560] animate-pulse'
              : 'bg-[#00f3ff10] text-[#00f3ff] border border-[#00f3ff30]'
          }`}>
            {doorbellRinging ? (
              <><Camera size={14} /> DOORBELL</>
            ) : intruderDetected ? (
              <><ShieldAlert size={14} /> INTRUDER</>
            ) : (
              <><ShieldCheck size={14} /> SURVEILLANCE</>
            )}
          </div>
        </div>

        {/* Motion info bar - bottom */}
        {cameraActive && (
          <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-1.5">
            {/* Motion bar */}
            <div className="flex items-center gap-2 text-[9px] text-[#5a7a9a] uppercase tracking-widest">
              <span>Motion</span>
              <div className="flex-1 h-1.5 bg-[#ffffff10] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(motionLevel, 100)}%`,
                    backgroundColor: motionLevel > 8 ? '#ff3355' : motionLevel > 3 ? '#ffcc00' : '#00ff88',
                  }}
                />
              </div>
              <span className="w-8 text-right">{motionLevel}%</span>
            </div>
            {/* Zone & sensitivity info */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-[8px] text-[#5a7a9a] uppercase tracking-widest">
                <span>Zones: <span className={activeZones >= 3 ? 'text-[#ff3355]' : activeZones >= 1 ? 'text-[#ffcc00]' : 'text-[#00ff88]'}>{activeZones}/12</span></span>
                <span>Frames: <span className="text-[#00f3ff]">{consecutiveMotionRef.current}</span></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] text-[#5a7a9a] uppercase tracking-widest">Sens</span>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={sensitivity}
                  onChange={(e) => setSensitivity(parseInt(e.target.value, 10))}
                  className="w-16 h-1 accent-[#00f3ff] cursor-pointer appearance-none bg-[#00f3ff20] rounded-full"
                />
                <span className="text-[8px] text-[#00f3ff] w-3 font-bold">{sensitivity}</span>
              </div>
            </div>
          </div>
        )}

        {/* Doorbell Alert Overlay */}
        {doorbellRinging && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-10">
            <div className="flex flex-col items-center gap-4 animate-bounce-slow">
              <div className="w-24 h-24 rounded-full bg-[#ff880030] border-2 border-[#ff8800] flex items-center justify-center">
                <span className="text-4xl">&#128276;</span>
              </div>
              <p className="text-[#ff8800] text-lg font-bold uppercase tracking-[4px]" style={{ fontFamily: "'Orbitron', sans-serif" }}>
                Someone at the door
              </p>
              <button
                onClick={dismissDoorbell}
                className="px-6 py-2 rounded-full border border-[#00f3ff] text-[#00f3ff] text-xs uppercase tracking-widest hover:bg-[#00f3ff20] transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Intruder Alert Overlay */}
        {intruderDetected && !doorbellRinging && (
          <div className="absolute top-14 left-3 right-3 z-10">
            <div className="flex items-center justify-between bg-[#ff335530] backdrop-blur-md border border-[#ff3355] rounded-lg px-4 py-3">
              <div className="flex items-center gap-3">
                <ShieldAlert size={20} className="text-[#ff3355]" />
                <span className="text-[#ff3355] text-xs uppercase tracking-widest font-bold">Motion Detected</span>
              </div>
              <button
                onClick={() => setIntruderDetected(false)}
                className="text-[10px] text-[#ff3355] border border-[#ff335560] px-3 py-1 rounded-full hover:bg-[#ff335520] transition-colors"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function playDoorbellSound() {
  try {
    const ctx = new AudioContext();
    // Ding
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.value = 830;
    gain1.gain.setValueAtTime(0.3, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc1.connect(gain1).connect(ctx.destination);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.5);

    // Dong
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.value = 620;
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.3);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.8);
    osc2.connect(gain2).connect(ctx.destination);
    osc2.start(ctx.currentTime + 0.3);
    osc2.stop(ctx.currentTime + 0.8);

    setTimeout(() => ctx.close(), 1000);
  } catch {
    // Audio not available
  }
}

function playAlertSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 440;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
    setTimeout(() => ctx.close(), 500);
  } catch {
    // Audio not available
  }
}
