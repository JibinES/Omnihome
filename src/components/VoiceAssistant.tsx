import { useState, useEffect, useRef } from 'react';
import { Room, RoomEvent, Track, createLocalAudioTrack } from 'livekit-client';
import { Mic, MicOff, Volume2 } from 'lucide-react';

export default function VoiceAssistant() {
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState('Disconnected');
  const [transcript, setTranscript] = useState('');

  const roomRef = useRef<Room | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup on unmount
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
    };
  }, []);

  const connectToOmini = async () => {
    try {
      setStatus('Getting access token...');

      // Get authentication token from token server
      const tokenResponse = await fetch('http://localhost:3002/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName: 'omnihome-voice',
          participantName: 'user-' + Math.random().toString(36).substring(7),
        }),
      });

      if (!tokenResponse.ok) {
        throw new Error('Failed to get access token');
      }

      const { token, url } = await tokenResponse.json();
      console.log('🔑 Got access token');

      setStatus('Connecting to Omini...');

      // Create room instance
      const room = new Room();
      roomRef.current = room;

      // Handle incoming audio tracks from Omini
      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        console.log('🔊 Received audio from Omini');
        if (track.kind === Track.Kind.Audio) {
          const audioElement = track.attach();
          audioElement.play();

          // Store reference for cleanup
          if (audioElementRef.current) {
            audioElementRef.current.remove();
          }
          audioElementRef.current = audioElement;
        }
      });

      // Handle disconnection
      room.on(RoomEvent.Disconnected, () => {
        setIsConnected(false);
        setIsListening(false);
        setStatus('Disconnected');
      });

      // Connect to LiveKit server with token
      await room.connect(url, token, {
        autoSubscribe: true,
      });

      // Enable microphone
      await room.localParticipant.setMicrophoneEnabled(true);

      setIsConnected(true);
      setIsListening(true);
      setStatus('🟢 Omini is listening...');
      setTranscript('Hi, I am Omini, your home assistant. How can I help you today?');

      console.log('✅ Connected to Omini!');
    } catch (error: any) {
      console.error('❌ Connection failed:', error);
      setStatus('Connection failed: ' + error.message);
    }
  };

  const disconnect = async () => {
    if (roomRef.current) {
      await roomRef.current.disconnect();
      roomRef.current = null;
    }

    if (audioElementRef.current) {
      audioElementRef.current.remove();
      audioElementRef.current = null;
    }

    setIsConnected(false);
    setIsListening(false);
    setStatus('Disconnected');
    setTranscript('');
  };

  return (
    <div className="bg-black/40 border border-[#00f3ff20] rounded-xl p-6 w-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Volume2 size={24} className="text-[#00f3ff]" />
          <h2 className="text-lg font-bold uppercase tracking-widest text-[#00f3ff]">
            Omini Voice Assistant
          </h2>
        </div>

        {isConnected ? (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
            <span className="text-xs uppercase tracking-widest text-[#00ff88]">Active</span>
          </div>
        ) : (
          <span className="text-xs uppercase tracking-widest text-[#5a7a9a]">Inactive</span>
        )}
      </div>

      <div className="mb-4">
        <div className={`p-4 rounded-lg border ${
          isConnected
            ? 'bg-[#00ff8810] border-[#00ff8830]'
            : 'bg-[#5a7a9a10] border-[#5a7a9a30]'
        }`}>
          <p className="text-sm text-white/90">{status}</p>
          {transcript && (
            <p className="text-xs text-[#5a7a9a] mt-2 italic">"{transcript}"</p>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        {!isConnected ? (
          <button
            onClick={connectToOmini}
            className="flex-1 bg-[#00f3ff] text-black px-6 py-3 rounded-lg uppercase tracking-widest text-sm font-bold hover:bg-white transition-all flex items-center justify-center gap-2"
          >
            <Mic size={20} />
            Activate Omini
          </button>
        ) : (
          <button
            onClick={disconnect}
            className="flex-1 bg-[#ff3355] text-white px-6 py-3 rounded-lg uppercase tracking-widest text-sm font-bold hover:bg-[#ff5577] transition-all flex items-center justify-center gap-2"
          >
            <MicOff size={20} />
            Disconnect
          </button>
        )}
      </div>

      {/* Voice Commands Reference */}
      <div className="mt-6 bg-black/20 border border-[#00f3ff10] rounded-lg p-4">
        <h3 className="text-xs uppercase tracking-widest text-[#5a7a9a] font-bold mb-3">
          Try Saying:
        </h3>
        <div className="space-y-2 text-xs text-white/70">
          <div className="flex items-start gap-2">
            <span className="text-[#00f3ff]">•</span>
            <span>"Turn on all lights"</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#00f3ff]">•</span>
            <span>"What's the temperature?"</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#00f3ff]">•</span>
            <span>"Open the window halfway"</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#00f3ff]">•</span>
            <span>"How's the air quality?"</span>
          </div>
        </div>
      </div>
    </div>
  );
}
