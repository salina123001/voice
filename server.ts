import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const PORT = 3000;
const VALID_VOICES = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);

interface SingleGenerateBody {
  mode: "single" | "design";
  text: string;
  voiceName?: string | null;
  style?: string;
  useExpressiveModel?: boolean;
}

interface DialogueSpeakerConfig {
  name: string;
  voiceName: string;
  style?: string;
}

interface DialogueTurn {
  speaker: string;
  text: string;
}

interface DialogueGenerateBody {
  mode: "dialogue";
  speakers: [DialogueSpeakerConfig, DialogueSpeakerConfig];
  turns: DialogueTurn[];
}

type GenerateRequestBody = SingleGenerateBody | DialogueGenerateBody;

interface PolishRequestBody {
  text: string;
  tone?: string;
  mode?: "single" | "dialogue";
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("伺服器尚未設定 GEMINI_API_KEY，請確認環境變數設定。");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function hasExpressiveMarkers(text: string): boolean {
  return /<(breath|laugh|gasp)>|\|[^|]+\|/i.test(text);
}

function extractInlineAudio(response: {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: { data?: string; mimeType?: string };
      }>;
    };
  }>;
}): { data: string; mimeType: string } | null {
  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) return null;
  for (const part of parts) {
    if (part.inlineData?.data) {
      return {
        data: part.inlineData.data,
        mimeType: part.inlineData.mimeType || "audio/wav",
      };
    }
  }
  return null;
}

