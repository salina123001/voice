import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Eraser,
  Loader2,
  Mic,
  Radio,
  RefreshCw,
  Sparkles,
  Volume2,
  Wand2,
} from "lucide-react";
import { AudioLibrary } from "./components/AudioLibrary";
import { BatchStudioEditor } from "./components/BatchStudioEditor";
import { DialogueEditor } from "./components/DialogueEditor";
import { VoiceSelector } from "./components/VoiceSelector";
import {
  VoiceStyleAnalyzer,
  type VoiceAnalysisResult,
} from "./components/VoiceStyleAnalyzer";
import { WaveformPlayer } from "./components/WaveformPlayer";
import {
  DIALOGUE_TEMPLATES,
  INITIAL_BATCH_LINES,
  INITIAL_CAST_CHARACTERS,
  SNOWMAN_BATCH_LINES,
  SNOWMAN_CAST_CHARACTERS,
  STYLE_PRESETS,
  VOICE_DESIGN_PRESETS,
  VOICE_OPTIONS,
} from "./data/presets";
import type {
  BatchLineItem,
  CastCharacter,
  DialogueSpeaker,
  DialogueTurn,
  GeneratedAudioItem,
  StudioMode,
  SynthesisMethod,
  VoiceId,
} from "./types/voice";
import {
  analyzeAudioWaveform,
  base64AudioToBlob,
  base64ToUint8Array,
  clearAllAudioClips,
  concatenateWavBlobs,
  deleteAudioClip,
  formatTimecode,
  loadAudioClips,
  pcm16ToWavBlob,
  saveAudioClip,
} from "./utils/audio";

async function readJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<T & { error?: string }> {
  const raw = await res.text();
  if (!raw) return {} as T & { error?: string };
  try {
    return JSON.parse(raw) as T & { error?: string };
  } catch {
    throw new Error(
      `伺服器暫時無法回應（HTTP ${res.status}），請稍候幾秒再試一次。`
    );
  }
}

