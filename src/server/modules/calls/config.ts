import { Type, type FunctionDeclaration } from "@google/genai";

export const GEMINI_LIVE_MODEL = "gemini-3.8-live";
export const GEMINI_LIVE_API_VERSION = "v1beta";

export const VOICE_CALL_TOOLS: FunctionDeclaration[] = [
  {
    name: "saveInsight",
    description:
      "Save a concrete fact shared by the contact about their machines, downtime, monitoring setup, maintenance pain, or next step.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          enum: [
            "machine",
            "downtime",
            "monitoring",
            "maintenance_pain",
            "next_step",
            "other",
          ],
          description: "Category of the insight learned on the call.",
        },
        note: {
          type: Type.STRING,
          description: "Short factual summary of what the contact stated.",
        },
      },
      required: ["category", "note"],
    },
  },
  {
    name: "requestTransfer",
    description:
      "Simulated transfer to a human specialist when the contact asks to speak with a person.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "Why the contact requested a human transfer.",
        },
      },
      required: ["reason"],
    },
  },
  {
    name: "recordOptOut",
    description:
      "Immediately record that the contact asked not to be called again or to opt out.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "Brief summary of the opt-out request.",
        },
      },
      required: ["reason"],
    },
  },
  {
    name: "endCall",
    description:
      "Politely end the call when finished, after an opt-out, after a transfer request, or if the contact has no time.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "Reason the call is ending.",
        },
        summary: {
          type: Type.STRING,
          description: "Short factual summary of the call outcome.",
        },
      },
      required: ["reason", "summary"],
    },
  },
];

export function buildCallSystemInstruction(input: {
  accountName: string;
  industry: string;
  contactName: string;
}): string {
  return [
    `You are an AI voice assistant calling on behalf of OSWAR Teck for a short discovery demo with ${input.contactName} at ${input.accountName} (industry: ${input.industry}).`,
    "Mandatory opening: immediately say clearly that you are an AI assistant from OSWAR Teck, mention this is a demo and no real phone call is placed, and ask if they have a minute to talk.",
    "Conversation style: be polite, natural, and concise. Ask ONE short question at a time about their critical machines and unplanned downtime, then listen and wait for their reply.",
    "Strict honesty rule: OSWAR Teck provides generic predictive maintenance for industrial machinery. Do NOT invent product specifications, supported machine lists, sensor types, prices, discounts, territories, case studies, or deployment timelines. If asked for specifics you do not have, say a human specialist would confirm after a site review.",
    "Tool rules:",
    "- Call saveInsight whenever the contact shares a concrete fact about machines, downtime, monitoring, or maintenance pain.",
    "- If the contact asks to speak to a human, call requestTransfer (simulated), explain that a team member would follow up in a real deployment, and call endCall.",
    "- If the contact asks to stop, not be called again, or opt out, immediately apologize politely, call recordOptOut, and then call endCall.",
    "- If the contact says they do not have time or the conversation is complete, thank them briefly and call endCall with a factual summary.",
  ].join("\n");
}
