export type VoiceId = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

export type StudioMode = "single" | "dialogue" | "batch" | "design" | "library";

export type SynthesisMethod = "standard" | "stream";

export interface VoiceOption {
  id: VoiceId;
  displayName: string;
  genderLabel: string;
  timbre: string;
  bestFor: string;
  previewText: string;
}

export interface StylePreset {
  id: string;
  label: string;
  stylePrompt: string;
  sampleText: string;
  recommendedVoice?: VoiceId;
  useExpressiveModel?: boolean;
}

export interface DialogueSpeaker {
  name: string;
  voiceName: VoiceId;
  style: string;
}

export interface DialogueTurn {
  id: string;
  speaker: string;
  text: string;
}

export interface DialogueTemplate {
  id: string;
  title: string;
  description: string;
  speakers: [DialogueSpeaker, DialogueSpeaker];
  turns: Array<{ speaker: string; text: string }>;
}

export interface CastCharacter {
  id: string;
  name: string;
  voiceName: VoiceId;
  style: string;
  useExpressiveModel: boolean;
}

export interface BatchLineItem {
  id: string;
  characterId: string;
  text: string;
  status?: "idle" | "generating" | "done" | "error";
  error?: string;
  blob?: Blob;
  durationSeconds?: number;
}

export interface GeneratedAudioItem {
  id: string;
  title: string;
  mode: Exclude<StudioMode, "library">;
  voiceSummary: string;
  styleSummary: string;
  scriptPreview: string;
  modelUsed: string;
  durationSeconds: number;
  byteSize: number;
  createdAt: number;
  peaks: number[];
  blob: Blob;
}