function formatApiError(err: unknown): { status: number; message: string } {
  let message =
    err instanceof Error ? err.message : "語音生成過程中發生未知錯誤。";

  // Unwrap JSON-formatted SDK error strings for cleaner UI display
  try {
    const parsed = JSON.parse(message) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error?.message) {
      message = parsed.error.message;
    }
  } catch {
    // Keep original message if not JSON
  }

  const lower = message.toLowerCase();
  if (lower.includes("api_key_invalid") || lower.includes("api key not valid")) {
    return { status: 400, message: "GEMINI_API_KEY 無效，請於 Settings > Secrets 檢查金鑰。" };
  }
  if (lower.includes("permission_denied") || lower.includes("403")) {
    return { status: 403, message: "API 權限不足，請於 Settings > Secrets 確認您的金鑰設定。" };
  }
  if (
    lower.includes("resource_exhausted") ||
    lower.includes("429") ||
    lower.includes("quota")
  ) {
    return {
      status: 429,
      message:
        "目前已達 Gemini API 免費配額上限，請稍後再試，或前往 Settings > Secrets 切換啟用計費的 API 金鑰以提升額度。",
    };
  }
  if (
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("503")
  ) {
    return { status: 503, message: "目前模型連線流量較高，請稍候幾秒後再試一次。" };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return { status: 404, message: `找不到指定的語音模型：${message}` };
  }
  return { status: 500, message };
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("deadline_exceeded") ||
    msg.includes("504")
  );
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isTransientError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/tts/generate", async (req: Request, res: Response) => {
    try {
      const body = req.body as GenerateRequestBody;
      const ai = getGenAIClient();

      if (body.mode === "dialogue") {
        if (!Array.isArray(body.speakers) || body.speakers.length !== 2) {
          res.status(400).json({ error: "雙人對話模式必須設定剛好 2 位講者。" });
          return;
        }
        if (!Array.isArray(body.turns) || body.turns.length === 0) {
          res.status(400).json({ error: "請至少輸入一段對話台詞。" });
          return;
        }

        const speakerMap = new Map<string, DialogueSpeakerConfig>();
        for (const s of body.speakers) {
          const cleanName = s.name.trim();
          if (!cleanName) {
            res.status(400).json({ error: "講者名稱不可為空。" });
            return;
          }
          if (!VALID_VOICES.has(s.voiceName)) {
            res.status(400).json({ error: `不支援的聲線：${s.voiceName}` });
            return;
          }
          speakerMap.set(cleanName, {
            name: cleanName,
            voiceName: s.voiceName,
            style: s.style?.trim() || "",
          });
        }

        if (speakerMap.size !== 2) {
          res.status(400).json({ error: "兩位講者的名稱不可重複。" });
          return;
        }

        const parts = body.turns
          .filter((t) => t.text.trim().length > 0)
          .map((t) => {
            const speakerName = t.speaker.trim();
            const speakerCfg = speakerMap.get(speakerName);
            if (!speakerCfg) {
              throw new Error(`台詞中的講者「${speakerName}」未在講者設定中找到。`);
            }
            const cleanText = t.text.trim();
            const prefixedText = cleanText.startsWith(`${speakerName}:`)
              ? cleanText
              : `${speakerName}: ${cleanText}`;

            return {
              text: prefixedText,
              speechMetadata: {
                speaker: speakerName,
                ...(speakerCfg.style ? { style: speakerCfg.style } : {}),
              },
            };
          });

        if (parts.length === 0) {
          res.status(400).json({ error: "對話內容不可全為空白。" });
          return;
        }

        const modelUsed = "gemini-3.8-flash-tts";
        const response = await withTransientRetry(() =>
          ai.models.generateContent({
            model: modelUsed,
            contents: [{ role: "user", parts }],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                multiSpeakerVoiceConfig: {
                  speakerVoiceConfigs: Array.from(speakerMap.values()).map((s) => ({
                    speaker: s.name,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: s.voiceName },
                    },
                  })),
                },
              },
            },
          })
        );

        const audio = extractInlineAudio(response);
        if (!audio) {
          res.status(502).json({ error: "模型未回傳音訊資料，請調整台詞後重試。" });
          return;
        }

        res.json({
          audioBase64: audio.data,
          mimeType: audio.mimeType,
          modelUsed,
        });
        return;
      }

      // Single or Voice Design mode
      const cleanText = (body.text || "").trim();
      if (!cleanText) {
        res.status(400).json({ error: "請輸入要轉換成語音的文字內容。" });
        return;
      }
      if (cleanText.length > 5000) {
        res.status(400).json({ error: "單次輸入文字請勿超過 5,000 字元。" });
        return;
      }

      const hasValidVoice =
        typeof body.voiceName === "string" && VALID_VOICES.has(body.voiceName);
      const voiceName = hasValidVoice ? (body.voiceName as string) : null;
      const cleanStyle = (body.style || "").trim();

      if (!voiceName && !cleanStyle) {
        res.status(400).json({
          error: "請至少選擇一個基礎聲線，或輸入自訂聲線與角色口吻描述。",
        });
        return;
      }

      const effectiveVoice = voiceName || "Kore";
      const needsFlashTts =
        body.mode === "design" ||
        !voiceName ||
        Boolean(body.useExpressiveModel) ||
        hasExpressiveMarkers(cleanText);

      const modelUsed = needsFlashTts
        ? "gemini-3.8-flash-tts"
        : "gemini-3.8-flash-lite-tts";

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: modelUsed,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: cleanText,
                  ...(cleanStyle ? { speechMetadata: { style: cleanStyle } } : {}),
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: effectiveVoice },
              },
            },
          },
        })
      );

      const audio = extractInlineAudio(response);
      if (!audio) {
        res.status(502).json({ error: "模型未回傳音訊資料，請調整文字內容後重試。" });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mimeType,
        modelUsed,
      });
    } catch (err) {
      console.error("[/api/tts/generate]", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts/stream", async (req: Request, res: Response) => {
    try {
      const body = req.body as SingleGenerateBody;
      const cleanText = (body.text || "").trim();
      if (!cleanText) {
        res.status(400).json({ error: "請輸入要轉換成語音的文字內容。" });
        return;
      }

      const ai = getGenAIClient();
      const hasValidVoice =
        typeof body.voiceName === "string" && VALID_VOICES.has(body.voiceName);
      const voiceName = hasValidVoice ? (body.voiceName as string) : null;
      const cleanStyle = (body.style || "").trim();

      if (!voiceName && !cleanStyle) {
        res.status(400).json({
          error: "請至少選擇一個基礎聲線，或輸入自訂聲線與角色口吻描述。",
        });
        return;
      }

      const effectiveVoice = voiceName || "Kore";
      const needsFlashTts =
        body.mode === "design" ||
        !voiceName ||
        Boolean(body.useExpressiveModel) ||
        hasExpressiveMarkers(cleanText);

      const modelUsed = needsFlashTts
        ? "gemini-3.8-flash-tts"
        : "gemini-3.8-flash-lite-tts";

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");

      const responseStream = await ai.models.generateContentStream({
        model: modelUsed,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleanText,
                ...(cleanStyle ? { speechMetadata: { style: cleanStyle } } : {}),
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: effectiveVoice },
            },
          },
        },
      });

      for await (const chunk of responseStream) {
        const audio = extractInlineAudio(chunk);
        if (audio?.data) {
          res.write(`data: ${JSON.stringify({ chunk: audio.data })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true, modelUsed })}\n\n`);
      res.end();
    } catch (err) {
      console.error("[/api/tts/stream]", err);
      const formatted = formatApiError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  app.post("/api/tts/polish", async (req: Request, res: Response) => {
    try {
      const { text, tone } = req.body as PolishRequestBody;
      const cleanText = (text || "").trim();
      if (!cleanText) {
        res.status(400).json({ error: "請先輸入草稿文字。" });
        return;
      }

      const ai = getGenAIClient();
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: "gemini-helium",
          contents: `請將以下文字潤飾為更適合「口語朗讀與語音合成」的版本。保留原意與語言（繁體中文），優化斷句與節奏，必要時可適度加入最多 1–2 個自然的發聲標記（僅限 <breath> 或 <laugh>）。風格要求：${tone || "自然流暢、口語親切"}。\n\n原文：\n${cleanText}\n\n請直接輸出潤飾後的朗讀稿，不要加任何前言、引號或解釋。`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const polished = (response.text || "").trim();
      if (!polished) {
        res.status(502).json({ error: "未能產生潤飾結果，請稍後再試。" });
        return;
      }

      res.json({ text: polished });
    } catch (err) {
      console.error("[/api/tts/polish]", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts/analyze-voice", async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== "string") {
        res.status(400).json({ error: "請先上傳或載入要分析的音檔。" });
        return;
      }

      const rawMime = (mimeType || "audio/mp4").toLowerCase().split(";")[0].trim();
      const normalizedMime =
        rawMime === "audio/x-m4a" || rawMime === "audio/m4a"
          ? "audio/mp4"
          : rawMime === "audio/mp3"
          ? "audio/mpeg"
          : rawMime;

      const ai = getGenAIClient();
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: "gemini-helium",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: normalizedMime,
                  data: audioBase64,
                },
              },
              {
                text: `請仔細聆聽這段人聲參考音檔的聲學特質，並完成語音風格分析，以便使用 Gemini TTS Voice Design 模擬接近的說話風格：
1. recommendedVoice：從這 5 個基底聲線中選出音域、性別與音色最接近的一個："Kore"（沉穩知性女聲）、"Zephyr"（明朗清亮自然女聲）、"Puck"（活力親切青年男聲）、"Charon"（低沉磁性男聲）、"Fenrir"（剛毅厚實男聲）。
2. suggestedTitle：給這個聲線風格取一個簡短的繁體中文名稱（例如「隱真・自然親切女聲」）。
3. voiceSummaryZh：用繁體中文簡潔描述這位講者的音色、音高、語速變化、停頓習慣與情緒氛圍（2 句內）。
4. stylePrompt：產出一段精準的英文 + 繁體中文雙語 Voice Design 風格指示（直接用於 TTS 的 speechMetadata.style），細緻描述其音域、溫暖度、語速節奏、自然停頓與語氣。
5. sampleTranscript：將音檔中前 1–2 句話（或一段符合該語氣的簡短問候）轉寫成繁體中文，方便使用者立即試聽對比。`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendedVoice: { type: Type.STRING },
                suggestedTitle: { type: Type.STRING },
                voiceSummaryZh: { type: Type.STRING },
                stylePrompt: { type: Type.STRING },
                sampleTranscript: { type: Type.STRING },
              },
            },
          },
        })
      );

      const rawJson = (response.text || "{}").trim();
      const parsed = JSON.parse(rawJson) as {
        recommendedVoice?: string;
        suggestedTitle?: string;
        voiceSummaryZh?: string;
        stylePrompt?: string;
        sampleTranscript?: string;
      };

      const safeVoice = VALID_VOICES.has(parsed.recommendedVoice || "")
        ? (parsed.recommendedVoice as string)
        : "Zephyr";

      res.json({
        recommendedVoice: safeVoice,
        suggestedTitle: parsed.suggestedTitle || "參考音檔模擬聲線",
        voiceSummaryZh:
          parsed.voiceSummaryZh || "已分析參考音檔的語速、停頓與音色特質。",
        stylePrompt:
          parsed.stylePrompt ||
          "Natural, warm conversational voice with balanced pacing and gentle pauses.",
        sampleTranscript: parsed.sampleTranscript || "",
      });
    } catch (err) {
      console.error("[/api/tts/analyze-voice]", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts/split-script", async (req: Request, res: Response) => {
    try {
      const { text, characters } = req.body as {
        text?: string;
        characters?: Array<{ name?: string }>;
      };

      const cleanText = (text || "").trim();
      if (!cleanText) {
        res.status(400).json({ error: "請先貼上要切分的整段腳本內容。" });
        return;
      }

      const castNames = Array.isArray(characters)
        ? characters
            .map((c) => (c?.name || "").trim())
            .filter(Boolean)
        : [];

      const ai = getGenAIClient();
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: `請將以下故事／口白腳本智慧切分為「多角色配音時間軸」的段落陣列。
現有角色清單：${castNames.length > 0 ? castNames.join("、") : "說故事旁白"}

切分規則（請嚴格遵守）：
1. 忠實保留原本繁體中文台詞文字，不可刪改語意或自行編造內容。
2. 遇到「小花問：」「阿福說：」「阿嬤笑著說：」等對話引導詞時，直接移除引導詞（不要把「小花問：」變成旁白！），並把 characterName 對應到現有角色（例如「小花（小女孩）」或「小花」）。
3. 遇到「阿嬤拿出小本子：買之前，先寫三行。」這種「具體動作描寫＋冒號＋台詞」的句子，請拆成兩段：先一段給「說故事旁白」（文字：「阿嬤拿出小本子。」），再一段給「阿嬤」（文字：「買之前，先寫三行。」）。
4. 遇到連續講述（如「第一行：…」「第二行：…」「第三行：…」「為什麼難？…」），請維持指派給同一位正在說話的角色，千萬不要把「第一行」「第二行」當成新角色名稱。
5. 純敘述句（如「第二天又跌，第三天又跌。」）請指派給「說故事旁白」。
6. 若腳本中出現現有清單裡沒有的新角色，再使用簡短角色名。

腳本原文：
${cleanText}`,
          config: {
            systemInstruction:
              "你是專業的廣播劇與多角色配音腳本整理師，只負責忠實切分角色台詞與旁白。",
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                lines: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      characterName: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                    required: ["characterName", "text"],
                  },
                },
              },
              required: ["lines"],
            },
          },
        })
      );

      const rawJson = (response.text || "{}").trim();
      const parsed = JSON.parse(rawJson) as {
        lines?: Array<{ characterName?: string; text?: string }>;
      };
      const lines = Array.isArray(parsed.lines)
        ? parsed.lines
            .map((l) => ({
              characterName: (l.characterName || "").trim(),
              text: (l.text || "").trim(),
            }))
            .filter((l) => l.text.length > 0)
        : [];

      if (lines.length === 0) {
        res.status(502).json({ error: "未能切分出有效台詞段落，請改用快速規則切段或檢查內容。" });
        return;
      }

      res.json({ lines });
    } catch (err) {
      console.error("[/api/tts/split-script]", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
