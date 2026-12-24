"use client";

import { use, useEffect, useRef, useState } from "react";
import { Send, MessageCircle } from "lucide-react";
import { ChatNavigation } from "../../../../components/chat/ChatNavigation";
import { api } from "../../../../lib/auth";
import { useAuth } from "../../../../hooks/use-auth";
import { useWorkspaceMembers, WorkspaceMember } from "../../../../hooks/use-members";
import { usePresence } from "../../../../hooks/use-presence";
import { useSocket } from "../../../../providers/SocketProvider";
import { UserAvatar } from "../../../../components/ui/UserAvatar";
import { AttachmentPicker } from "../../../../components/chat/AttachmentPicker";
import { AttachmentCard } from "../../../../components/chat/AttachmentCard";
import { ChatAttachment, isUploadNotReady } from "../../../../components/chat/chat-media";
import { useChatUploads } from "../../../../components/chat/useChatUploads";

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  sequence: number;
  content: string;
  clientMessageId: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  sender: {
    id: string;
    name: string;
    email: string;
    imageUrl: string | null;
  };
}

interface Conversation {
  id: string;
  workspaceId: string;
  type: "DIRECT" | "GROUP";
  canonicalDmKey: string | null;
  lastSequence: number;
  unreadCount?: number;
  otherMember?: {
    id: string;
    name: string;
    email: string;
    imageUrl: string | null;
  } | null;
}

