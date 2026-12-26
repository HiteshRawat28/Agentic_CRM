import { z } from "zod";

export const callTokenRequestSchema = z.object({
  accountId: z.uuid("Select a valid account"),
  contactName: z
    .string()
    .trim()
    .min(2, "Enter a fictional contact name (at least 2 characters)")
    .max(120, "Contact name must be at most 120 characters"),
});

export type CallTokenRequest = z.infer<typeof callTokenRequestSchema>;
