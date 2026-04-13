import { useEffect, useState, useRef } from 'react';
import { Camera, Wifi, WifiOff, Video } from 'lucide-react';
import { useSensorStore } from '../store/useSensorStore';
import { WebRTCViewer } from '../services/WebRTCViewer';

interface Props {
  cloudMode?: boolean;
}

export default function CameraViewer({ cloudMode = false }: Props) {
  const [frame, setFrame] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [useWebRTC, setUseWebRTC] = useState(cloudMode); // Use WebRTC in cloud mode by default
  const [webrtcStatus, setWebrtcStatus] = useState<string>('initializing');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const videoRef = useRef<HTMLVideoElement>(null);
  const webrtcViewerRef = useRef<WebRTCViewer | null>(null);

  // Cloud mode: WebRTC or fallback to MJPEG
  const relayWs = useSensorStore((s) => s.relayWs);
  const relayConnected = useSensorStore((s) => s.relayConnected);
  const latestCameraFrame = useSensorStore((s) => s.latestCameraFrame);

  // WebRTC initialization in cloud mode
  useEffect(() => {
    if (!cloudMode || !useWebRTC || !relayWs || !relayConnected) return;

    const remoteId = `remote-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    const viewer = new WebRTCViewer(
      remoteId,
      (stream) => {
        // Got remote stream from WebRTC
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setConnected(true);
          setWebrtcStatus('connected');
        }
      },
      (msg) => console.log(`[CameraViewer] ${msg}`)
    );

    viewer.init(relayWs);
    webrtcViewerRef.current = viewer;
    setWebrtcStatus('connecting');

    // Timeout: fallback to MJPEG if WebRTC doesn't connect in 10 seconds
    const timeout = setTimeout(() => {
      if (webrtcStatus !== 'connected') {
        console.log('[CameraViewer] WebRTC timeout, falling back to MJPEG');
        setUseWebRTC(false);
      }
    }, 10000);

    return () => {
      clearTimeout(timeout);
      viewer.destroy();
      webrtcViewerRef.current = null;
    };
  }, [cloudMode, useWebRTC, relayWs, relayConnected, webrtcStatus]);

  // MJPEG fallback for cloud mode or local mode
  useEffect(() => {
    if (cloudMode && useWebRTC) {
      // In cloud + WebRTC mode, use WebRTC (handled by effect above)
      if (latestCameraFrame) {
        setFrame(latestCameraFrame); // Keep MJPEG updated as fallback
      }
      return;
    }

    if (cloudMode && !useWebRTC) {
      // Cloud mode but WebRTC failed, use MJPEG from store
      if (latestCameraFrame) {
        setFrame(latestCameraFrame);
        setConnected(true);
      }
      return;
    }

    // Local mode: connect to camera relay WebSocket on port 8766
    const connect = () => {
      const host = window.location.hostname;
      const ws = new WebSocket(`ws://${host}:8766`);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onmessage = async (e) => {
        if (e.data instanceof Blob) {
          setFrame(await e.data.text());
        } else {
          setFrame(e.data);
        }
      };
      ws.onerror = () => setConnected(false);
      ws.onclose = () => {
        setConnected(false);
        reconnectRef.current = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [cloudMode, useWebRTC, latestCameraFrame]);

  // Effective connection state
  const isConnected = cloudMode
    ? (useWebRTC ? webrtcStatus === 'connected' : relayConnected && !!frame)
    : connected;

  if (!isConnected) {
    return (
      <div className="bg-black/40 rounded-xl border border-[#00f3ff20] p-8 flex flex-col items-center justify-center gap-4 min-h-[240px]">
        <WifiOff size={36} className="text-[#5a7a9a]" />
        <p className="text-[#5a7a9a] text-xs uppercase tracking-widest">
          {cloudMode
            ? `Connecting via ${useWebRTC ? 'WebRTC' : 'MJPEG'}...`
            : 'Connecting to camera relay...'}
        </p>
        <div className="w-6 h-6 border-2 border-[#00f3ff40] border-t-[#00f3ff] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative bg-black rounded-xl border border-[#00f3ff20] overflow-hidden">
      {/* WebRTC Video (cloud mode with WebRTC) */}
      {cloudMode && useWebRTC && webrtcStatus === 'connected' ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full aspect-video object-cover bg-black"
        />
      ) : (
        /* MJPEG Image (local or fallback) */
        frame ? (
          <img
            src={frame}
            alt="Live Surveillance"
            className="w-full aspect-video object-cover"
          />
        ) : (
          <div className="w-full aspect-video flex flex-col items-center justify-center gap-3">
            <Camera size={32} className="text-[#5a7a9a]" />
            <p className="text-[#5a7a9a] text-xs uppercase tracking-widest">Waiting for camera feed...</p>
          </div>
        )
      )}

      {/* Live indicator */}
      <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/60 backdrop-blur-sm border border-[#00ff8840]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
        <span className="text-[8px] text-[#00ff88] uppercase tracking-widest font-bold">Live</span>
      </div>

      {/* Connection type indicator */}
      <div className="absolute top-2 right-2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/60 backdrop-blur-sm border border-[#00f3ff30]">
        {cloudMode && useWebRTC ? (
          <Video size={10} className="text-[#00f3ff]" />
        ) : (
          <Wifi size={10} className="text-[#00f3ff]" />
        )}
        <span className="text-[8px] text-[#00f3ff] uppercase tracking-widest font-bold">
          {cloudMode
            ? (useWebRTC ? 'WebRTC' : 'Cloud')
            : 'Local'}
        </span>
      </div>
    </div>
  );
}
