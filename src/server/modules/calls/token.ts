import { GoogleGenAI, Modality } from "@google/genai";
import {
  buildCallSystemInstruction,
  GEMINI_LIVE_API_VERSION,
  GEMINI_LIVE_MODEL,
  VOICE_CALL_TOOLS,
} from "./config";

export interface MintTokenResult {
  token: string;
  model: string;
  apiVersion: string;
  expiresAt: string;
  newSessionExpiresAt: string;
}

export interface TokenClientLike {
  authTokens: {
    create(params: {
      config: {
        uses: number;
        expireTime: string;
        newSessionExpireTime: string;
        liveConnectConstraints: {
          model: string;
          config: Record<string, unknown>;
        };
      };
    }): Promise<{ name?: string }>;
  };
}

export async function mintGeminiLiveToken(input: {
  apiKey: string;
  basePrompt?: string;
  accountName: string;
  industry: string;
  contactName: string;
  nowMs?: number;
  client?: TokenClientLike;
}): Promise<MintTokenResult> {
  const nowMs = input.nowMs ?? Date.now();
  const expiresAt = new Date(nowMs + 30 * 60 * 1000).toISOString();
  const newSessionExpiresAt = new Date(nowMs + 60 * 1000).toISOString();

  const client =
    input.client ??
    (new GoogleGenAI({
      apiKey: input.apiKey,
      httpOptions: { apiVersion: GEMINI_LIVE_API_VERSION },
    }) as unknown as TokenClientLike);

  const systemInstruction = buildCallSystemInstruction({
    basePrompt: input.basePrompt,
    accountName: input.accountName,
    industry: input.industry,
    contactName: input.contactName,
    channel: "browser",
  });

  // Lock model, systemInstruction, modalities, transcription, and tools into the ephemeral token.
  // Note: omit thinkingLevel — it is not supported on gemini-3.8-live (ai.google.dev docs).
  const created = await client.authTokens.create({
    config: {
      uses: 1,
      expireTime: expiresAt,
      newSessionExpireTime: newSessionExpiresAt,
      liveConnectConstraints: {
        model: GEMINI_LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: VOICE_CALL_TOOLS }],
        },
      },
    },
  });

  if (!created.name) {
    throw new Error("Gemini auth token response did not include token name");
  }

  return {
    token: created.name,
    model: GEMINI_LIVE_MODEL,
    apiVersion: GEMINI_LIVE_API_VERSION,
    expiresAt,
    newSessionExpiresAt,
  };
}
