import { notFound } from "next/navigation";
import { PublicChatClient } from "@/components/public-chat-client";
import { getDb } from "@/db";
import {
  ConversationError,
  getPublicChatByToken,
} from "@/server/modules/conversations/service";

export const dynamic = "force-dynamic";

export default async function PublicChatPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  let chat;
  try {
    chat = await getPublicChatByToken(getDb(), token);
  } catch (error) {
    if (error instanceof ConversationError && error.code === "TOKEN_EXPIRED") {
      return (
        <div className="mx-auto max-w-md px-6 py-20 text-center">
          <h1 className="text-xl font-semibold text-slate-900">Link expired</h1>
          <p className="mt-2 text-sm text-slate-600">
            This chat link has expired. Ask your OSWAR Teck contact for a new link.
          </p>
        </div>
      );
    }
    throw error;
  }

  if (!chat) notFound();

  return (
    <PublicChatClient
      token={token}
      initialGreeting={chat.greetingName}
      initialMessages={chat.messages}
    />
  );
}
