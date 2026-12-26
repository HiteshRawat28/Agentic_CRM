import { z } from "zod";

export const campaignIndustrySchema = z.enum(["steel", "automobile", "textile"]);
export type CampaignIndustry = z.infer<typeof campaignIndustrySchema>;

export const campaignStatusSchema = z.enum([
  "draft",
  "queued",
  "running",
  "completed",
  "completed_with_errors",
  "failed",
  "cancelled",
]);
export type CampaignStatus = z.infer<typeof campaignStatusSchema>;

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  country: z.string().trim().min(2).max(2).default("IN"),
  industry: campaignIndustrySchema,
  subIndustries: z.array(z.string().trim().min(1)).max(20).default([]),
  states: z.array(z.string().trim().min(1)).max(40).default([]),
  cities: z.array(z.string().trim().min(1)).max(50).default([]),
  keywords: z.array(z.string().trim().min(1)).max(30).default([]),
  employeeMin: z.number().int().min(1).nullable().optional(),
  employeeMax: z.number().int().min(1).nullable().optional(),
  contactTitles: z.array(z.string().trim().min(1)).max(20).default([]),
  enrichContacts: z.boolean().default(false),
  sources: z.array(z.string().trim().min(1)).min(1).default(["mock"]),
  maxCompanies: z.number().int().min(1).max(200).default(50),
  maxContactsPerAccount: z.number().int().min(1).max(20).default(5),
  maxProviderCalls: z.number().int().min(1).max(500).default(200),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export const updateCampaignSchema = createCampaignSchema.partial();

export const processBatchSchema = z.object({
  batchSize: z.number().int().min(1).max(10).default(5),
});
