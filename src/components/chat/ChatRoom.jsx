import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MainContainer,
  ChatContainer,
  MessageList,
  Message,
  MessageInput,
  TypingIndicator,
} from "@chatscope/chat-ui-kit-react";
import "@chatscope/chat-ui-kit-styles/dist/default/styles.min.css";
import { FiBell, FiBellOff, FiCheck, FiCheckCircle, FiX } from "react-icons/fi";
import toast from "react-hot-toast";
import { useChat } from "../../context/ChatContext";
import { getChatMessages, markChatRead, sendChatMessage } from "../../services/chatService";
import ChatAvatar from "./ChatAvatar";
import "./chat.css";

const QUICK_PROMPTS = [
  "Hi! Is this bike still available?",
  "Could you share its service history?",
  "Can I arrange a test ride?",
  "Is the price negotiable?",
];

const getId = (value) => String(value?._id || value || "");
const timeLabel = (value) => value
  ? new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
  : "";

export default function ChatRoom({ conversation, onClose, compact = false }) {
  const {
    socket,
    userId,
    setActiveConversationId,
    enablePushNotifications,
  } = useChat();
  const conversationId = getId(conversation?._id);
  const buyerId = getId(conversation?.buyer);
  const isBuyer = buyerId === userId;
  const peer = isBuyer ? conversation?.seller : conversation?.buyer;
  const peerName = peer?.name || "Veloir member";
  const bike = conversation?.bike || {};
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const listContainerRef = useRef(null);
  const nearBottomRef = useRef(true);
  const typingTimerRef = useRef(null);

  const bikeTitle = useMemo(() => (
    [bike.year, bike.brand, bike.model].filter(Boolean).join(" ") || bike.title || "Bike listing"
  ), [bike]);

  const scrollToBottom = useCallback((behavior = "smooth") => {
    const scroller = listContainerRef.current?.querySelector(".cs-message-list__scroll-wrapper");
    if (scroller) scroller.scrollTo({ top: scroller.scrollHeight, behavior });
  }, []);

  const markRead = useCallback(async () => {
    if (!conversationId) return;
    try {
      await markChatRead(conversationId);
    } catch {
      // Read receipts are best-effort; messages remain available if this request fails.
    }
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return undefined;
    let cancelled = false;
    setLoading(true);
    setMessages([]);
    setActiveConversationId(conversationId);

    const joinConversation = () => {
      socket?.emit("chat:join", { conversationId }, (result) => {
        if (result?.success === false) toast.error(result.message || "Unable to join this chat.");
      });
    };
    if (socket?.connected) joinConversation();
    socket?.on("connect", joinConversation);

    getChatMessages(conversationId, { limit: 50 })
      .then((items) => {
        if (cancelled) return;
        setMessages(items);
        setHasMore(items.length >= 50);
        nearBottomRef.current = true;
        requestAnimationFrame(() => scrollToBottom("auto"));
        markRead();
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.message || "Unable to load chat messages.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      socket?.off("connect", joinConversation);
      socket?.emit("chat:leave", { conversationId });
      setActiveConversationId(null);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [conversationId, socket, setActiveConversationId, markRead, scrollToBottom]);

  useEffect(() => {
    if (!conversationId || !socket) return undefined;
    const handleNewMessage = (payload = {}) => {
      if (String(payload.conversationId || "") !== conversationId || !payload.message) return;
      const incoming = payload.message;
      setMessages((previous) => {
        if (previous.some((message) => getId(message._id) === getId(incoming._id))) return previous;
        return [...previous, incoming];
      });
      if (getId(incoming.sender) !== userId) {
        markRead();
      }
      if (nearBottomRef.current || getId(incoming.sender) === userId) {
        requestAnimationFrame(() => scrollToBottom("smooth"));
      }
    };
    const handleTyping = (payload = {}) => {
      if (String(payload.conversationId || "") === conversationId && payload.userId !== userId) {
        setTyping(payload.isTyping === true);
      }
    };
    const handleRead = (payload = {}) => {
      if (String(payload.conversationId || "") !== conversationId || payload.readerId === userId) return;
      setMessages((previous) => previous.map((message) => (
        getId(message.sender) === userId
          ? { ...message, status: "read", readAt: payload.readAt || new Date().toISOString() }
          : message
      )));
    };
    socket.on("chat:message:new", handleNewMessage);
    socket.on("chat:typing", handleTyping);
    socket.on("chat:read", handleRead);
    return () => {
      socket.off("chat:message:new", handleNewMessage);
      socket.off("chat:typing", handleTyping);
      socket.off("chat:read", handleRead);
    };
  }, [conversationId, socket, userId, markRead, scrollToBottom]);

  useEffect(() => {
    const scroller = listContainerRef.current?.querySelector(".cs-message-list__scroll-wrapper");
    if (!scroller) return undefined;
    const handleScroll = () => {
      nearBottomRef.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
    };
    scroller.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => scroller.removeEventListener("scroll", handleScroll);
  }, [loading, conversationId]);

  const stopTyping = useCallback(() => {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    socket?.emit("chat:typing", { conversationId, isTyping: false });
  }, [socket, conversationId]);

  const handleInputChange = useCallback(() => {
    if (!conversationId || !socket) return;
    socket.emit("chat:typing", { conversationId, isTyping: true });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(stopTyping, 900);
  }, [conversationId, socket, stopTyping]);

  const handleSend = useCallback(async (html, textContent, innerText) => {
    const text = String(textContent || innerText || html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (!text || sending) return;
    setSending(true);
    stopTyping();
    try {
      const message = await sendChatMessage(conversationId, text);
      setMessages((previous) => (
        previous.some((item) => getId(item._id) === getId(message._id))
          ? previous
          : [...previous, message]
      ));
      nearBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom("smooth"));
    } catch (error) {
      toast.error(error.message || "Your message could not be sent.");
    } finally {
      setSending(false);
    }
  }, [conversationId, sending, stopTyping, scrollToBottom]);

  const handleQuickPrompt = (prompt) => handleSend(prompt, prompt, prompt);

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      await enablePushNotifications();
    } catch (error) {
      toast.error(error.message || "Unable to enable notifications.");
    } finally {
      setPushBusy(false);
    }
  };

  const loadOlderMessages = async () => {
    if (!messages.length || loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    const scroller = listContainerRef.current?.querySelector(".cs-message-list__scroll-wrapper");
    const oldHeight = scroller?.scrollHeight || 0;
    const oldest = messages[0]?.createdAt;
    try {
      const older = await getChatMessages(conversationId, { before: oldest, limit: 50 });
      setMessages((previous) => [...older, ...previous]);
      setHasMore(older.length >= 50);
      requestAnimationFrame(() => {
        const nextScroller = listContainerRef.current?.querySelector(".cs-message-list__scroll-wrapper");
        if (nextScroller) nextScroller.scrollTop += nextScroller.scrollHeight - oldHeight;
      });
    } catch (error) {
      toast.error(error.message || "Unable to load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };

  return (
    <section className={`veloir-chat-room ${compact ? "veloir-chat-room-compact" : ""}`}>
      <header className="veloir-chat-toolbar">
        <div className="veloir-chat-peer">
          <ChatAvatar user={peer} className="veloir-chat-peer-avatar" />
          <div className="veloir-chat-peer-copy">
            <strong>{peerName}</strong>
            <span>{bikeTitle}</span>
          </div>
        </div>
        <div className="veloir-chat-toolbar-actions">
          <button type="button" className="veloir-chat-icon-action" onClick={handleEnablePush} disabled={pushBusy} title="Enable instant chat push notifications" aria-label="Enable chat notifications">
            <FiBell />
          </button>
          {onClose && (
            <button type="button" className="veloir-chat-icon-action" onClick={onClose} title="Close chat" aria-label="Close chat">
              <FiX />
            </button>
          )}
        </div>
      </header>

      <div className="veloir-chat-kit" ref={listContainerRef}>
        <MainContainer responsive>
          <ChatContainer>
            <MessageList
              typingIndicator={typing ? <TypingIndicator content={`${peerName} is typing`} /> : null}
            >
              {!loading && hasMore && (
                <div className="veloir-chat-load-older">
                  <button type="button" onClick={loadOlderMessages} disabled={loadingOlder}>
                    {loadingOlder ? "Loading…" : "Load earlier messages"}
                  </button>
                </div>
              )}
              {!loading && messages.map((message) => {
                const mine = getId(message.sender) === userId;
                const senderName = mine ? "You" : (message.sender?.name || peerName);
                const statusIcon = mine && message.status === "read"
                  ? <FiCheckCircle aria-label="Read" />
                  : mine && message.status === "delivered"
                    ? <FiCheckCircle aria-label="Delivered" />
                    : mine
                      ? <FiCheck aria-label="Sent" />
                      : null;
                return (
                  <Message
                    key={message._id}
                    model={{
                      message: message.text,
                      sentTime: timeLabel(message.createdAt),
                      sender: senderName,
                      direction: mine ? "outgoing" : "incoming",
                      position: "single",
                    }}
                  >
                    {statusIcon && (
                      <Message.Footer>
                        <span className={`veloir-chat-message-status ${message.status || "sent"}`}>{statusIcon} {message.status === "read" ? "Read" : message.status === "delivered" ? "Delivered" : "Sent"}</span>
                      </Message.Footer>
                    )}
                  </Message>
                );
              })}
            </MessageList>

            {!loading && messages.length === 0 && (
              <div className="veloir-chat-empty-prompts">
                <div className="veloir-chat-welcome-mark"><FiBellOff /></div>
                <strong>Start the conversation</strong>
                <p>Choose a quick prompt or write your own message to {peerName}.</p>
                <div className="veloir-chat-prompt-list">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button key={prompt} type="button" onClick={() => handleQuickPrompt(prompt)} disabled={sending}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <MessageInput
              placeholder="Write a message…"
              attachButton={false}
              sendButton
              onSend={handleSend}
              onChange={handleInputChange}
              onBlur={stopTyping}
              disabled={loading || sending || !conversationId}
            />
          </ChatContainer>
        </MainContainer>
        {loading && <div className="veloir-chat-loading-overlay"><span className="veloir-chat-spinner" />Loading messages…</div>}
      </div>
    </section>
  );
}
