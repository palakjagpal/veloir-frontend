import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import { API_BASE_URL, api, getAuthToken } from "../lib/api";
import { useAuth } from "./AuthContext";

const ChatContext = createContext(null);
export const useChat = () => useContext(ChatContext);

function decodeVapidKey(value) {
  const base64 = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const raw = window.atob(padded);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [pushEnabled, setPushEnabled] = useState(false);
  const socketRef = useRef(null);
  const activeConversationRef = useRef(activeConversationId);
  const userId = String(user?._id || user?.id || "");

  useEffect(() => {
    activeConversationRef.current = activeConversationId;
  }, [activeConversationId]);

  const refreshUnreadCount = useCallback(async () => {
    if (!userId || !getAuthToken()) {
      setUnreadCount(0);
      return 0;
    }
    try {
      const response = await api("/api/chat/unread-count");
      const count = Math.max(0, Number(response.count || 0));
      setUnreadCount(count);
      return count;
    } catch {
      return 0;
    }
  }, [userId]);

  useEffect(() => {
    const token = getAuthToken();
    if (!userId || !token) {
      setUnreadCount(0);
      setSocket(null);
      socketRef.current?.disconnect();
      socketRef.current = null;
      return undefined;
    }

    const connection = io(API_BASE_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = connection;
    setSocket(connection);

    const handleNotification = (payload = {}) => {
      refreshUnreadCount();
      const conversationId = String(payload.conversationId || "");
      if (conversationId && conversationId === activeConversationRef.current) return;
      const title = payload.senderName || "New Veloir message";
      const body = String(payload.text || "You have a new message.").slice(0, 140);
      if (document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") {
        const notificationOptions = {
          body,
          icon: "/veloir-favicon.png",
          badge: "/veloir-favicon.png",
          tag: `veloir-chat-${conversationId}`,
          data: { url: `/messages?conversation=${encodeURIComponent(conversationId)}` },
        };
        navigator.serviceWorker?.ready
          .then((registration) => registration.showNotification(title, notificationOptions))
          .catch(() => new Notification(title, notificationOptions));
      } else {
        toast(`${title}: ${body}`, {
          duration: 5500,
          onClick: () => window.location.assign(`/messages?conversation=${encodeURIComponent(conversationId)}`),
        });
      }
    };

    connection.on("connect", refreshUnreadCount);
    const handleNewConversation = (payload = {}) => {
      refreshUnreadCount();
      if (String(payload.initiatedBy || "") !== userId) {
        if (document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") {
          const options = {
            body: "A buyer started a conversation about one of your bike listings.",
            icon: "/veloir-favicon.png",
            tag: `veloir-chat-${payload.conversationId || "new"}`,
            data: { url: `/messages?conversation=${encodeURIComponent(payload.conversationId || "")}` },
          };
          navigator.serviceWorker?.ready
            .then((registration) => registration.showNotification("New Veloir chat", options))
            .catch(() => new Notification("New Veloir chat", options));
        } else {
          toast("A new conversation has been started with you.", {
            duration: 5000,
            onClick: () => window.location.assign(`/messages?conversation=${encodeURIComponent(payload.conversationId || "")}`),
          });
        }
      }
    };
    connection.on("chat:notification", handleNotification);
    connection.on("chat:conversation:new", handleNewConversation);
    connection.on("chat:message:new", (payload) => {
      if (String(payload?.message?.sender?._id || payload?.message?.sender || "") !== userId) {
        refreshUnreadCount();
      }
    });
    connection.on("chat:read", refreshUnreadCount);
    connection.on("connect_error", (error) => {
      if (import.meta.env.DEV) console.warn("Veloir chat connection failed:", error.message);
    });

    return () => {
      connection.off("connect", refreshUnreadCount);
      connection.off("chat:notification", handleNotification);
      connection.off("chat:conversation:new", handleNewConversation);
      connection.disconnect();
      if (socketRef.current === connection) socketRef.current = null;
      setSocket((current) => (current === connection ? null : current));
    };
  }, [userId, refreshUnreadCount]);

  const enablePushNotifications = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      throw new Error("This browser does not support web push notifications.");
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error("Notification permission was not granted.");
    }

    const keyResponse = await api("/api/chat/push-public-key");
    if (!keyResponse.publicKey) {
      throw new Error("Web push is not configured on the Veloir server yet. Add the VAPID keys to the backend environment.");
    }

    const registration = await navigator.serviceWorker.register("/veloir-sw.js", { scope: "/" });
    const subscription = await registration.pushManager.getSubscription()
      || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(keyResponse.publicKey),
      });
    await api("/api/chat/push-subscriptions", {
      method: "POST",
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });
    setPushEnabled(true);
    toast.success("Chat push notifications are enabled on this device.");
    return true;
  }, []);

  const value = useMemo(() => ({
    socket,
    userId,
    unreadCount,
    refreshUnreadCount,
    activeConversationId,
    setActiveConversationId,
    enablePushNotifications,
    pushEnabled,
  }), [socket, userId, unreadCount, refreshUnreadCount, activeConversationId, enablePushNotifications, pushEnabled]);

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
