export interface MockOutboundResult {
  provider: "mock_email" | "mock_whatsapp";
  externalMessageId: string;
  deliveryStatus: "mock_sent";
  isMock: true;
  label: string;
}

export function sendViaMockEmail(input: {
  toAddress: string | null;
  subject: string | null;
  body: string;
  idempotencyKey: string;
}): MockOutboundResult {
  return {
    provider: "mock_email",
    externalMessageId: `mock_email_${input.idempotencyKey.slice(0, 24)}`,
    deliveryStatus: "mock_sent",
    isMock: true,
    label: "MOCK EMAIL — not actually sent",
  };
}

export function sendViaMockWhatsapp(input: {
  toAddress: string | null;
  body: string;
  messageKind: "free_form" | "template";
  idempotencyKey: string;
}): MockOutboundResult {
  return {
    provider: "mock_whatsapp",
    externalMessageId: `mock_wa_${input.idempotencyKey.slice(0, 24)}`,
    deliveryStatus: "mock_sent",
    isMock: true,
    label: `MOCK WHATSAPP (${input.messageKind}) — not actually sent`,
  };
}
