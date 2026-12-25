import React, { useRef, useState } from "react";
import { Loader2, Play, Square } from "lucide-react";
import { VOICE_OPTIONS } from "../data/presets";
import type { VoiceId, VoiceOption } from "../types/voice";
import { base64AudioToBlob } from "../utils/audio";

interface VoiceSelectorProps {
  selectedVoice: VoiceId | null;
  onSelectVoice: (voice: VoiceId | null) => void;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  selectedVoice,
  onSelectVoice,
}) => {
  const [previewingId, setPreviewingId] = useState<VoiceId | null>(null);
  const [playingId, setPlayingId] = useState<VoiceId | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const cacheRef = useRef<Map<VoiceId, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopCurrentAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  };

  const handlePreview = async (
    e: React.MouseEvent<HTMLButtonElement>,
    voice: VoiceOption
  ) => {
    e.stopPropagation();
    setPreviewError(null);

    if (playingId === voice.id) {
      stopCurrentAudio();
      return;
    }

    stopCurrentAudio();

    try {
      let url = cacheRef.current.get(voice.id);
      if (!url) {
        setPreviewingId(voice.id);
        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "single",
            voiceName: voice.id,
            text: voice.previewText,
            style: "Natural, clear studio voice sample",
          }),
        });
        const rawText = await res.text();
        let data: { audioBase64?: string; mimeType?: string; error?: string } = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText) as {
              audioBase64?: string;
              mimeType?: string;
              error?: string;
            };
          } catch {
            throw new Error(
              `伺服器暫時無法回應（HTTP ${res.status}），請稍候幾秒再試一次。`
            );
          }
        }
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "聲線試聽失敗");
        }
        const blob = base64AudioToBlob(data.audioBase64, data.mimeType || "audio/wav");
        url = URL.createObjectURL(blob);
        cacheRef.current.set(voice.id, url);
      }

      const audio = new Audio(url);
      audioRef.current = audio;
      setPlayingId(voice.id);
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => {
        setPlayingId(null);
        setPreviewError("音訊播放發生錯誤");
      };
      await audio.play();
    } catch (err) {
      setPreviewError(
        err instanceof Error ? err.message : "無法載入聲線試聽"
      );
      setPlayingId(null);
    } finally {
      setPreviewingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-[#111318]">
          選擇基礎聲線（底聲）
        </label>
        <span className="text-xs text-[#555B6E]">
          點擊卡片選取，再點一次可取消選取
        </span>
      </div>

      {previewError && (
        <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {previewError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {VOICE_OPTIONS.map((voice) => {
          const isSelected = selectedVoice === voice.id;
          const isLoading = previewingId === voice.id;
          const isPlaying = playingId === voice.id;

          return (
            <div
              key={voice.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectVoice(isSelected ? null : voice.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectVoice(isSelected ? null : voice.id);
                }
              }}
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700/50 ${
                isSelected
                  ? "bg-blue-50/70 border-blue-700 ring-1 ring-blue-700"
                  : "bg-white border-[#E2E5EB] hover:border-[#BFC6D4]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#111318] whitespace-nowrap">
                    {voice.displayName}
                  </span>
                  <span className="text-xs text-[#555B6E] whitespace-nowrap shrink-0">
                    {voice.genderLabel}
                  </span>
                </div>
                <p className="text-xs text-[#555B6E] mt-1 leading-relaxed">
                  {voice.timbre}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E5EB]/80">
                <span className="text-[11px] text-[#555B6E] truncate">
                  {voice.bestFor}
                </span>
                <button
                  type="button"
                  onClick={(e) => handlePreview(e, voice)}
                  disabled={isLoading}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isPlaying
                      ? "bg-blue-700 text-white"
                      : "bg-[#F6F7F9] hover:bg-[#EAECEF] text-[#111318] border border-[#E2E5EB]"
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : isPlaying ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  <span>{isPlaying ? "停止" : "試聽"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
