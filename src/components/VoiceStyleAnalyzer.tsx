import React, { useRef, useState } from "react";
import {
  AudioLines,
  Check,
  Loader2,
  Upload,
  UserPlus,
  Wand2,
} from "lucide-react";
import type { VoiceId } from "../types/voice";

export interface VoiceAnalysisResult {
  recommendedVoice: VoiceId;
  suggestedTitle: string;
  voiceSummaryZh: string;
  stylePrompt: string;
  sampleTranscript: string;
}

interface VoiceStyleAnalyzerProps {
  onApplyToStudio: (result: VoiceAnalysisResult) => void;
  onAddToBatchCast: (result: VoiceAnalysisResult) => void;
}

const SAMPLE_REFERENCE_URL = "/assets/aistudio/________44856cc2.m4a";

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export const VoiceStyleAnalyzer: React.FC<VoiceStyleAnalyzerProps> = ({
  onApplyToStudio,
  onAddToBatchCast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>("隱真參考錄音.m4a");
  const [previewUrl, setPreviewUrl] = useState<string>(SAMPLE_REFERENCE_URL);
  const [isCustomBlobUrl, setIsCustomBlobUrl] = useState<boolean>(false);
  const [audioPayload, setAudioPayload] = useState<{
    base64: string;
    mimeType: string;
  } | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<VoiceAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const handleFileSelected = async (file: File) => {
    setError(null);
    setAnalysis(null);
    setAddedFeedback(false);

    if (file.size > 18 * 1024 * 1024) {
      setError("音檔大小請勿超過 18 MB。");
      return;
    }

    const buffer = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);
    const mimeType =
      file.type ||
      (file.name.toLowerCase().endsWith(".m4a")
        ? "audio/mp4"
        : file.name.toLowerCase().endsWith(".mp3")
        ? "audio/mpeg"
        : file.name.toLowerCase().endsWith(".wav")
        ? "audio/wav"
        : "audio/mp4");

    if (isCustomBlobUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    const blobUrl = URL.createObjectURL(file);
    setPreviewUrl(blobUrl);
    setIsCustomBlobUrl(true);
    setFileName(file.name);
    setAudioPayload({ base64, mimeType });
  };

  const handleAnalyze = async () => {
    setError(null);
    setAddedFeedback(false);
    setIsAnalyzing(true);

    try {
      let payload = audioPayload;
      if (!payload) {
        // Load the built-in attached reference audio file directly
        const res = await fetch(SAMPLE_REFERENCE_URL);
        if (!res.ok) {
          throw new Error("無法讀取參考音檔，請重新上傳音訊檔案。");
        }
        const buf = await res.arrayBuffer();
        payload = {
          base64: arrayBufferToBase64(buf),
          mimeType: "audio/mp4",
        };
        setAudioPayload(payload);
      }

      const apiRes = await fetch("/api/tts/analyze-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: payload.base64,
          mimeType: payload.mimeType,
        }),
      });
      const rawText = await apiRes.text();
      let data: Partial<VoiceAnalysisResult> & { error?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Partial<VoiceAnalysisResult> & {
            error?: string;
          };
        } catch {
          throw new Error(
            `伺服器暫時無法回應（HTTP ${apiRes.status}），請稍候幾秒再試一次。`
          );
        }
      }
      if (!apiRes.ok) {
        throw new Error(data.error || "音檔分析失敗");
      }

      setAnalysis(data as VoiceAnalysisResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "音檔分析過程發生錯誤");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <AudioLines className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold text-[#111318]">
              參考音檔風格分析（模擬說話語氣與節奏）
            </h2>
          </div>
          <p className="text-xs text-[#555B6E] mt-1 leading-relaxed max-w-2xl">
            匯入一段您的錄音（支援 `.m4a`、`.mp3`、`.wav`、`.webm`），AI 會分析您的音域、語速與停頓習慣，自動配對最接近的基底聲線並生成風格指示（屬於語氣模擬，非聲紋複製）。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileSelected(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>上傳音檔</span>
          </button>

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-[#8C93A4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>{isAnalyzing ? "分析中..." : "分析說話風格"}</span>
          </button>
        </div>
      </div>

      {/* Reference Audio Preview Row */}
      <div className="p-3.5 rounded-lg bg-[#F6F7F9]/70 border border-[#E2E5EB] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#111318] truncate">
            目前參考音檔：{fileName}
          </div>
          <div className="text-[11px] text-[#555B6E] mt-0.5">
            點擊右側「分析說話風格」即可萃取聲線設定
          </div>
        </div>
        <audio
          controls
          src={previewUrl}
          className="h-9 max-w-full sm:w-72"
        />
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {analysis && (
        <div className="p-4 rounded-lg bg-[#F6F7F9]/60 border border-[#E2E5EB] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-[#111318]">
              {analysis.suggestedTitle}
            </div>
            <div className="text-xs text-[#555B6E]">
              建議基底聲線：
              <span className="font-mono-tabular font-semibold text-[#111318] ml-1">
                {analysis.recommendedVoice}
              </span>
            </div>
          </div>

          <p className="text-xs text-[#111318] leading-relaxed">
            {analysis.voiceSummaryZh}
          </p>

          <div className="p-2.5 rounded-md bg-white border border-[#E2E5EB] text-xs text-[#555B6E] leading-relaxed">
            <span className="font-medium text-[#111318] mr-1.5">
              生成風格指示：
            </span>
            {analysis.stylePrompt}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onAddToBatchCast(analysis);
                setAddedFeedback(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] bg-white hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {addedFeedback ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" />
              )}
              <span>
                {addedFeedback ? "已加入多角色角色庫" : "加入多角色角色庫"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onApplyToStudio(analysis)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>套用至下方聲音設計</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
