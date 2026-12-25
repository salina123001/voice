import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { GeneratedAudioItem } from "../types/voice";
import { formatBytes, formatTimecode } from "../utils/audio";

interface WaveformPlayerProps {
  clip: GeneratedAudioItem | null;
  isGenerating: boolean;
  isStreaming: boolean;
  streamingLevel?: number;
  autoPlaySignal?: number;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  clip,
  isGenerating,
  isStreaming,
  streamingLevel = 0,
  autoPlaySignal = 0,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [volume, setVolume] = useState<number>(0.9);
  const [isMuted, setIsMuted] = useState(false);

  // Sync blob URL whenever clip changes
  useEffect(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    setIsPlaying(false);
    setCurrentTime(0);

    if (!clip) {
      setDuration(0);
      return;
    }

    setDuration(clip.durationSeconds || 0);
    const url = URL.createObjectURL(clip.blob);
    objectUrlRef.current = url;

    const audio = audioRef.current;
    if (audio) {
      audio.src = url;
      audio.playbackRate = playbackRate;
      audio.volume = isMuted ? 0 : volume;
      audio.load();
    }

    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [clip?.id]);

  // Auto-play newly generated clip when autoPlaySignal increments
  useEffect(() => {
    if (!clip || autoPlaySignal === 0) return;
    const audio = audioRef.current;
    if (!audio) return;
    const playPromise = audio.play();
    if (playPromise) {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [autoPlaySignal, clip?.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !clip) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleRestart = async () => {
    const audio = audioRef.current;
    if (!audio || !clip) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleWaveformSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const container = waveformRef.current;
    if (!audio || !container || !clip || duration <= 0) return;
    const rect = container.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = ratio * duration;
    audio.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const handleDownload = () => {
    if (!clip) return;
    const url = URL.createObjectURL(clip.blob);
    const link = document.createElement("a");
    const safeTitle = clip.title
      .replace(/[^\w\u4e00-\u9fff-]+/g, "_")
      .slice(0, 40);
    link.href = url;
    link.download = `${safeTitle || "voice_output"}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const peaks = clip?.peaks?.length
    ? clip.peaks
    : Array.from({ length: 72 }, (_, idx) =>
        isStreaming
          ? Math.max(0.12, Math.min(0.95, streamingLevel * (0.4 + 0.6 * Math.sin(idx * 0.4))))
          : 0.14
      );

  const modeLabel =
    clip?.mode === "dialogue"
      ? "雙人對話"
      : clip?.mode === "batch"
      ? "多角色配音"
      : clip?.mode === "design"
      ? "聲音設計"
      : "單人語音";

  return (
    <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 flex flex-col gap-5">
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(duration);
        }}
      />

      {/* Header metadata */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#555B6E] mb-1">
            {isStreaming
              ? "即時串流播放中"
              : isGenerating
              ? "正在合成音訊波形"
              : clip
              ? "主控台播放預覽"
              : "等待音訊輸入"}
          </p>
          <h2 className="text-base font-semibold text-[#111318] truncate">
            {isStreaming
              ? "即時 PCM 串流音軌"
              : isGenerating
              ? "語音模型合成中..."
              : clip
              ? clip.title
              : "尚未產生音訊檔案"}
          </h2>
          {clip && !isGenerating && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-[#555B6E]">
              <span>{modeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{clip.voiceSummary}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formatBytes(clip.byteSize)}</span>
            </div>
          )}
        </div>

        {clip && !isGenerating && (
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>下載 WAV</span>
          </button>
        )}
      </div>

      {/* Waveform visualizer */}
      <div
        ref={waveformRef}
        onClick={handleWaveformSeek}
        role="slider"
        tabIndex={clip ? 0 : -1}
        aria-label="音訊播放進度軸"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        onKeyDown={(e) => {
          if (!audioRef.current || !clip) return;
          if (e.key === "ArrowRight") {
            audioRef.current.currentTime = Math.min(duration, currentTime + 2);
          } else if (e.key === "ArrowLeft") {
            audioRef.current.currentTime = Math.max(0, currentTime - 2);
          } else if (e.key === " ") {
            e.preventDefault();
            togglePlay();
          }
        }}
        className={`relative h-24 w-full bg-[#F6F7F9] border border-[#E2E5EB] rounded-lg px-3 flex items-center gap-[2px] select-none overflow-hidden ${
          clip ? "cursor-pointer" : "cursor-default"
        }`}
      >
        {isGenerating && !isStreaming ? (
          <div className="w-full flex items-center justify-center gap-1.5">
            {Array.from({ length: 24 }).map((_, i) => (
              <span
                key={i}
                className="w-1 bg-blue-700/60 rounded-full animate-pulse"
                style={{
                  height: `${18 + ((i * 19) % 44)}px`,
                  animationDelay: `${i * 45}ms`,
                }}
              />
            ))}
          </div>
        ) : (
          peaks.map((peak, index) => {
            const barPosition = (index + 0.5) / peaks.length;
            const isPlayed = clip ? barPosition <= progressRatio : false;
            const heightPercent = Math.max(10, Math.round(peak * 86));
            return (
              <div
                key={index}
                className={`flex-1 rounded-xs transition-colors duration-100 ${
                  isStreaming
                    ? "bg-blue-700"
                    : !clip
                    ? "bg-[#D8DCE5]"
                    : isPlayed
                    ? "bg-blue-700"
                    : "bg-[#C7CDD9] hover:bg-[#9BA4B5]"
                }`}
                style={{ height: `${heightPercent}%` }}
              />
            );
          })
        )}
      </div>

      {/* Transport & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!clip || isGenerating}
            aria-label={isPlaying ? "暫停播放" : "開始播放"}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-[#E2E5EB] disabled:text-[#8C93A4] text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            disabled={!clip || isGenerating}
            aria-label="從頭播放"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-[#E2E5EB] text-[#111318] hover:bg-[#F6F7F9] disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="pl-2 font-mono-tabular text-xs text-[#111318]">
            <span>{formatTimecode(currentTime)}</span>
            <span className="text-[#8C93A4] mx-1">/</span>
            <span className="text-[#555B6E]">{formatTimecode(duration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Speed selector */}
          <div className="flex items-center bg-[#F6F7F9] border border-[#E2E5EB] rounded-lg p-0.5">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-2 py-1 text-xs font-mono-tabular rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  playbackRate === rate
                    ? "bg-white text-[#111318] shadow-xs font-medium"
                    : "text-[#555B6E] hover:text-[#111318]"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          {/* Volume */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "取消靜音" : "靜音"}
              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#555B6E] hover:text-[#111318] hover:bg-[#F6F7F9] transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (v > 0 && isMuted) setIsMuted(false);
              }}
              aria-label="音量大小"
              className="w-16 accent-blue-700 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Technical format line */}
      <div className="pt-3 border-t border-[#E2E5EB] flex items-center justify-between text-xs text-[#555B6E]">
        <span className="font-mono-tabular">24 kHz · 16-bit PCM · Mono WAV</span>
        <span className="truncate max-w-[220px]">
          {clip ? clip.modelUsed : "gemini-3.8-flash-lite-tts"}
        </span>
      </div>
    </div>
  );
};
