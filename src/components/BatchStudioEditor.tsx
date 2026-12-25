import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileText,
  Layers,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { VOICE_OPTIONS } from "../data/presets";
import type { BatchLineItem, CastCharacter, VoiceId } from "../types/voice";
import { formatTimecode } from "../utils/audio";

interface BatchStudioEditorProps {
  characters: CastCharacter[];
  onUpdateCharacters: (chars: CastCharacter[]) => void;
  lines: BatchLineItem[];
  onUpdateLines: (lines: BatchLineItem[]) => void;
  pauseSeconds: number;
  onChangePauseSeconds: (sec: number) => void;
  mergeOutput: boolean;
  onChangeMergeOutput: (merge: boolean) => void;
  isGenerating: boolean;
  progressText: string | null;
  onGenerateBatch: () => void;
  onCancelBatch: () => void;
  onResetStorySample: (sample?: "stoploss" | "snowman") => void;
}

const PAUSE_OPTIONS = [
  { value: 0.3, label: "0.3 秒" },
  { value: 0.6, label: "0.6 秒" },
  { value: 1.0, label: "1.0 秒" },
  { value: 1.5, label: "1.5 秒" },
];

export const BatchStudioEditor: React.FC<BatchStudioEditorProps> = ({
  characters,
  onUpdateCharacters,
  lines,
  onUpdateLines,
  pauseSeconds,
  onChangePauseSeconds,
  mergeOutput,
  onChangeMergeOutput,
  isGenerating,
  progressText,
  onGenerateBatch,
  onCancelBatch,
  onResetStorySample,
}) => {
  const [showImporter, setShowImporter] = useState(false);
  const [importDraft, setImportDraft] = useState("");
  const [isSplitting, setIsSplitting] = useState(false);
  const [splitError, setSplitError] = useState<string | null>(null);
  const [playingLineId, setPlayingLineId] = useState<string | null>(null);
  const lineAudioRef = useRef<HTMLAudioElement | null>(null);
  const lineUrlRef = useRef<string | null>(null);

  const stopLineAudio = () => {
    if (lineAudioRef.current) {
      lineAudioRef.current.pause();
      lineAudioRef.current = null;
    }
    if (lineUrlRef.current) {
      URL.revokeObjectURL(lineUrlRef.current);
      lineUrlRef.current = null;
    }
    setPlayingLineId(null);
  };

  const handlePlayLineClip = async (line: BatchLineItem) => {
    if (!line.blob) return;
    if (playingLineId === line.id) {
      stopLineAudio();
      return;
    }
    stopLineAudio();
    const url = URL.createObjectURL(line.blob);
    lineUrlRef.current = url;
    const audio = new Audio(url);
    lineAudioRef.current = audio;
    setPlayingLineId(line.id);
    audio.onended = () => stopLineAudio();
    audio.onerror = () => stopLineAudio();
    await audio.play().catch(() => stopLineAudio());
  };

  const handleDownloadLineClip = (line: BatchLineItem, index: number) => {
    if (!line.blob) return;
    const char = characters.find((c) => c.id === line.characterId);
    const url = URL.createObjectURL(line.blob);
    const a = document.createElement("a");
    const safeChar = (char?.name || "voice").replace(/[^\w\u4e00-\u9fff-]+/g, "_");
    a.href = url;
    a.download = `${String(index + 1).padStart(2, "0")}_${safeChar}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleAddCharacter = () => {
    const newId = `char_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    onUpdateCharacters([
      ...characters,
      {
        id: newId,
        name: `新角色 ${characters.length + 1}`,
        voiceName: "Kore",
        style: "Natural, clear conversational voice",
        useExpressiveModel: true,
      },
    ]);
  };

  const handleUpdateCharacter = (id: string, patch: Partial<CastCharacter>) => {
    onUpdateCharacters(
      characters.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const handleDeleteCharacter = (id: string) => {
    if (characters.length <= 1) return;
    const fallbackId = characters.find((c) => c.id !== id)?.id;
    onUpdateCharacters(characters.filter((c) => c.id !== id));
    if (fallbackId) {
      onUpdateLines(
        lines.map((l) =>
          l.characterId === id ? { ...l, characterId: fallbackId } : l
        )
      );
    }
  };

  const handleAddLine = (afterIndex?: number) => {
    const fallbackCharId = characters[0]?.id || "";
    const newLine: BatchLineItem = {
      id: `line_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      characterId: fallbackCharId,
      text: "",
      status: "idle",
    };
    if (afterIndex === undefined) {
      onUpdateLines([...lines, newLine]);
    } else {
      const next = [...lines];
      next.splice(afterIndex + 1, 0, newLine);
      onUpdateLines(next);
    }
  };

  const handleUpdateLine = (id: string, patch: Partial<BatchLineItem>) => {
    onUpdateLines(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleMoveLine = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= lines.length) return;
    const next = [...lines];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    onUpdateLines(next);
  };

  const handleDeleteLine = (id: string) => {
    if (lines.length <= 1) return;
    onUpdateLines(lines.filter((l) => l.id !== id));
  };

  const matchOrCreateCharacter = (
    rawSpeakerName: string,
    updatedChars: CastCharacter[]
  ): CastCharacter => {
    const clean = rawSpeakerName
      .replace(/[（(][^）)]*[）)]/g, "")
      .replace(/(笑著說|接著說|接著問|輕聲說|大聲喊|小聲說|回答說|開心說|急著說|問|說|答|喊|道)$/, "")
      .trim();

    const target = clean || rawSpeakerName.trim();
    const existing = updatedChars.find((c) => {
      const baseName = c.name.replace(/[（(][^）)]*[）)]/g, "").trim();
      return (
        c.name === rawSpeakerName ||
        c.name === target ||
        baseName === target ||
        (baseName.length > 0 && target.includes(baseName)) ||
        (target.length > 0 && baseName.includes(target))
      );
    });
    if (existing) return existing;

    const created: CastCharacter = {
      id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: target || `角色 ${updatedChars.length + 1}`,
      voiceName: target.includes("旁白") ? "Zephyr" : "Kore",
      style: target.includes("旁白")
        ? "Warm, clear Taiwanese storytelling narrator with gentle pauses. 溫暖自然的說故事旁白。"
        : "Natural expressive storytelling voice",
      useExpressiveModel: true,
    };
    updatedChars.push(created);
    return created;
  };

  const handleImportBatchText = () => {
    setSplitError(null);
    const rawLines = importDraft
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length === 0) return;

    const updatedChars = [...characters];
    const narratorChar =
      updatedChars.find((c) => c.name.includes("旁白")) || updatedChars[0];
    const parsedItems: BatchLineItem[] = [];
    let lastSpeakerId = narratorChar?.id || "";

    const NON_SPEAKER_LABEL = /^(第[一二三四五六七八九十\d]+[行點步條項段]|[一二三四五六七八九十\d]+[、.．]|總結|重點|結論|提示|註|備註)/;

    for (const raw of rawLines) {
      const match = raw.match(/^([^:：\n]{1,20})\s*[:：]\s*(.+)$/);
      if (match) {
        const prefix = match[1].trim();
        const dialogueText = match[2].trim();

        // Keep continuation labels like "第一行：..." with the previous speaker
        if (NON_SPEAKER_LABEL.test(prefix)) {
          parsedItems.push({
            id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            characterId: lastSpeakerId,
            text: raw,
            status: "idle",
          });
          continue;
        }

        // Check if prefix is an action clause starting with a known character, e.g. "阿嬤拿出小本子"
        const matchedLeadingChar = updatedChars.find((c) => {
          const baseName = c.name.replace(/[（(][^）)]*[）)]/g, "").trim();
          return (
            baseName.length > 0 &&
            prefix.startsWith(baseName) &&
            prefix.length > baseName.length + 2 &&
            !/(笑著說|接著說|接著問|輕聲說|大聲喊|小聲說|回答說|開心說|急著說|問|說|答|喊|道)$/.test(
              prefix
            )
          );
        });

        if (matchedLeadingChar && narratorChar) {
          parsedItems.push({
            id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            characterId: narratorChar.id,
            text: `${prefix}。`,
            status: "idle",
          });
          lastSpeakerId = matchedLeadingChar.id;
          parsedItems.push({
            id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            characterId: matchedLeadingChar.id,
            text: dialogueText,
            status: "idle",
          });
          continue;
        }

        const char = matchOrCreateCharacter(prefix, updatedChars);
        lastSpeakerId = char.id;
        parsedItems.push({
          id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          characterId: char.id,
          text: dialogueText,
          status: "idle",
        });
      } else {
        // Standalone line without colon defaults to narrator when available
        const isPureNarration =
          /[。！]/.test(raw) &&
          !raw.startsWith("「") &&
          updatedChars.some((c) => {
            const base = c.name.replace(/[（(][^）)]*[）)]/g, "").trim();
            return base.length > 0 && raw.includes(base);
          });
        const targetId = isPureNarration
          ? narratorChar?.id || lastSpeakerId
          : lastSpeakerId || narratorChar?.id || "";
        parsedItems.push({
          id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          characterId: targetId,
          text: raw,
          status: "idle",
        });
      }
    }

    onUpdateCharacters(updatedChars);
    onUpdateLines(parsedItems);
    setImportDraft("");
    setShowImporter(false);
  };

  const handleSmartSplitImport = async () => {
    const draft = importDraft.trim();
    if (!draft || isSplitting) return;
    setSplitError(null);
    setIsSplitting(true);

    try {
      const res = await fetch("/api/tts/split-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: draft,
          characters: characters.map((c) => ({ name: c.name })),
        }),
      });
      const rawText = await res.text();
      let data: {
        lines?: Array<{ characterName: string; text: string }>;
        error?: string;
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error(
            `伺服器暫時無法回應（HTTP ${res.status}），可先改用「快速規則切段」。`
          );
        }
      }
      if (!res.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
        throw new Error(
          data.error || "AI 切段失敗，可先改用「快速規則切段」。"
        );
      }

      const updatedChars = [...characters];
      const parsedItems: BatchLineItem[] = data.lines.map((entry, idx) => {
        const char = matchOrCreateCharacter(
          entry.characterName || "說故事旁白",
          updatedChars
        );
        return {
          id: `ai_imp_${Date.now()}_${idx}`,
          characterId: char.id,
          text: entry.text,
          status: "idle",
        };
      });

      onUpdateCharacters(updatedChars);
      onUpdateLines(parsedItems);
      setImportDraft("");
      setShowImporter(false);
    } catch (err) {
      setSplitError(
        err instanceof Error
          ? err.message
          : "AI 切段發生錯誤，可先改用「快速規則切段」。"
      );
    } finally {
      setIsSplitting(false);
    }
  };

  const validLineCount = lines.filter((l) => l.text.trim().length > 0).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Section 1: Character Cast Roster */}
      <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#111318]">
              1. 角色聲線庫 ({characters.length} 位角色)
            </h2>
            <p className="text-xs text-[#555B6E] mt-0.5">
              為每個登場角色指定基礎聲線與語氣描述，下方台詞可直接指派對應角色
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onResetStorySample("stoploss")}
              disabled={isGenerating}
              className="px-3 py-1.5 text-xs font-medium text-[#555B6E] hover:text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              載入小花・阿福・阿嬤腳本
            </button>
            <button
              type="button"
              onClick={() => onResetStorySample("snowman")}
              disabled={isGenerating}
              className="px-3 py-1.5 text-xs font-medium text-[#555B6E] hover:text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              載入小雪人範例
            </button>
            <button
              type="button"
              onClick={handleAddCharacter}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增角色</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#E2E5EB] border border-[#E2E5EB] rounded-lg overflow-hidden">
          {characters.map((char, idx) => (
            <div
              key={char.id}
              className="p-3.5 bg-white grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <div className="md:col-span-3 flex items-center gap-2">
                <span className="text-xs font-mono-tabular text-[#8C93A4] w-5 shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <input
                  type="text"
                  value={char.name}
                  disabled={isGenerating}
                  onChange={(e) =>
                    handleUpdateCharacter(char.id, { name: e.target.value })
                  }
                  placeholder="角色名稱"
                  className="w-full px-2.5 py-1.5 text-sm font-medium bg-[#F6F7F9]/60 border border-[#E2E5EB] rounded-md focus:outline-none focus:bg-white focus:border-blue-700"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={char.voiceName}
                  disabled={isGenerating}
                  onChange={(e) =>
                    handleUpdateCharacter(char.id, {
                      voiceName: e.target.value as VoiceId,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-[#F6F7F9]/60 border border-[#E2E5EB] rounded-md focus:outline-none focus:bg-white focus:border-blue-700 cursor-pointer"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-5">
                <input
                  type="text"
                  value={char.style}
                  disabled={isGenerating}
                  onChange={(e) =>
                    handleUpdateCharacter(char.id, { style: e.target.value })
                  }
                  placeholder="聲線與語氣描述（例：可愛小男孩童聲、語速慢老爺爺）"
                  className="w-full px-2.5 py-1.5 text-xs bg-[#F6F7F9]/60 border border-[#E2E5EB] rounded-md focus:outline-none focus:bg-white focus:border-blue-700"
                />
              </div>

              <div className="md:col-span-1 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => handleDeleteCharacter(char.id)}
                  disabled={characters.length <= 1 || isGenerating}
                  aria-label="刪除角色"
                  className="p-1.5 text-[#555B6E] hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Multi-Character Script Timeline */}
      <div className="bg-white border border-[#E2E5EB] rounded-xl p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#111318]">
              2. 多角色配音時間軸 ({lines.length} 段台詞)
            </h2>
            <p className="text-xs text-[#555B6E] mt-0.5">
              將依序生成各段角色配音，可單段試聽下載，也能自動合併成完整 WAV 故事檔
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImporter((s) => !s)}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] bg-[#F6F7F9] hover:bg-[#EAECEF] border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>貼上整段自動切軌</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddLine()}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增台詞段落</span>
            </button>
          </div>
        </div>

        {/* Optional Smart Multi-line Importer */}
        {showImporter && (
          <div className="p-4 rounded-lg border border-blue-200 bg-blue-50/40 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#111318]">
                  直接貼上整段故事口白，自動分角色與旁白
                </div>
                <p className="text-[11px] text-[#555B6E] mt-0.5 leading-relaxed">
                  支援「小花問：…」「阿福說：…」「阿嬤拿出小本子：…」與「第一行：…」等自然寫法，系統會保留原有角色聲線並自動拆成多段時間軸。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowImporter(false);
                  setSplitError(null);
                }}
                className="text-xs text-[#555B6E] hover:text-[#111318] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={6}
              value={importDraft}
              onChange={(e) => setImportDraft(e.target.value)}
              placeholder={`直接整段貼上即可，例如：\n小花問：阿福的股票跌了一成，要賣嗎？\n阿福說：再等等，會漲回來的！\n第二天又跌，第三天又跌。阿福每天看盤，越看越慌。\n阿嬤拿出小本子：買之前，先寫三行。`}
              className="w-full p-3 text-xs leading-relaxed bg-white border border-[#E2E5EB] rounded-lg focus:outline-none focus:border-blue-700"
            />
            {splitError && (
              <p className="text-xs text-red-700">{splitError}</p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleImportBatchText}
                disabled={!importDraft.trim() || isSplitting}
                className="px-3.5 py-1.5 text-xs font-medium text-[#111318] bg-white hover:bg-[#EAECEF] border border-[#E2E5EB] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                快速規則切段
              </button>
              <button
                type="button"
                onClick={handleSmartSplitImport}
                disabled={!importDraft.trim() || isSplitting}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSplitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isSplitting ? "智慧切段中..." : "AI 智慧切段並分角色"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Timeline Rows */}
        <div className="flex flex-col divide-y divide-[#E2E5EB] border border-[#E2E5EB] rounded-lg overflow-hidden">
          {lines.map((line, idx) => {
            const isLinePlaying = playingLineId === line.id;
            return (
              <div key={line.id} className="p-4 bg-white flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono-tabular text-[#8C93A4]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <select
                      value={line.characterId}
                      disabled={isGenerating}
                      onChange={(e) =>
                        handleUpdateLine(line.id, {
                          characterId: e.target.value,
                          status: "idle",
                        })
                      }
                      className="px-2.5 py-1 text-xs font-semibold text-[#111318] bg-[#F6F7F9] border border-[#E2E5EB] rounded-md focus:outline-none focus:border-blue-700 cursor-pointer"
                    >
                      {characters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.voiceName})
                        </option>
                      ))}
                    </select>

                    {line.status === "generating" && (
                      <span className="inline-flex items-center gap-1 text-xs text-blue-700">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>合成中</span>
                      </span>
                    )}
                    {line.status === "done" && line.durationSeconds !== undefined && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-mono-tabular">
                        <Check className="w-3.5 h-3.5" />
                        <span>{formatTimecode(line.durationSeconds)}</span>
                      </span>
                    )}
                    {line.status === "error" && (
                      <span className="text-xs text-red-700">
                        {line.error || "生成失敗"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {line.blob && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePlayLineClip(line)}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                            isLinePlaying
                              ? "bg-blue-700 text-white border-blue-700"
                              : "bg-[#F6F7F9] hover:bg-[#EAECEF] text-[#111318] border-[#E2E5EB]"
                          }`}
                        >
                          {isLinePlaying ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                          <span>{isLinePlaying ? "停止" : "試聽"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadLineClip(line, idx)}
                          aria-label="下載此段音檔"
                          className="p-1.5 text-[#555B6E] hover:text-[#111318] rounded-md hover:bg-[#F6F7F9] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <span
                          className="mx-1 h-3.5 w-px bg-[#E2E5EB]"
                          aria-hidden="true"
                        />
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleMoveLine(idx, -1)}
                      disabled={idx === 0 || isGenerating}
                      aria-label="上移"
                      className="p-1.5 text-[#555B6E] hover:text-[#111318] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveLine(idx, 1)}
                      disabled={idx === lines.length - 1 || isGenerating}
                      aria-label="下移"
                      className="p-1.5 text-[#555B6E] hover:text-[#111318] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteLine(line.id)}
                      disabled={lines.length <= 1 || isGenerating}
                      aria-label="刪除"
                      className="p-1.5 text-[#555B6E] hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={line.text}
                  disabled={isGenerating}
                  onChange={(e) =>
                    handleUpdateLine(line.id, {
                      text: e.target.value,
                      status: "idle",
                    })
                  }
                  placeholder="輸入此角色要唸的台詞內容..."
                  className="w-full px-3 py-2 text-sm text-[#111318] bg-[#F6F7F9]/50 border border-[#E2E5EB] rounded-lg focus:outline-none focus:bg-white focus:border-blue-700 resize-y"
                />
              </div>
            );
          })}
        </div>

        {/* Footer Controls: Pause Gap, Merge Option, Generate All */}
        <div className="pt-4 border-t border-[#E2E5EB] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#555B6E]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={mergeOutput}
                disabled={isGenerating}
                onChange={(e) => onChangeMergeOutput(e.target.checked)}
                className="accent-blue-700 w-4 h-4 rounded cursor-pointer"
              />
              <span className="text-[#111318] font-medium">
                自動合併為單一完整 WAV 音檔
              </span>
            </label>

            {mergeOutput && (
              <div className="flex items-center gap-1.5">
                <span>段間停頓：</span>
                <select
                  value={pauseSeconds}
                  disabled={isGenerating}
                  onChange={(e) =>
                    onChangePauseSeconds(Number(e.target.value))
                  }
                  className="px-2 py-1 text-xs font-mono-tabular text-[#111318] bg-[#F6F7F9] border border-[#E2E5EB] rounded-md cursor-pointer"
                >
                  {PAUSE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isGenerating && (
              <button
                type="button"
                onClick={onCancelBatch}
                className="px-4 py-2.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                停止生成
              </button>
            )}
            <button
              type="button"
              onClick={onGenerateBatch}
              disabled={isGenerating || validLineCount === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-[#8C93A4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
              <span>
                {isGenerating
                  ? progressText || "批次合成中..."
                  : `一次生成全部 (${validLineCount} 段)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
