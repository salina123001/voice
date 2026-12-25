import React, { useMemo, useState } from "react";
import { Download, Play, Search, Trash2, Volume2 } from "lucide-react";
import type { GeneratedAudioItem, StudioMode } from "../types/voice";
import { formatBytes, formatTimecode } from "../utils/audio";

interface AudioLibraryProps {
  clips: GeneratedAudioItem[];
  activeClipId: string | null;
  onSelectClip: (clip: GeneratedAudioItem) => void;
  onDeleteClip: (id: string) => void;
  onClearAll: () => void;
  onGoToStudio: (mode: Exclude<StudioMode, "library">) => void;
}

type FilterMode = "all" | "single" | "dialogue" | "batch" | "design";

export const AudioLibrary: React.FC<AudioLibraryProps> = ({
  clips,
  activeClipId,
  onSelectClip,
  onDeleteClip,
  onClearAll,
  onGoToStudio,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");

  const filteredClips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clips.filter((c) => {
      if (filterMode !== "all" && c.mode !== filterMode) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.scriptPreview.toLowerCase().includes(q) ||
        c.voiceSummary.toLowerCase().includes(q)
      );
    });
  }, [clips, filterMode, searchQuery]);

  const handleDownload = (
    e: React.MouseEvent<HTMLButtonElement>,
    clip: GeneratedAudioItem
  ) => {
    e.stopPropagation();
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

  const getModeLabel = (mode: GeneratedAudioItem["mode"]) => {
    if (mode === "dialogue") return "雙人對話";
    if (mode === "batch") return "多角色配音";
    if (mode === "design") return "聲音設計";
    return "單人語音";
  };

  if (clips.length === 0) {
    return (
      <div className="bg-white border border-[#E2E5EB] rounded-xl p-10 text-center flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-[#F6F7F9] border border-[#E2E5EB] flex items-center justify-center text-[#555B6E]">
          <Volume2 className="w-5 h-5" />
        </div>
        <div className="max-w-md">
          <h3 className="text-base font-semibold text-[#111318]">
            音檔庫目前沒有任何錄音作品
          </h3>
          <p className="text-sm text-[#555B6E] mt-1.5 leading-relaxed">
            您在語音合成、雙人對話或聲音設計中生成的每一段音訊，都會自動儲存於瀏覽器本機資料庫中，方便隨時試聽與下載 WAV 檔案。
          </p>
        </div>
        <button
          type="button"
          onClick={() => onGoToStudio("single")}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          前往語音合成工作台
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#E2E5EB] rounded-xl overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="p-5 border-b border-[#E2E5EB] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8C93A4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋腳本或聲線..."
              className="pl-9 pr-3 py-2 text-sm bg-[#F6F7F9] border border-[#E2E5EB] rounded-lg focus:outline-none focus:bg-white focus:border-blue-700 w-56"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F6F7F9] border border-[#E2E5EB] rounded-lg">
            {(
              [
                { id: "all", label: "全部" },
                { id: "single", label: "單人語音" },
                { id: "dialogue", label: "雙人對話" },
                { id: "batch", label: "多角色配音" },
                { id: "design", label: "聲音設計" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterMode === tab.id
                    ? "bg-white text-[#111318] shadow-xs"
                    : "text-[#555B6E] hover:text-[#111318]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-[#E2E5EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          清空全部紀錄
        </button>
      </div>

      {/* Table */}
      {filteredClips.length === 0 ? (
        <div className="p-8 text-center text-sm text-[#555B6E]">
          沒有符合篩選條件的音檔紀錄。
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E5EB] bg-[#F6F7F9]/60 text-xs font-medium text-[#555B6E]">
                <th className="py-3 pl-5 pr-3">作品標題與腳本摘要</th>
                <th className="py-3 px-3 whitespace-nowrap">模式與聲線</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">長度</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">檔案大小</th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E5EB] text-sm">
              {filteredClips.map((clip) => {
                const isActive = clip.id === activeClipId;
                return (
                  <tr
                    key={clip.id}
                    onClick={() => onSelectClip(clip)}
                    className={`transition-colors cursor-pointer ${
                      isActive ? "bg-blue-50/50" : "hover:bg-[#F6F7F9]/70"
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-3 max-w-sm">
                      <div className="font-medium text-[#111318] truncate">
                        {clip.title}
                      </div>
                      <div className="text-xs text-[#555B6E] truncate mt-0.5">
                        {clip.scriptPreview}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="text-xs text-[#111318]">
                        {getModeLabel(clip.mode)}
                      </div>
                      <div className="text-xs text-[#555B6E] mt-0.5">
                        {clip.voiceSummary}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular text-xs text-[#111318] whitespace-nowrap">
                      {formatTimecode(clip.durationSeconds)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular text-xs text-[#555B6E] whitespace-nowrap">
                      {formatBytes(clip.byteSize)}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip);
                          }}
                          aria-label="載入至播放器"
                          className={`p-2 rounded-md transition-colors cursor-pointer ${
                            isActive
                              ? "text-blue-700 bg-blue-100/70"
                              : "text-[#555B6E] hover:text-[#111318] hover:bg-[#EAECEF]"
                          }`}
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDownload(e, clip)}
                          aria-label="下載 WAV 檔"
                          className="p-2 rounded-md text-[#555B6E] hover:text-[#111318] hover:bg-[#EAECEF] transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteClip(clip.id);
                          }}
                          aria-label="刪除音檔"
                          className="p-2 rounded-md text-[#555B6E] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
