import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import { voiceAgentSettings } from "@/db/schema";
import type { AuditService } from "@/server/modules/audit/service";
import {
  DEFAULT_ASHA_SYSTEM_PROMPT,
  VOICE_SETTINGS_DEFAULT_KEY,
} from "./config";

export interface VoiceAgentSettingsView {
  key: string;
  systemPrompt: string;
  defaultSystemPrompt: string;
  isDefault: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

export async function getVoiceAgentSettings(
  db: Database,
): Promise<VoiceAgentSettingsView> {
  const [row] = await db
    .select({
      key: voiceAgentSettings.key,
      systemPrompt: voiceAgentSettings.systemPrompt,
      updatedAt: voiceAgentSettings.updatedAt,
      updatedBy: voiceAgentSettings.updatedBy,
    })
    .from(voiceAgentSettings)
    .where(eq(voiceAgentSettings.key, VOICE_SETTINGS_DEFAULT_KEY))
    .limit(1);

  if (!row) {
    return {
      key: VOICE_SETTINGS_DEFAULT_KEY,
      systemPrompt: DEFAULT_ASHA_SYSTEM_PROMPT,
      defaultSystemPrompt: DEFAULT_ASHA_SYSTEM_PROMPT,
      isDefault: true,
      updatedAt: null,
      updatedBy: null,
    };
  }

  return {
    key: row.key,
    systemPrompt: row.systemPrompt,
    defaultSystemPrompt: DEFAULT_ASHA_SYSTEM_PROMPT,
    isDefault: row.systemPrompt.trim() === DEFAULT_ASHA_SYSTEM_PROMPT.trim(),
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
  };
}

export async function updateVoiceAgentSettings(
  db: Database,
  audit: AuditService,
  input: {
    systemPrompt: string;
    actorId: string;
  },
): Promise<VoiceAgentSettingsView> {
  const nextPrompt = input.systemPrompt.trim();

  const [existing] = await db
    .select({
      id: voiceAgentSettings.id,
      systemPrompt: voiceAgentSettings.systemPrompt,
    })
    .from(voiceAgentSettings)
    .where(eq(voiceAgentSettings.key, VOICE_SETTINGS_DEFAULT_KEY))
    .limit(1);

  let saved: {
    id: string;
    key: string;
    systemPrompt: string;
    updatedAt: Date;
    updatedBy: string | null;
  };

  if (existing) {
    const [updated] = await db
      .update(voiceAgentSettings)
      .set({
        systemPrompt: nextPrompt,
        updatedBy: input.actorId,
        updatedAt: new Date(),
      })
      .where(eq(voiceAgentSettings.id, existing.id))
      .returning({
        id: voiceAgentSettings.id,
        key: voiceAgentSettings.key,
        systemPrompt: voiceAgentSettings.systemPrompt,
        updatedAt: voiceAgentSettings.updatedAt,
        updatedBy: voiceAgentSettings.updatedBy,
      });
    saved = updated!;
  } else {
    const [inserted] = await db
      .insert(voiceAgentSettings)
      .values({
        key: VOICE_SETTINGS_DEFAULT_KEY,
        systemPrompt: nextPrompt,
        updatedBy: input.actorId,
      })
      .returning({
        id: voiceAgentSettings.id,
        key: voiceAgentSettings.key,
        systemPrompt: voiceAgentSettings.systemPrompt,
        updatedAt: voiceAgentSettings.updatedAt,
        updatedBy: voiceAgentSettings.updatedBy,
      });
    saved = inserted!;
  }

  await audit.record({
    actorType: "user",
    actorId: input.actorId,
    action: "voice_agent_settings.updated",
    entityType: "voice_agent_settings",
    entityId: saved.id,
    changes: {
      previousLength: existing?.systemPrompt.length ?? DEFAULT_ASHA_SYSTEM_PROMPT.length,
      nextLength: nextPrompt.length,
      isDefault: nextPrompt === DEFAULT_ASHA_SYSTEM_PROMPT.trim(),
    },
  });

  return {
    key: saved.key,
    systemPrompt: saved.systemPrompt,
    defaultSystemPrompt: DEFAULT_ASHA_SYSTEM_PROMPT,
    isDefault: saved.systemPrompt.trim() === DEFAULT_ASHA_SYSTEM_PROMPT.trim(),
    updatedAt: saved.updatedAt.toISOString(),
    updatedBy: saved.updatedBy,
  };
}
