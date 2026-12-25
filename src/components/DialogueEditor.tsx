import React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { DIALOGUE_TEMPLATES, VOICE_OPTIONS } from "../data/presets";
import type { DialogueSpeaker, DialogueTurn, VoiceId } from "../types/voice";

interface DialogueEditorProps {
  speakers: [DialogueSpeaker, DialogueSpeaker];
  onUpdateSpeakers: (speakers: [DialogueSpeaker, DialogueSpeaker]) => void;
  turns: DialogueTurn[];
  onUpdateTurns: (turns: DialogueTurn[]) => void;
  onApplyTemplate: (templateId: string) => void;
}

const CUE_TOKENS = [
  { token: "<breath>", label: "換氣" },
  { token: "<laugh>", label: "輕笑" },
  { token: "<gasp>", label: "驚嘆" },
  { token: "|yeah|", label: "附和 (yeah)" },
  { token: "|mhm|", label: "應聲 (mhm)" },
];

export const DialogueEditor: React.FC<DialogueEditorProps> = ({
  speakers,
  onUpdateSpeakers,
  turns,
  onUpdateTurns,
  onApplyTemplate,
}) => {
  const handleSpeakerChange = (
    idx: 0 | 1,
    patch: Partial<DialogueSpeaker>
  ) => {
    const oldName = speakers[idx].name;
    const updated: [DialogueSpeaker, DialogueSpeaker] = [
      idx === 0 ? { ...speakers[0], ...patch } : speakers[0],
      idx === 1 ? { ...speakers[1], ...patch } : speakers[1],
    ];
    onUpdateSpeakers(updated);

    if (patch.name !== undefined && patch.name !== oldName) {
      onUpdateTurns(
        turns.map((t) =>
          t.speaker === oldName ? { ...t, speaker: patch.name as string } : t
        )
      );
    }
  };

  const handleTurnTextChange = (id: string, text: string) => {
    onUpdateTurns(turns.map((t) => (t.id === id ? { ...t, text } : t)));
  };

  const handleTurnSpeakerToggle = (id: string) => {
    onUpdateTurns(
      turns.map((t) => {
        if (t.id !== id) return t;
        const nextSpeaker =
          t.speaker === speakers[0].name ? speakers[1].name : speakers[0].name;
        return { ...t, speaker: nextSpeaker };
      })
    );
  };

  const handleInsertCue = (id: string, cue: string) => {
    onUpdateTurns(
      turns.map((t) => {
        if (t.id !== id) return t;
        const suffix = t.text.endsWith(" ") || t.text.length === 0 ? "" : " ";
        return { ...t, text: `${t.text}${suffix}${cue} ` };
      })
    );
  };

  const handleMoveTurn = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= turns.length) return;
    const next = [...turns];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    onUpdateTurns(next);
  };

  const handleDeleteTurn = (id: string) => {
    if (turns.length <= 1) return;
    onUpdateTurns(turns.filter((t) => t.id !== id));
  };

  const handleAddTurn = () => {
    const lastTurn = turns[turns.length - 1];
    const nextSpeaker =
      lastTurn?.speaker === speakers[0].name
        ? speakers[1].name
        : speakers[0].name;
    onUpdateTurns([
      ...turns,
      {
        id: `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        speaker: nextSpeaker,
        text: "",
      },
    ]);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Templates */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#111318]">
            快速載入對話範本
          </span>
          <span className="text-xs text-[#555B6E]">
            自動設定雙講者角色與自然語氣標記
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DIALOGUE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onApplyTemplate(tpl.id)}
              className="text-left p-3.5 rounded-lg border border-[#E2E5EB] bg-[#F6F7F9]/60 hover:bg-white hover:border-blue-700 transition-colors cursor-pointer"
            >
              <p className="text-sm font-semibold text-[#111318]">{tpl.title}</p>
              <p className="text-xs text-[#555B6E] mt-1 line-clamp-2">
                {tpl.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Dual Speaker Configuration */}
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-semibold text-[#111318]">
          雙講者聲線設定
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {([0, 1] as const).map((idx) => {
            const speaker = speakers[idx];
            return (
              <div
                key={idx}
                className="p-4 rounded-lg border border-[#E2E5EB] bg-[#F6F7F9]/50 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#555B6E]">
                    講者 {idx === 0 ? "A" : "B"}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#555B6E]">
                    {speaker.voiceName}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-[#555B6E] mb-1">
                      角色名稱
                    </label>
                    <input
                      type="text"
                      value={speaker.name}
                      onChange={(e) =>
                        handleSpeakerChange(idx, { name: e.target.value })
                      }
                      placeholder={idx === 0 ? "晨曦" : "柏宇"}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E2E5EB] rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#555B6E] mb-1">
                      聲線選擇
                    </label>
                    <select
                      value={speaker.voiceName}
                      onChange={(e) =>
                        handleSpeakerChange(idx, {
                          voiceName: e.target.value as VoiceId,
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E2E5EB] rounded-lg focus:outline-none focus:border-blue-700 cursor-pointer"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#555B6E] mb-1">
                    聲線風格指示 (英文描述效果最佳，亦支援中文)
                  </label>
                  <input
                    type="text"
                    value={speaker.style}
                    onChange={(e) =>
                      handleSpeakerChange(idx, { style: e.target.value })
                    }
                    placeholder="例如：Enthusiastic podcast host, warm conversational pace"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E5EB] rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Turn-by-Turn Screenplay Editor */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#111318]">
            對話分軌腳本 ({turns.length} 段)
          </span>
          <button
            type="button"
            onClick={handleAddTurn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增對話段落</span>
          </button>
        </div>

        <div className="flex flex-col divide-y divide-[#E2E5EB] border border-[#E2E5EB] rounded-lg bg-white overflow-hidden">
          {turns.map((turn, index) => {
            const isSpeakerA = turn.speaker === speakers[0].name;
            return (
              <div key={turn.id} className="p-4 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono-tabular text-[#8C93A4]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTurnSpeakerToggle(turn.id)}
                      title="點擊切換講者"
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSpeakerA
                          ? "bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100"
                          : "bg-[#F6F7F9] text-[#111318] border-[#E2E5EB] hover:bg-[#EAECEF]"
                      }`}
                    >
                      {turn.speaker || (isSpeakerA ? "講者 A" : "講者 B")} (切換)
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {CUE_TOKENS.map((cue) => (
                      <button
                        key={cue.token}
                        type="button"
                        onClick={() => handleInsertCue(turn.id, cue.token)}
                        className="px-2 py-1 text-[11px] text-[#555B6E] hover:text-[#111318] hover:bg-[#F6F7F9] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        +{cue.label}
                      </button>
                    ))}
                    <span className="mx-1 h-3.5 w-px bg-[#E2E5EB]" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => handleMoveTurn(index, -1)}
                      disabled={index === 0}
                      aria-label="上移段落"
                      className="p-1.5 text-[#555B6E] hover:text-[#111318] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveTurn(index, 1)}
                      disabled={index === turns.length - 1}
                      aria-label="下移段落"
                      className="p-1.5 text-[#555B6E] hover:text-[#111318] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTurn(turn.id)}
                      disabled={turns.length <= 1}
                      aria-label="刪除段落"
                      className="p-1.5 text-[#555B6E] hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={turn.text}
                  onChange={(e) => handleTurnTextChange(turn.id, e.target.value)}
                  placeholder="輸入此講者的台詞內容，可穿插 <breath> 或 |yeah| 等自然發聲標記..."
                  className="w-full px-3 py-2 text-sm text-[#111318] bg-[#F6F7F9]/60 border border-[#E2E5EB] rounded-lg focus:outline-none focus:bg-white focus:border-blue-700 resize-y"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
