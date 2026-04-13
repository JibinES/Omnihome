import VoiceAssistant from '../VoiceAssistant';

export default function AssistantTab() {
  return (
    <div className="w-full h-full p-8 flex flex-col gap-6 overflow-y-auto">
      <div className="border-b border-[#00f3ff20] pb-4 mb-2">
        <h1 className="text-2xl font-bold uppercase tracking-[4px] text-[#00f3ff]">
          Omini Voice Assistant
        </h1>
        <p className="text-xs text-[#5a7a9a] uppercase tracking-widest mt-2">
          AI-Powered Smart Home Control
        </p>
      </div>

      <div className="max-w-2xl">
        <VoiceAssistant />
      </div>
    </div>
  );
}
