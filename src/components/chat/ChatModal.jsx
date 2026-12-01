import { useEffect, useState } from "react";
import { FiMessageCircle, FiX } from "react-icons/fi";
import { startBikeConversation } from "../../services/chatService";
import ChatRoom from "./ChatRoom";
import "./chat.css";

export default function ChatModal({ bike, onClose }) {
  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const createConversation = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await startBikeConversation(bike._id);
      setConversation(result);
    } catch (requestError) {
      setError(requestError.message || "Unable to start this chat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    createConversation();
    // The modal is opened for one bike listing and is unmounted when closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bike?._id]);

  return (
    <div className="veloir-chat-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="veloir-chat-modal" role="dialog" aria-modal="true" aria-label="Chat with bike seller">
        <div className="veloir-chat-modal-heading">
          <div><FiMessageCircle /><span>Chat with seller</span></div>
          <button type="button" onClick={onClose} aria-label="Close chat"><FiX /></button>
        </div>
        {loading ? (
          <div className="veloir-chat-state"><span className="veloir-chat-spinner" />Preparing your conversation…</div>
        ) : error ? (
          <div className="veloir-chat-state veloir-chat-error">
            <p>{error}</p>
            <button type="button" onClick={createConversation}>Try again</button>
          </div>
        ) : (
          <ChatRoom conversation={conversation} onClose={onClose} compact />
        )}
      </section>
    </div>
  );
}