export default function App() {
  const [mode, setMode] = useState<StudioMode>("batch");

  // Single & Voice Design state
  const [selectedVoice, setSelectedVoice] = useState<VoiceId | null>("Zephyr");
  const [stylePrompt, setStylePrompt] = useState<string>(
    VOICE_DESIGN_PRESETS[0].stylePrompt
  );
  const [scriptText, setScriptText] = useState<string>(
    VOICE_DESIGN_PRESETS[0].sampleText
  );
  const [useExpressiveModel, setUseExpressiveModel] = useState<boolean>(true);
  const [synthesisMethod, setSynthesisMethod] =
    useState<SynthesisMethod>("standard");
  const [customPresets, setCustomPresets] = useState<
    Array<{
      id: string;
      label: string;
      stylePrompt: string;
      sampleText: string;
      recommendedVoice: VoiceId;
      useExpressiveModel: boolean;
    }>
  >([]);

  // Dual-speaker dialogue state
  const initialTemplate = DIALOGUE_TEMPLATES[0];
  const [speakers, setSpeakers] = useState<[DialogueSpeaker, DialogueSpeaker]>(
    initialTemplate.speakers
  );
  const [turns, setTurns] = useState<DialogueTurn[]>(() =>
    initialTemplate.turns.map((t, i) => ({
      id: `init_turn_${i}`,
      speaker: t.speaker,
      text: t.text,
    }))
  );

  // Playback & Library state
  const [clips, setClips] = useState<GeneratedAudioItem[]>([]);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  // Generation & Polishing status
  const [isGenerating, setIsGenerating] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingLevel, setStreamingLevel] = useState(0);
  const [isPolishing, setIsPolishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  // Multi-character batch state
  const [batchCharacters, setBatchCharacters] = useState<CastCharacter[]>(
    () => INITIAL_CAST_CHARACTERS
  );
  const [batchLines, setBatchLines] = useState<BatchLineItem[]>(() =>
    INITIAL_BATCH_LINES.map((item, idx) => ({
      id: `batch_init_${idx}`,
      characterId: item.characterId,
      text: item.text,
      status: "idle",
    }))
  );
  const [batchPauseSeconds, setBatchPauseSeconds] = useState<number>(0.6);
  const [batchMergeOutput, setBatchMergeOutput] = useState<boolean>(true);
  const [batchProgressText, setBatchProgressText] = useState<string | null>(
    null
  );

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const singleAbortRef = useRef<AbortController | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);

  // Load persisted audio clips from IndexedDB on startup
  useEffect(() => {
    let mounted = true;
    loadAudioClips().then((saved) => {
      if (!mounted) return;
      setClips(saved);
      if (saved.length > 0) {
        setActiveClipId(saved[0].id);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeClip =
    clips.find((c) => c.id === activeClipId) || clips[0] || null;

  const activePresets = [
    ...customPresets,
    ...(mode === "design" ? VOICE_DESIGN_PRESETS : STYLE_PRESETS),
  ];
  const matchedActivePreset = activePresets.find(
    (p) => stylePrompt.trim().length > 0 && stylePrompt === p.stylePrompt
  );
  const effectiveVoiceId: VoiceId =
    selectedVoice ?? matchedActivePreset?.recommendedVoice ?? "Kore";
  const selectedVoiceObj = VOICE_OPTIONS.find((v) => v.id === selectedVoice);
  const effectiveVoiceObj = VOICE_OPTIONS.find(
    (v) => v.id === effectiveVoiceId
  );
  const hasVoiceOrStyle = Boolean(selectedVoice || stylePrompt.trim());

  const handleModeSwitch = (nextMode: StudioMode) => {
    setErrorMessage(null);
    setMode(nextMode);
    if (nextMode === "design") {
      setUseExpressiveModel(true);
    } else if (nextMode === "single" && stylePrompt === VOICE_DESIGN_PRESETS[0].stylePrompt) {
      setUseExpressiveModel(true);
    }
  };

  const insertMarkerAtCursor = (marker: string) => {
    const el = textareaRef.current;
    if (!el) {
      setScriptText((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}${marker} `);
      return;
    }
    const start = el.selectionStart ?? scriptText.length;
    const end = el.selectionEnd ?? scriptText.length;
    const before = scriptText.slice(0, start);
    const after = scriptText.slice(end);
    const needsLeadingSpace = before.length > 0 && !before.endsWith(" ") && !before.endsWith("\n");
    const needsTrailingSpace = after.length > 0 && !after.startsWith(" ") && !after.startsWith("\n");
    const inserted = `${needsLeadingSpace ? " " : ""}${marker}${needsTrailingSpace ? " " : ""}`;
    const nextValue = `${before}${inserted}${after}`;
    setScriptText(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const pos = start + inserted.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleScriptPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (!pasted) return;
    const match = pasted.match(
      /^\s*(?:語氣指示|風格指示|語氣設定|Style)\s*[:：]\s*(.+?)(?:\r?\n|$)/i
    );
    if (!match) return;

    e.preventDefault();
    const extractedStyle = match[1].trim();
    const remainingText = pasted.slice(match[0].length).replace(/^\s+/, "");
    if (extractedStyle) {
      setStylePrompt(extractedStyle);
      setPasteNotice("已自動將「語氣指示」填入上方風格欄位");
      setTimeout(() => setPasteNotice(null), 4500);
    }
    setScriptText(remainingText);
  };

  const handleInsertParagraphPauses = () => {
    const lines = scriptText.split(/\r?\n/);
    const updated = lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (idx === lines.length - 1) return line;
      if (/<breath>\s*$/i.test(trimmed)) return line;
      return `${trimmed} <breath>`;
    });
    setScriptText(updated.join("\n"));
  };

  const handleApplyDialogueTemplate = (templateId: string) => {
    const found = DIALOGUE_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    setSpeakers(found.speakers);
    setTurns(
      found.turns.map((t, idx) => ({
        id: `tpl_${templateId}_${Date.now()}_${idx}`,
        speaker: t.speaker,
        text: t.text,
      }))
    );
    setErrorMessage(null);
  };

  const handlePolishScript = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed || isPolishing) return;
    setErrorMessage(null);
    setIsPolishing(true);

    try {
      const res = await fetch("/api/tts/polish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          tone: stylePrompt || "自然口語、流暢易讀",
        }),
      });
      const data = await readJsonSafe<{ text: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || "腳本潤飾失敗");
      }
      setScriptText(data.text);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "腳本潤飾發生錯誤"
      );
    } finally {
      setIsPolishing(false);
    }
  };

  const commitGeneratedClip = useCallback(
    async (params: {
      blob: Blob;
      mode: Exclude<StudioMode, "library">;
      title: string;
      voiceSummary: string;
      styleSummary: string;
      scriptPreview: string;
      modelUsed: string;
    }) => {
      const { peaks, duration } = await analyzeAudioWaveform(params.blob, 72);
      const item: GeneratedAudioItem = {
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: params.title,
        mode: params.mode,
        voiceSummary: params.voiceSummary,
        styleSummary: params.styleSummary,
        scriptPreview: params.scriptPreview,
        modelUsed: params.modelUsed,
        durationSeconds: duration,
        byteSize: params.blob.size,
        createdAt: Date.now(),
        peaks,
        blob: params.blob,
      };
      setClips((prev) => [item, ...prev]);
      setActiveClipId(item.id);
      setAutoPlaySignal((s) => s + 1);
      await saveAudioClip(item);
    },
    []
  );

  const handleStreamSynthesis = async (currentMode: "single" | "design") => {
    const cleanText = scriptText.trim();
    if (!cleanText) {
      setErrorMessage("請先輸入要轉換成語音的文字內容。");
      return;
    }
    if (!hasVoiceOrStyle) {
      setErrorMessage("請至少選擇一個基礎聲線，或輸入／點選角色口吻設計。");
      return;
    }

    const controller = new AbortController();
    streamAbortRef.current = controller;
    setIsGenerating(true);
    setIsStreaming(true);
    setErrorMessage(null);

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const audioCtx = new AudioCtx({ sampleRate: 24000 });
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => undefined);
    }
    let nextStartTime = audioCtx.currentTime + 0.05;
    const pcmChunks: Uint8Array[] = [];
    let modelUsed =
      currentMode === "design"
        ? "gemini-3.8-flash-tts"
        : "gemini-3.8-flash-lite-tts";

    try {
      const res = await fetch("/api/tts/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: currentMode,
          text: cleanText,
          voiceName:
            selectedVoice ?? matchedActivePreset?.recommendedVoice ?? null,
          style: stylePrompt,
          useExpressiveModel: currentMode === "design" || useExpressiveModel,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await readJsonSafe(res).catch(() => ({
          error: `即時串流語音合成失敗（HTTP ${res.status}）`,
        }));
        throw new Error(errData.error || "即時串流語音合成失敗");
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error("瀏覽器不支援串流讀取");
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const block of lines) {
          const dataLine = block
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!dataLine) continue;

          const payload = JSON.parse(dataLine.slice(6)) as {
            chunk?: string;
            done?: boolean;
            error?: string;
            modelUsed?: string;
          };

          if (payload.error) {
            throw new Error(payload.error);
          }
          if (payload.modelUsed) {
            modelUsed = payload.modelUsed;
          }
          if (payload.chunk) {
            const bytes = base64ToUint8Array(payload.chunk);
            pcmChunks.push(bytes);

            // Convert 16-bit LE signed PCM to Float32 for Web Audio playback
            const sampleCount = Math.floor(bytes.byteLength / 2);
            if (sampleCount > 0) {
              const dataView = new DataView(
                bytes.buffer,
                bytes.byteOffset,
                bytes.byteLength
              );
              const float32 = new Float32Array(sampleCount);
              let peak = 0;
              for (let i = 0; i < sampleCount; i++) {
                const int16 = dataView.getInt16(i * 2, true);
                const val = int16 / 32768;
                float32[i] = val;
                if (Math.abs(val) > peak) peak = Math.abs(val);
              }
              setStreamingLevel(Math.min(1, peak * 1.4));

              const audioBuf = audioCtx.createBuffer(1, sampleCount, 24000);
              audioBuf.copyToChannel(float32, 0);
              const source = audioCtx.createBufferSource();
              source.buffer = audioBuf;
              source.connect(audioCtx.destination);

              const startAt = Math.max(audioCtx.currentTime, nextStartTime);
              source.start(startAt);
              nextStartTime = startAt + audioBuf.duration;
            }
          }
        }
      }

      if (pcmChunks.length > 0) {
        const wavBlob = pcm16ToWavBlob(pcmChunks, 24000, 1, 16);
        await commitGeneratedClip({
          blob: wavBlob,
          mode: currentMode,
          title:
            cleanText.slice(0, 22) + (cleanText.length > 22 ? "..." : ""),
          voiceSummary: selectedVoice
            ? selectedVoiceObj?.displayName || selectedVoice
            : `自動底聲 (${effectiveVoiceObj?.displayName || effectiveVoiceId})`,
          styleSummary: stylePrompt.trim() || "預設自然語氣",
          scriptPreview: cleanText,
          modelUsed,
        });
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setErrorMessage(
          err instanceof Error ? err.message : "串流合成發生錯誤"
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingLevel(0);
      setIsGenerating(false);
      streamAbortRef.current = null;
      setTimeout(() => {
        audioCtx.close().catch(() => undefined);
      }, 2500);
    }
  };

  const handleCancelSingle = () => {
    streamAbortRef.current?.abort();
    singleAbortRef.current?.abort();
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    setErrorMessage(null);

    if (mode === "library") {
      setMode("single");
      return;
    }

    if (mode === "batch") {
      await handleBatchGenerate();
      return;
    }

    if ((mode === "single" || mode === "design") && synthesisMethod === "stream") {
      await handleStreamSynthesis(mode);
      return;
    }

    if (mode === "dialogue") {
      const validTurns = turns.filter((t) => t.text.trim().length > 0);
      if (validTurns.length === 0) {
        setErrorMessage("請至少填寫一段對話台詞。");
        return;
      }
    } else {
      const cleanText = scriptText.trim();
      if (!cleanText) {
        setErrorMessage("請先輸入要轉換成語音的配音腳本內容。");
        textareaRef.current?.focus();
        return;
      }
      if (!hasVoiceOrStyle) {
        setErrorMessage("請至少選擇一個基礎聲線，或輸入／點選角色口吻設計。");
        return;
      }
    }

    const controller = new AbortController();
    singleAbortRef.current = controller;
    setIsGenerating(true);

    try {
      if (mode === "dialogue") {
        const validTurns = turns.filter((t) => t.text.trim().length > 0);

        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "dialogue",
            speakers,
            turns: validTurns.map((t) => ({
              speaker: t.speaker,
              text: t.text,
            })),
          }),
          signal: controller.signal,
        });
        const data = await readJsonSafe<{
          audioBase64: string;
          mimeType?: string;
          modelUsed?: string;
        }>(res);
        if (!res.ok) {
          throw new Error(data.error || "雙人對話合成失敗");
        }

        const blob = base64AudioToBlob(
          data.audioBase64,
          data.mimeType || "audio/wav"
        );
        const preview = validTurns
          .map((t) => `${t.speaker}: ${t.text}`)
          .join(" / ");

        await commitGeneratedClip({
          blob,
          mode: "dialogue",
          title: `${speakers[0].name} × ${speakers[1].name} 對話錄音`,
          voiceSummary: `${speakers[0].voiceName} + ${speakers[1].voiceName}`,
          styleSummary: "雙人多軌語音合成",
          scriptPreview: preview,
          modelUsed: data.modelUsed || "gemini-3.8-flash-tts",
        });
      } else {
        const cleanText = scriptText.trim();

        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            text: cleanText,
            voiceName:
              selectedVoice ?? matchedActivePreset?.recommendedVoice ?? null,
            style: stylePrompt,
            useExpressiveModel: mode === "design" || useExpressiveModel,
          }),
          signal: controller.signal,
        });
        const data = await readJsonSafe<{
          audioBase64: string;
          mimeType?: string;
          modelUsed?: string;
        }>(res);
        if (!res.ok) {
          throw new Error(data.error || "語音合成失敗");
        }

        const blob = base64AudioToBlob(
          data.audioBase64,
          data.mimeType || "audio/wav"
        );

        await commitGeneratedClip({
          blob,
          mode,
          title:
            cleanText.slice(0, 22) + (cleanText.length > 22 ? "..." : ""),
          voiceSummary: selectedVoice
            ? selectedVoiceObj?.displayName || selectedVoice
            : `自動底聲 (${effectiveVoiceObj?.displayName || effectiveVoiceId})`,
          styleSummary: stylePrompt.trim() || "預設自然語氣",
          scriptPreview: cleanText,
          modelUsed: data.modelUsed || "gemini-3.8-flash-lite-tts",
        });
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setErrorMessage(
          err instanceof Error ? err.message : "語音生成失敗，請稍後再試。"
        );
      }
    } finally {
      setIsGenerating(false);
      singleAbortRef.current = null;
    }
  };

  const handleResetStorySample = (sample: "stoploss" | "snowman" = "stoploss") => {
    const nextChars =
      sample === "snowman" ? SNOWMAN_CAST_CHARACTERS : INITIAL_CAST_CHARACTERS;
    const nextLines =
      sample === "snowman" ? SNOWMAN_BATCH_LINES : INITIAL_BATCH_LINES;
    setBatchCharacters(nextChars);
    setBatchLines(
      nextLines.map((item, idx) => ({
        id: `batch_reset_${sample}_${Date.now()}_${idx}`,
        characterId: item.characterId,
        text: item.text,
        status: "idle",
      }))
    );
    setErrorMessage(null);
  };

  const handleCancelBatch = () => {
    batchAbortRef.current?.abort();
  };

  const handleBatchGenerate = async () => {
    if (isGenerating) return;
    const validLines = batchLines.filter((l) => l.text.trim().length > 0);
    if (validLines.length === 0) {
      setErrorMessage("請至少輸入一段台詞內容。");
      return;
    }

    const controller = new AbortController();
    batchAbortRef.current = controller;
    setErrorMessage(null);
    setIsGenerating(true);

    // Clear previous per-line statuses for valid lines
    setBatchLines((prev) =>
      prev.map((l) =>
        l.text.trim().length > 0
          ? { ...l, status: "idle", error: undefined }
          : l
      )
    );

    const completedBlobs: Blob[] = [];
    const usedCharNames = new Set<string>();
    let anyFailed = false;

    try {
      for (let i = 0; i < validLines.length; i++) {
        if (controller.signal.aborted) break;

        const targetLine = validLines[i];
        const character =
          batchCharacters.find((c) => c.id === targetLine.characterId) ||
          batchCharacters[0];
        const charName = character?.name || "角色";
        usedCharNames.add(charName);

        setBatchProgressText(
          `正在合成第 ${i + 1} / ${validLines.length} 段（${charName}）...`
        );
        setBatchLines((prev) =>
          prev.map((l) =>
            l.id === targetLine.id ? { ...l, status: "generating" } : l
          )
        );

        try {
          const res = await fetch("/api/tts/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "design",
              text: targetLine.text.trim(),
              voiceName: character?.voiceName || "Kore",
              style: character?.style || "",
              useExpressiveModel: character?.useExpressiveModel ?? true,
            }),
            signal: controller.signal,
          });
          const data = await readJsonSafe<{
            audioBase64: string;
            mimeType?: string;
            modelUsed?: string;
          }>(res);
          if (!res.ok) {
            throw new Error(data.error || "語音生成失敗");
          }

          const blob = base64AudioToBlob(
            data.audioBase64,
            data.mimeType || "audio/wav"
          );
          const { duration } = await analyzeAudioWaveform(blob, 32);
          completedBlobs.push(blob);

          setBatchLines((prev) =>
            prev.map((l) =>
              l.id === targetLine.id
                ? {
                    ...l,
                    status: "done",
                    blob,
                    durationSeconds: duration,
                    error: undefined,
                  }
                : l
            )
          );

          // If user doesn't want to merge, save each clip individually to library
          if (!batchMergeOutput) {
            await commitGeneratedClip({
              blob,
              mode: "batch",
              title: `${charName}：${targetLine.text.trim().slice(0, 16)}`,
              voiceSummary: `${charName} (${character?.voiceName || "Kore"})`,
              styleSummary: character?.style || "多角色單段配音",
              scriptPreview: targetLine.text.trim(),
              modelUsed: data.modelUsed || "gemini-3.8-flash-tts",
            });
          }
        } catch (err) {
          if ((err as Error)?.name === "AbortError") {
            setBatchLines((prev) =>
              prev.map((l) =>
                l.id === targetLine.id ? { ...l, status: "idle" } : l
              )
            );
            break;
          }
          anyFailed = true;
          const msg = err instanceof Error ? err.message : "生成失敗";
          setBatchLines((prev) =>
            prev.map((l) =>
              l.id === targetLine.id
                ? { ...l, status: "error", error: msg }
                : l
            )
          );
          setErrorMessage(`第 ${i + 1} 段（${charName}）合成失敗：${msg}`);
        }
      }

      if (
        batchMergeOutput &&
        completedBlobs.length > 0 &&
        !controller.signal.aborted
      ) {
        setBatchProgressText("正在合併多角色完整 WAV 音軌...");
        const mergedBlob = await concatenateWavBlobs(
          completedBlobs,
          batchPauseSeconds
        );
        const charSummary = Array.from(usedCharNames).slice(0, 4).join("、");
        const suffix = usedCharNames.size > 4 ? ` 等 ${usedCharNames.size} 位角色` : "";
        const scriptSummary = validLines
          .map((l) => l.text.trim())
          .join(" / ");

        await commitGeneratedClip({
          blob: mergedBlob,
          mode: "batch",
          title: `多角色故事合輯（共 ${completedBlobs.length} 段）`,
          voiceSummary: `${charSummary}${suffix}`,
          styleSummary: `多角色分軌合併 · 段間停頓 ${batchPauseSeconds}s`,
          scriptPreview: scriptSummary,
          modelUsed: "gemini-3.8-flash-tts",
        });
      } else if (anyFailed && completedBlobs.length === 0) {
        setErrorMessage("批次生成未成功，請檢查網路或 API 金鑰設定後再試。");
      }
    } finally {
      setIsGenerating(false);
      setBatchProgressText(null);
      batchAbortRef.current = null;
    }
  };

  const handleDeleteClip = async (id: string) => {
    await deleteAudioClip(id);
    setClips((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeClipId === id) {
        setActiveClipId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleClearAllClips = async () => {
    await clearAllAudioClips();
    setClips([]);
    setActiveClipId(null);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111318] flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="bg-white border-b border-[#E2E5EB] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleModeSwitch("single")}
            className="font-display text-lg font-bold tracking-tight text-[#111318] whitespace-nowrap shrink-0 cursor-pointer"
          >
            聲語錄音室
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="主要工作區導覽"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: "single", label: "語音合成" },
                { id: "dialogue", label: "雙人對話" },
                { id: "batch", label: "多角色配音" },
                { id: "design", label: "聲音設計" },
                { id: "library", label: `音檔庫 (${clips.length})` },
              ] as const
            ).map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModeSwitch(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "border-blue-700 text-[#111318] font-semibold"
                      : "border-transparent text-[#555B6E] hover:text-[#111318]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Refresh & Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.location.reload()}
              title="重新整理頁面"
              aria-label="重新整理頁面"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[#555B6E]" />
              <span className="hidden sm:inline">重新整理</span>
            </button>
            <button
              type="button"
              onClick={
                mode === "batch" ? handleBatchGenerate : handleGenerate
              }
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-[#8C93A4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>
                {mode === "library"
                  ? "新增語音"
                  : isGenerating
                  ? "合成中..."
                  : mode === "batch"
                  ? "全部生成"
                  : "生成語音"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Mode Bar */}
        <div className="md:hidden border-t border-[#E2E5EB] px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: "single", label: "語音合成" },
              { id: "dialogue", label: "雙人對話" },
              { id: "batch", label: "多角色配音" },
              { id: "design", label: "聲音設計" },
              { id: "library", label: `音檔庫 (${clips.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleModeSwitch(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                mode === item.id
                  ? "bg-blue-700 text-white"
                  : "text-[#555B6E] bg-[#F6F7F9]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Active Studio Workbench */}
          <section className="lg:col-span-7 flex flex-col gap-6">
            {/* Editorial Section Header */}
            <div className="flex flex-col gap-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318] [text-wrap:balance]">
                {mode === "single" && "單人語音合成工作台"}
                {mode === "dialogue" && "雙人對話劇本錄音室"}
                {mode === "batch" && "多角色故事批次配音台"}
                {mode === "design" && "客製化聲音設計實驗室"}
                {mode === "library" && "本機錄音作品音檔庫"}
              </h1>
              <p className="text-sm text-[#555B6E] max-w-2xl leading-relaxed">
                {mode === "single" &&
                  "輸入文章、播報稿或旁白腳本，搭配預建專業聲線與語氣指示，生成高傳真 24kHz WAV 音訊。"}
                {mode === "dialogue" &&
                  "為兩位角色各自指定聲線與口吻，透過自然接話與發聲標記，一次輸出完整雙人對談音軌。"}
                {mode === "batch" &&
                  "自由設定多位不同角色的聲線與口吻，編排各自台詞後一鍵依序合成，並自動合併為完整故事音檔。"}
                {mode === "design" &&
                  "透過細膩的角色設定與情感描述塑造專屬聲線，並穿插換氣、輕笑或驚嘆等生動細節。"}
                {mode === "library" &&
                  "管理您在本機瀏覽器生成的所有語音片段，支援即時波形試聽、篩選與 WAV 原檔匯出。"}
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 flex items-start justify-between gap-4"
              >
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  關閉
                </button>
              </div>
            )}

            {mode === "library" ? (
              <AudioLibrary
                clips={clips}
                activeClipId={activeClip?.id || null}
                onSelectClip={(clip) => {
                  setActiveClipId(clip.id);
                  setAutoPlaySignal((s) => s + 1);
                }}
                onDeleteClip={handleDeleteClip}
                onClearAll={handleClearAllClips}
                onGoToStudio={(targetMode) => handleModeSwitch(targetMode)}
              />
            ) : mode === "batch" ? (
              <BatchStudioEditor
                characters={batchCharacters}
                onUpdateCharacters={setBatchCharacters}
                lines={batchLines}
                onUpdateLines={setBatchLines}
                pauseSeconds={batchPauseSeconds}
                onChangePauseSeconds={setBatchPauseSeconds}
                mergeOutput={batchMergeOutput}
                onChangeMergeOutput={setBatchMergeOutput}
                isGenerating={isGenerating}
                progressText={batchProgressText}
                onGenerateBatch={handleBatchGenerate}
                onCancelBatch={handleCancelBatch}
                onResetStorySample={handleResetStorySample}
              />
            ) : mode === "dialogue" ? (
              <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 flex flex-col gap-6">
                <DialogueEditor
                  speakers={speakers}
                  onUpdateSpeakers={setSpeakers}
                  turns={turns}
                  onUpdateTurns={setTurns}
                  onApplyTemplate={handleApplyDialogueTemplate}
                />

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs sm:text-sm text-red-800 flex items-start justify-between gap-4"
                  >
                    <span>{errorMessage}</span>
                    <button
                      type="button"
                      onClick={() => setErrorMessage(null)}
                      className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      關閉
                    </button>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E5EB] flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#555B6E]">
                    雙人對話使用 <span className="font-mono-tabular">gemini-3.8-flash-tts</span> 多軌合成
                  </div>
                  <div className="flex items-center gap-2">
                    {isGenerating && (
                      <button
                        type="button"
                        onClick={handleCancelSingle}
                        className="px-3.5 py-2.5 text-xs font-medium text-[#555B6E] hover:text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        取消
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleGenerate}
                      disabled={isGenerating}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-[#8C93A4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isGenerating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                      <span>{isGenerating ? "正在合成對話..." : "合成雙人對話音訊"}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {mode === "design" && (
                  <VoiceStyleAnalyzer
                    onApplyToStudio={(result: VoiceAnalysisResult) => {
                      setSelectedVoice(result.recommendedVoice);
                      setStylePrompt(result.stylePrompt);
                      setUseExpressiveModel(true);
                      if (!scriptText.trim() && result.sampleTranscript) {
                        setScriptText(result.sampleTranscript);
                      }
                      setCustomPresets((prev) => {
                        const filtered = prev.filter(
                          (p) => p.label !== result.suggestedTitle
                        );
                        return [
                          {
                            id: `custom_${Date.now()}`,
                            label: result.suggestedTitle,
                            stylePrompt: result.stylePrompt,
                            sampleText:
                              result.sampleTranscript || scriptText,
                            recommendedVoice: result.recommendedVoice,
                            useExpressiveModel: true,
                          },
                          ...filtered,
                        ];
                      });
                      setErrorMessage(null);
                    }}
                    onAddToBatchCast={(result: VoiceAnalysisResult) => {
                      setBatchCharacters((prev) => [
                        ...prev,
                        {
                          id: `char_ref_${Date.now()}`,
                          name: result.suggestedTitle,
                          voiceName: result.recommendedVoice,
                          style: result.stylePrompt,
                          useExpressiveModel: true,
                        },
                      ]);
                    }}
                  />
                )}

                <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 flex flex-col gap-6">
                  {/* 1. Voice Selection */}
                <VoiceSelector
                  selectedVoice={selectedVoice}
                  onSelectVoice={setSelectedVoice}
                />

                {/* 2. Style Presets & Custom Persona */}
                <div className="pt-5 border-t border-[#E2E5EB] flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-4">
                    <label
                      htmlFor="style-prompt-input"
                      className="text-sm font-semibold text-[#111318]"
                    >
                      {mode === "design"
                        ? "自訂聲線與角色口吻設計"
                        : "語氣與說話風格設定"}
                    </label>
                    <span className="text-xs text-[#555B6E]">
                      點擊範本套用，再點一次可取消選取
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {activePresets.map((preset) => {
                      const isActive = stylePrompt === preset.stylePrompt;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            if (isActive) {
                              setStylePrompt("");
                              setUseExpressiveModel(mode === "design");
                            } else {
                              setStylePrompt(preset.stylePrompt);
                              setScriptText(preset.sampleText);
                              if (preset.recommendedVoice) {
                                setSelectedVoice(preset.recommendedVoice);
                              }
                              setUseExpressiveModel(
                                Boolean(preset.useExpressiveModel) ||
                                  mode === "design"
                              );
                            }
                          }}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700/50 ${
                            isActive
                              ? "bg-blue-700 text-white border-blue-700"
                              : "bg-[#F6F7F9] text-[#111318] border-[#E2E5EB] hover:bg-[#EAECEF]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    id="style-prompt-input"
                    type="text"
                    value={stylePrompt}
                    onChange={(e) => setStylePrompt(e.target.value)}
                    placeholder="描述您想要的音色、語速與情緒，例如：溫暖沉穩的紀錄片旁白，節奏放慢"
                    className="w-full px-3.5 py-2.5 text-sm text-[#111318] bg-[#F6F7F9]/60 border border-[#E2E5EB] rounded-lg focus:outline-none focus:bg-white focus:border-blue-700"
                  />

                  <p
                    className={`text-xs leading-relaxed ${
                      hasVoiceOrStyle ? "text-[#555B6E]" : "text-amber-700"
                    }`}
                  >
                    {selectedVoice && stylePrompt.trim() ? (
                      <>
                        目前合成設定：以「
                        <span className="font-medium text-[#111318]">
                          {selectedVoiceObj?.displayName || selectedVoice}
                        </span>
                        」為底聲，套用「
                        <span className="font-medium text-[#111318]">
                          {matchedActivePreset?.label || "自訂口吻"}
                        </span>
                        」風格（可再點一次任一方取消選取）。
                      </>
                    ) : selectedVoice ? (
                      <>
                        目前合成設定：純粹使用「
                        <span className="font-medium text-[#111318]">
                          {selectedVoiceObj?.displayName || selectedVoice}
                        </span>
                        」原聲（未套用角色口吻修飾）。
                      </>
                    ) : stylePrompt.trim() ? (
                      <>
                        目前合成設定：未手動指定底聲，將自動搭配「
                        <span className="font-medium text-[#111318]">
                          {effectiveVoiceObj?.displayName || effectiveVoiceId}
                        </span>
                        」底聲並套用「
                        <span className="font-medium text-[#111318]">
                          {matchedActivePreset?.label || "自訂口吻"}
                        </span>
                        」風格。
                      </>
                    ) : (
                      "尚未選擇聲線或口吻設定：請點擊上方基礎聲線卡片，或點選／輸入角色口吻描述。"
                    )}
                  </p>
                </div>

                {/* 3. Script Input */}
                <div className="pt-5 border-t border-[#E2E5EB] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="script-textarea"
                      className="text-sm font-semibold text-[#111318]"
                    >
                      配音腳本內容
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePolishScript}
                        disabled={isPolishing || !scriptText.trim()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] disabled:opacity-40 border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isPolishing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        <span>{isPolishing ? "潤飾中..." : "潤飾為口語稿"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setScriptText("")}
                        disabled={!scriptText}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#555B6E] hover:text-[#111318] hover:bg-[#F6F7F9] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>清空</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    id="script-textarea"
                    ref={textareaRef}
                    rows={6}
                    value={scriptText}
                    onChange={(e) => setScriptText(e.target.value)}
                    onPaste={handleScriptPaste}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleGenerate();
                      }
                    }}
                    placeholder="在此輸入要生成的文字內容，或直接貼上包含「語氣指示：...」的腳本，系統會自動分離設定。"
                    className="w-full p-4 text-[15px] leading-relaxed text-[#111318] bg-[#F6F7F9]/50 border border-[#E2E5EB] rounded-lg focus:outline-none focus:bg-white focus:border-blue-700 resize-y"
                  />

                  {pasteNotice && (
                    <p className="text-xs text-blue-700 font-medium">
                      {pasteNotice}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[#555B6E] mr-1">
                        插入發聲表情：
                      </span>
                      {(
                        [
                          { token: "<breath>", label: "換氣" },
                          { token: "<laugh>", label: "輕笑" },
                          { token: "<gasp>", label: "驚嘆" },
                        ] as const
                      ).map((cue) => (
                        <button
                          key={cue.token}
                          type="button"
                          onClick={() => insertMarkerAtCursor(cue.token)}
                          className="px-2.5 py-1 text-xs text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          +{cue.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleInsertParagraphPauses}
                        disabled={!scriptText.trim()}
                        className="px-2.5 py-1 text-xs text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 border border-blue-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        段落間加入停頓
                      </button>
                    </div>

                    <span className="text-xs font-mono-tabular text-[#555B6E]">
                      {scriptText.length} / 5,000 字元
                    </span>
                  </div>
                </div>

                {/* 4. Synthesis Mode & Generate Action */}
                <div className="pt-5 border-t border-[#E2E5EB] flex flex-col gap-3">
                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs sm:text-sm text-red-800 flex items-start justify-between gap-4"
                    >
                      <span>{errorMessage}</span>
                      <button
                        type="button"
                        onClick={() => setErrorMessage(null)}
                        className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        關閉
                      </button>
                    </div>
                  )}

                  {isGenerating && (
                    <p className="text-xs text-blue-700 font-medium">
                      {isStreaming
                        ? "正在即時串流語音音訊，請稍候..."
                        : "正在合成高傳真 WAV 語音檔案，完成後會自動載入右側播放器..."}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-1 p-1 bg-[#F6F7F9] border border-[#E2E5EB] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setSynthesisMethod("standard")}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          synthesisMethod === "standard"
                            ? "bg-white text-[#111318] shadow-xs"
                            : "text-[#555B6E] hover:text-[#111318]"
                        }`}
                      >
                        標準 WAV 合成
                      </button>
                      <button
                        type="button"
                        onClick={() => setSynthesisMethod("stream")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          synthesisMethod === "stream"
                            ? "bg-white text-[#111318] shadow-xs"
                            : "text-[#555B6E] hover:text-[#111318]"
                        }`}
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>即時串流播放</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {isGenerating && (
                        <button
                          type="button"
                          onClick={handleCancelSingle}
                          className="px-3.5 py-2.5 text-xs font-medium text-[#555B6E] hover:text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          取消
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-[#8C93A4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isGenerating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        <span>
                          {isStreaming
                            ? "即時串流中..."
                            : isGenerating
                            ? "語音生成中..."
                            : synthesisMethod === "stream"
                            ? "開始串流生成 (Ctrl+Enter)"
                            : "生成語音檔案 (Ctrl+Enter)"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Sticky Mastering & Playback Console */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-6">
            <WaveformPlayer
              clip={activeClip}
              isGenerating={isGenerating}
              isStreaming={isStreaming}
              streamingLevel={streamingLevel}
              autoPlaySignal={autoPlaySignal}
            />

            {/* Recent Takes Quick Switcher */}
            <div className="bg-white border border-[#E2E5EB] rounded-xl p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111318]">
                  最近生成紀錄
                </h3>
                {clips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleModeSwitch("library")}
                    className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    檢視全部 ({clips.length})
                  </button>
                )}
              </div>

              {clips.length === 0 ? (
                <p className="text-xs text-[#555B6E] py-3 leading-relaxed">
                  尚未產生任何音檔。點擊左側「生成語音檔案」後，音訊將立即顯示於上方波形播放器並保存在此。
                </p>
              ) : (
                <div className="divide-y divide-[#E2E5EB]">
                  {clips.slice(0, 4).map((item) => {
                    const isSelected = activeClip?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveClipId(item.id);
                          setAutoPlaySignal((s) => s + 1);
                        }}
                        className={`w-full py-2.5 px-2 -mx-2 rounded-lg text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-blue-50/70"
                            : "hover:bg-[#F6F7F9]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#111318] truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-[#555B6E] truncate mt-0.5">
                            {item.voiceSummary} · {item.styleSummary}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs text-[#555B6E] whitespace-nowrap shrink-0">
                          {formatTimecode(item.durationSeconds)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Expressive Cue Guide */}
            <div className="bg-white border border-[#E2E5EB] rounded-xl p-5 flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-[#111318]">
                發聲表情與對話標記指南
              </h3>
              <div className="divide-y divide-[#E2E5EB] text-xs">
                <div className="py-2 flex items-center justify-between gap-4">
                  <code className="font-mono-tabular text-[#111318] font-medium">
                    &lt;breath&gt;
                  </code>
                  <span className="text-[#555B6E]">加入自然換氣停頓，適合長句轉折</span>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <code className="font-mono-tabular text-[#111318] font-medium">
                    &lt;laugh&gt;
                  </code>
                  <span className="text-[#555B6E]">融入自然輕笑聲，提升對話親和力</span>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <code className="font-mono-tabular text-[#111318] font-medium">
                    &lt;gasp&gt;
                  </code>
                  <span className="text-[#555B6E]">戲劇化的吸氣驚嘆，適合懸疑旁白</span>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <code className="font-mono-tabular text-[#111318] font-medium">
                    |yeah| / |mhm|
                  </code>
                  <span className="text-[#555B6E]">雙人對談中的即時點頭應聲與附和</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
