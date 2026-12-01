import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiMessageCircle, FiSearch } from "react-icons/fi";
import Layout from "../components/Layout";
import ChatRoom from "../components/chat/ChatRoom";
import { useChat } from "../context/ChatContext";
import { getChatConversations } from "../services/chatService";
import { getImageUrl } from "../lib/api";
import toast from "react-hot-toast";
import "../components/chat/chat.css";

const getId = (value) => String(value?._id || value || "");
const relativeDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export default function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { userId, socket } = useChat();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const selectedId = searchParams.get("conversation") || "";

  const loadConversations = useCallback(async () => {
    try {
      const rows = await getChatConversations();
      setConversations(rows);
      if (!selectedId && rows.length) {
        setSearchParams({ conversation: String(rows[0]._id) }, { replace: true });
      }
    } catch (error) {
      toast.error(error.message || "Unable to load your messages.");
    } finally {
      setLoading(false);
    }
  }, [selectedId, setSearchParams]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadConversations();
    socket.on("chat:conversation:new", refresh);
    socket.on("chat:notification", refresh);
    socket.on("chat:read", refresh);
    return () => {
      socket.off("chat:conversation:new", refresh);
      socket.off("chat:notification", refresh);
      socket.off("chat:read", refresh);
    };
  }, [socket, loadConversations]);

  const visibleConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) => {
      const other = getId(conversation.buyer) === userId ? conversation.seller : conversation.buyer;
      const label = `${other?.name || ""} ${conversation.bike?.title || ""} ${conversation.lastMessageText || ""}`.toLowerCase();
      return label.includes(query);
    });
  }, [conversations, search, userId]);

  const selectedConversation = conversations.find((item) => getId(item._id) === selectedId) || null;

  const selectConversation = (conversationId) => {
    setSearchParams({ conversation: conversationId }, { replace: true });
  };

  return (
    <Layout>
      <main className="veloir-messages-page wrap">
        <div className="veloir-messages-title-row">
          <div>
            <p className="eyebrow">YOUR INBOX</p>
            <h1>Messages</h1>
            <p>Talk directly with buyers and sellers about bike listings.</p>
          </div>
        </div>

        <section className="veloir-inbox-shell">
          <aside className="veloir-inbox-sidebar">
            <div className="veloir-inbox-search"><FiSearch /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" aria-label="Search conversations" /></div>
            <div className="veloir-inbox-list">
              {loading ? (
                <div className="veloir-inbox-empty">Loading your conversations…</div>
              ) : visibleConversations.length ? visibleConversations.map((conversation) => {
                const other = getId(conversation.buyer) === userId ? conversation.seller : conversation.buyer;
                const bike = conversation.bike || {};
                const bikeName = [bike.year, bike.brand, bike.model].filter(Boolean).join(" ") || bike.title || "Bike listing";
                const image = bike.featuredImage || bike.images?.[0];
                const active = getId(conversation._id) === selectedId;
                return (
                  <button key={conversation._id} type="button" className={`veloir-inbox-item ${active ? "active" : ""}`} onClick={() => selectConversation(String(conversation._id))}>
                    <div className="veloir-inbox-avatar">{other?.profileImage || other?.avatar ? <img src={getImageUrl(other.profileImage || other.avatar)} alt="" /> : (other?.name?.[0] || "V").toUpperCase()}</div>
                    <div className="veloir-inbox-item-main">
                      <div className="veloir-inbox-item-top"><strong>{other?.name || "Veloir member"}</strong><time>{relativeDate(conversation.lastMessageAt)}</time></div>
                      <span className="veloir-inbox-bike-name">{bikeName}</span>
                      <p>{conversation.lastMessageText || "Conversation started — send a message"}</p>
                    </div>
                    {conversation.unreadCount > 0 && <span className="veloir-inbox-unread">{conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}</span>}
                    {image && <span className="veloir-inbox-bike-thumb"><img src={getImageUrl(image)} alt="" /></span>}
                  </button>
                );
              }) : (
                <div className="veloir-inbox-empty"><FiMessageCircle /><strong>No conversations yet</strong><span>Open a bike listing and select Chat to contact its owner.</span></div>
              )}
            </div>
          </aside>
          <div className="veloir-inbox-thread">
            {selectedConversation ? (
              <ChatRoom key={selectedConversation._id} conversation={selectedConversation} />
            ) : (
              <div className="veloir-inbox-placeholder"><FiMessageCircle /><h2>Select a conversation</h2><p>Your messages will appear here.</p></div>
            )}
          </div>
        </section>
      </main>
    </Layout>
  );
}
