import type { GeneratedAudioItem } from "../types/voice";

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function base64AudioToBlob(
  base64: string,
  mimeType = "audio/wav"
): Blob {
  const bytes = base64ToUint8Array(base64);
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: mimeType });
}

export function pcm16ToWavBlob(
  pcmChunks: Uint8Array[],
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Blob {
  const totalDataLength = pcmChunks.reduce((acc, c) => acc + c.byteLength, 0);
  const headerLength = 44;
  const buffer = new ArrayBuffer(headerLength + totalDataLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  writeString(0, "RIFF");
  view.setUint32(4, 36 + totalDataLength, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, totalDataLength, true);

  const out = new Uint8Array(buffer);
  let offset = headerLength;
  for (const chunk of pcmChunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export async function extractWavPcmData(blob: Blob): Promise<{
  pcm: Uint8Array;
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
}> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;

  // Walk RIFF subchunks starting after 12-byte RIFF/WAVE header
  if (bytes.byteLength >= 44) {
    let offset = 12;
    while (offset + 8 <= bytes.byteLength) {
      const chunkId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
      const chunkSize = view.getUint32(offset + 4, true);

      if (chunkId === "fmt " && offset + 24 <= bytes.byteLength) {
        numChannels = view.getUint16(offset + 10, true) || 1;
        sampleRate = view.getUint32(offset + 12, true) || 24000;
        bitsPerSample = view.getUint16(offset + 22, true) || 16;
      } else if (chunkId === "data") {
        const dataStart = offset + 8;
        const dataEnd = Math.min(bytes.byteLength, dataStart + chunkSize);
        return {
          pcm: bytes.slice(dataStart, dataEnd),
          sampleRate,
          numChannels,
          bitsPerSample,
        };
      }

      offset += 8 + chunkSize + (chunkSize % 2);
    }
  }

  return {
    pcm: bytes.slice(Math.min(44, bytes.byteLength)),
    sampleRate,
    numChannels,
    bitsPerSample,
  };
}

export async function concatenateWavBlobs(
  blobs: Blob[],
  pauseSeconds = 0.6
): Promise<Blob> {
  if (blobs.length === 0) {
    throw new Error("沒有可合併的音訊片段");
  }

  const parsed = await Promise.all(blobs.map((b) => extractWavPcmData(b)));
  const { sampleRate, numChannels, bitsPerSample } = parsed[0];
  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const silenceByteCount =
    Math.max(0, Math.round(sampleRate * pauseSeconds)) *
    numChannels *
    bytesPerSample;
  const silenceBuffer =
    silenceByteCount > 0 ? new Uint8Array(silenceByteCount) : null;

  const chunks: Uint8Array[] = [];
  parsed.forEach((item, index) => {
    chunks.push(item.pcm);
    if (silenceBuffer && index < parsed.length - 1) {
      chunks.push(silenceBuffer);
    }
  });

  return pcm16ToWavBlob(chunks, sampleRate, numChannels, bitsPerSample);
}

export async function analyzeAudioWaveform(
  blob: Blob,
  barCount = 72
): Promise<{ peaks: number[]; duration: number }> {
  const fallbackPeaks = Array.from({ length: barCount }, () => 0.15);
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const duration = audioBuffer.duration;
    const blockSize = Math.max(1, Math.floor(channelData.length / barCount));

    const peaks: number[] = [];
    let maxPeak = 0;
    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      const end = Math.min(channelData.length, start + blockSize);
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 64))) {
        const v = Math.abs(channelData[j]);
        if (v > sum) sum = v;
        count++;
      }
      const val = count > 0 ? sum : 0;
      if (val > maxPeak) maxPeak = val;
      peaks.push(val);
    }

    await ctx.close();

    const norm = maxPeak > 0.01 ? maxPeak : 1;
    return {
      peaks: peaks.map((p) => Math.max(0.08, Math.min(1, p / norm))),
      duration,
    };
  } catch {
    return { peaks: fallbackPeaks, duration: 0 };
  }
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(
    2,
    "0"
  )}.${tenths}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// IndexedDB persistence for audio clips
const DB_NAME = "voxstudio_audio_db";
const DB_VERSION = 1;
const STORE_NAME = "clips";

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioClip(item: GeneratedAudioItem): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal if browser storage is restricted
  }
}

export async function loadAudioClips(): Promise<GeneratedAudioItem[]> {
  try {
    const db = await openAudioDb();
    const items = await new Promise<GeneratedAudioItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as GeneratedAudioItem[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function deleteAudioClip(id: string): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function clearAllAudioClips(): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}