export default function ChatPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = use(params);
  const { user } = useAuth();
  const socket = useSocket();

  const { members, isLoading: membersLoading } = useWorkspaceMembers(workspaceSlug);
  const otherMembers = members.filter((m) => m.userId !== user?.id);
  const memberUserIds = otherMembers.map((m) => m.userId);
  const { isOnline } = usePresence(memberUserIds);

  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [activeRecipient, setActiveRecipient] = useState<WorkspaceMember | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [dmThreads, setDmThreads] = useState<Conversation[]>([]);
  const [inputText, setInputText] = useState("");
  const [sendError, setSendError] = useState("");
  const uploads = useChatUploads(workspaceSlug, activeConversation?.id ?? null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const activeIdRef = useRef<string | null>(null);
  const failedSendRef = useRef<{ signature: string; id: string } | null>(null);

  // Auto-scroll to latest message
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!socket) return;
    const refresh = async () => {
      try {
        const result = await api.get(`/api/v1/workspaces/${workspaceSlug}/chat/conversations?type=DIRECT`);
        setDmThreads(result.data ?? []);
      } catch (error) { console.error("Failed to load DM list:", error); }
    };
    socket.on("chat:message:new", refresh);
    socket.on("connect", refresh);
    void refresh();
    return () => { socket.off("chat:message:new", refresh); socket.off("connect", refresh); };
  }, [socket, workspaceSlug]);

  // Open or create a 1:1 DM with selected member
  const handleSelectMember = async (member: WorkspaceMember) => {
    setActiveRecipient(member);
    setActiveConversation(null);
    setIsLoadingMessages(true);
    setMessages([]);
    activeIdRef.current = null;
    failedSendRef.current = null;
    setSendError("");
    try {
      const res = await api.post(
        `/api/v1/workspaces/${workspaceSlug}/chat/conversations/direct`,
        { recipientUserId: member.userId },
      );
      const conversation = res.data;
      activeIdRef.current = conversation.id;
      setActiveConversation(conversation);
      setDmThreads((previous) => previous.some((item) => item.id === conversation.id) ? previous : [...previous, conversation]);
    } catch (err: unknown) {
      console.error("Failed to open DM:", err);
      setActiveRecipient(null);
      setActiveConversation(null);
      setIsLoadingMessages(false);
    }
  };

  // Send message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = inputText.trim();
    const uploadIds = uploads.readyUploadIds;
    if ((!content && uploadIds.length === 0) || !activeConversation || isSending || !uploads.allReady) return;

    const signature = content + "|" + uploadIds.join(",");
    const clientMessageId = failedSendRef.current?.signature === signature
      ? failedSendRef.current.id
      : crypto.randomUUID();
    setInputText("");
    setIsSending(true);

    try {
      const res = await api.post(
        `/api/v1/workspaces/${workspaceSlug}/chat/conversations/${activeConversation.id}/messages`,
        { content, clientMessageId, uploadIds },
      );
      const savedMessage = res.data;
      failedSendRef.current = null;
      if (activeIdRef.current === activeConversation.id) uploads.clear();

      // Append message if not already present
      if (activeIdRef.current === activeConversation.id) setMessages((prev) => {
        if (prev.some((m) => m.id === savedMessage.id || m.clientMessageId === clientMessageId)) {
          return prev;
        }
        return [...prev, savedMessage].sort((a, b) => a.sequence - b.sequence);
      });
      void api.patch(`/api/v1/workspaces/${workspaceSlug}/chat/conversations/${activeConversation.id}/read`, { sequence: savedMessage.sequence }).then(() => setDmThreads((previous) => previous.map((item) => item.id === activeConversation.id ? { ...item, unreadCount: 0 } : item))).catch(() => {});
    } catch (err: unknown) {
      console.error("Failed to send message:", err);
      failedSendRef.current = { signature, id: clientMessageId };
      if (isUploadNotReady(err)) uploads.markReadyAsExpired();
      setSendError(isUploadNotReady(err)
        ? "Upload expired. Retry the file and send again."
        : "Could not send message. Retry when ready.");
      // Restore input text on error
      setInputText(content);
    } finally {
      setIsSending(false);
    }
  };

  // Attach the listener before fetching history, then merge both sources by ID.
  useEffect(() => {
    if (!socket || !activeConversation) return;
    const conversationId = activeConversation.id;
    let cancelled = false;

    const refreshHistory = async () => {
      try {
        const result = await api.get(`/api/v1/workspaces/${workspaceSlug}/chat/conversations/${conversationId}/messages?limit=50`);
        if (cancelled || activeIdRef.current !== conversationId) return;
        const fetched: Message[] = result.data?.messages ?? [];
        setMessages((previous) => {
          const byId = new Map<string, Message>();
          for (const message of [...fetched, ...previous.filter((item) => item.conversationId === conversationId)]) byId.set(message.id, message);
          return [...byId.values()].sort((a, b) => a.sequence - b.sequence);
        });
        const latest = fetched[0]?.sequence;
        if (latest) void api.patch(`/api/v1/workspaces/${workspaceSlug}/chat/conversations/${conversationId}/read`, { sequence: latest }).then(() => setDmThreads((previous) => previous.map((item) => item.id === conversationId ? { ...item, unreadCount: 0 } : item))).catch(() => {});
      } catch (err) {
        console.error("Failed to load DM history:", err);
      } finally {
        if (!cancelled) setIsLoadingMessages(false);
      }
    };

    const onNewMessage = (newMsg: Message) => {
      if (newMsg.conversationId === conversationId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id || m.clientMessageId === newMsg.clientMessageId)) {
            return prev;
          }
          return [...prev, newMsg].sort((a, b) => a.sequence - b.sequence);
        });
        void api.patch(`/api/v1/workspaces/${workspaceSlug}/chat/conversations/${conversationId}/read`, { sequence: newMsg.sequence }).then(() => setDmThreads((previous) => previous.map((item) => item.id === conversationId ? { ...item, unreadCount: 0 } : item))).catch(() => {});
      }
    };

    socket.on("chat:message:new", onNewMessage);
    socket.on("connect", refreshHistory);
    void refreshHistory();
    return () => {
      cancelled = true;
      socket.off("chat:message:new", onNewMessage);
      socket.off("connect", refreshHistory);
    };
  }, [socket, activeConversation, workspaceSlug]);

  return (
    <section aria-label="Chat" className="flex h-full min-h-0 flex-col">
      <ChatNavigation workspaceSlug={workspaceSlug} />
      <div className="flex min-h-0 flex-1 flex-col text-ink lg:flex-row">
      <aside aria-label="Teammates" className="flex w-full shrink-0 flex-col border-b border-line bg-sheet max-lg:max-h-[35dvh] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
          {membersLoading ? (
            <p className="text-xs text-graphite p-3">Loading members...</p>
          ) : otherMembers.length === 0 ? (
            <p className="text-xs text-graphite p-3">No other members in workspace</p>
          ) : (
            otherMembers.map((member) => {
              const isSelected = activeRecipient?.userId === member.userId;
              const online = isOnline(member.userId);
              const unread = dmThreads.find((thread) => thread.otherMember?.id === member.userId)?.unreadCount ?? 0;

              return (
                <button
                  key={member.userId}
                  onClick={() => handleSelectMember(member)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-all duration-150 ${
                    isSelected
                      ? "bg-accent-wash text-accent-ink border border-line-strong"
                      : "hover:bg-wash text-ink hover:text-ink"
                  }`}
                >
                  <UserAvatar
                    name={member.name}
                    image={member.image}
                    isOnline={online}
                    showPresence={true}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{member.name}</p>
                    <p className="text-[11px] text-graphite truncate">
                      {online ? "Online" : "Offline"}
                    </p>
                  </div>
                  {unread > 0 && <span className="rounded-full bg-accent px-2 text-xs text-white">{unread}</span>}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {activeRecipient ? (
          <>
            {/* Header */}
            <div className="h-16 border-b border-line px-6 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={activeRecipient.name}
                  image={activeRecipient.image}
                  isOnline={isOnline(activeRecipient.userId)}
                  showPresence={true}
                  size="sm"
                />
                <div>
                  <h1 className="text-sm font-semibold text-ink">
                    {activeRecipient.name}
                  </h1>
                  <p className="text-xs text-graphite">
                    {isOnline(activeRecipient.userId) ? "Active now" : "Offline"}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
              {isLoadingMessages ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-sm text-graphite">Loading conversation...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <div className="w-12 h-12 rounded-full bg-wash flex items-center justify-center mb-3">
                    <MessageCircle className="w-6 h-6 text-graphite" />
                  </div>
                  <h3 className="text-sm font-medium text-ink">
                    This is the start of your direct message with {activeRecipient.name}
                  </h3>
                  <p className="text-xs text-graphite mt-1">
                    Send a message below to start chatting.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.senderId === user?.id;
                  const time = new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 items-end ${
                        isMe ? "justify-end" : "justify-start"
                      }`}
                    >
                      {!isMe && (
                        <UserAvatar
                          name={msg.sender.name}
                          image={msg.sender.imageUrl}
                          size="xs"
                        />
                      )}
                      <div
                        className={`max-w-[70%] rounded-xl px-4 py-2.5 text-sm ${
                          isMe
                            ? "bg-accent text-white rounded-br-xs"
                            : "bg-wash text-ink rounded-bl-xs border border-line"
                        }`}
                      >
                        {msg.content && <p className="whitespace-pre-wrap break-words">{msg.content}</p>}
                        {msg.attachments?.map((attachment) => (
                          <AttachmentCard key={attachment.id} attachment={attachment}
                            workspaceSlug={workspaceSlug} isMine={isMe} />
                        ))}
                        <p
                          className={`text-[10px] mt-1 text-right ${
                            isMe ? "text-accent-ink" : "text-graphite"
                          }`}
                        >
                          {time}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Composer */}
            <div className="p-4 border-t border-line bg-white">
              {sendError && <p role="alert" className="mb-2 text-xs text-negative">{sendError}</p>}
              <AttachmentPicker items={uploads.items} error={uploads.error}
                disabled={isSending} onFiles={uploads.addFiles}
                onRetry={uploads.retry} onRemove={uploads.remove} />
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={`Message ${activeRecipient.name}...`}
                  className="flex-1 min-w-0 bg-wash border border-line text-ink placeholder-stone px-4 py-2.5 rounded-xl outline-none focus:border-accent transition-colors text-sm"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={(!inputText.trim() && uploads.readyUploadIds.length === 0) || !uploads.allReady || isSending}
                  className="px-4 py-2.5 bg-accent hover:bg-accent-ink disabled:opacity-50 disabled:hover:bg-accent text-white rounded-xl transition-all flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 rounded-full bg-white border border-line flex items-center justify-center mb-4">
              <MessageCircle className="w-8 h-8 text-accent-ink" />
            </div>
            <h2 className="text-lg font-semibold text-ink mb-1">
              Select a conversation
            </h2>

          </div>
        )}
      </div>
      </div>
    </section>
  );
}
