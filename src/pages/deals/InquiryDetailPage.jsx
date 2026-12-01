import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheck, FiChevronRight, FiMail, FiMessageCircle, FiPhone, FiSend, FiShoppingBag, FiX } from "react-icons/fi";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { acceptInquiry, convertInquiryToPurchase, getInquiry, rejectInquiry, sendInquiryMessage } from "../../services/dealsService";
import { BikeMini, Deadline, ErrorState, LoadingState, PageHeader, PersonRow, StatusBadge } from "./DealUI";
import { effectiveExpiryStatus, money, dateTime, userId } from "./dealHelpers";
import { useAuth } from "../../context/AuthContext";
import { useDialog } from "../../components/DialogProvider";

export default function InquiryDetailPage() {
  const { promptDialog } = useDialog();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [inquiry, setInquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [messageDraft, setMessageDraft] = useState("");
  const [messageBusy, setMessageBusy] = useState(false);

  const load = async () => {
    setLoading(true); setError("");
    try { const res = await getInquiry(id); setInquiry(res.data); }
    catch (err) { setError(err.message || "Unable to load inquiry."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  // Lightweight polling keeps an open inquiry conversation in sync without
  // introducing a second messaging stack or requiring a page refresh.
  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const response = await getInquiry(id);
        setInquiry(response.data);
      } catch {
        // Keep the last successfully loaded conversation visible on transient errors.
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [id]);

  const sellerView = inquiry && userId(inquiry.seller) === userId(user);
  const buyerView = inquiry && userId(inquiry.buyer) === userId(user);
  const status = inquiry && effectiveExpiryStatus(inquiry.status, inquiry.expiresAt);
  const purchaseTimelineLabels = {
    within_7_days: "Within 7 Days",
    "7_15_days": "7–15 Days",
    after_15_days: "After 15 Days",
    after_30_days: "After 30 Days",
    not_decided: "Not Decided",
  };

  const submitMessage = async (event) => {
    event.preventDefault();
    const text = messageDraft.trim();
    if (!text) return;
    setMessageBusy(true);
    try {
      await sendInquiryMessage(id, text);
      setMessageDraft("");
      const refreshed = await getInquiry(id);
      setInquiry(refreshed.data);
    } catch (err) {
      toast.error(err.message || "Unable to send message.");
    } finally {
      setMessageBusy(false);
    }
  };

  const action = async (type) => {
    setBusy(type);
    try {
      if (type === "accept") {
        const message = await promptDialog({
          title: "Accept inquiry",
          message: "Optional response to the buyer:",
          defaultValue: "Your inquiry has been accepted. Please proceed with the next step.",
          confirmLabel: "Accept inquiry",
        });
        if (message === null) return;
        await acceptInquiry(id, message);
        toast.success("Inquiry accepted.");
      } else if (type === "reject") {
        const reason = await promptDialog({
          title: "Reject inquiry",
          message: "Optional rejection reason:",
          defaultValue: "",
          confirmLabel: "Reject inquiry",
          tone: "danger",
        });
        if (reason === null) return;
        await rejectInquiry(id, reason);
        toast.success("Inquiry rejected.");
      } else {
        const res = await convertInquiryToPurchase(id);
        toast.success("Inquiry converted to purchase.");
        const purchaseId = res.data?.purchase?._id;
        if (purchaseId) { navigate(`/purchases/${purchaseId}`); return; }
      }
      await load();
    } catch (err) { toast.error(err.message || "Action failed."); }
    finally { setBusy(""); }
  };

  return (
    <Layout>
      <main className="deal-page wrap">
        <div className="deal-page-topspace" />
        {loading && <LoadingState />}
        {!loading && error && <ErrorState message={error} retry={load} />}
        {!loading && !error && inquiry && (
          <>
            <Link to="/inquiries" className="deal-back"><FiArrowLeft /> Back to inquiries</Link>
            <PageHeader eyebrow="Inquiry details" title={inquiry.bike?.title || "Inquiry"} description={`Created ${dateTime(inquiry.createdAt)}`} action={<StatusBadge status={status} />} />

            <div className="deal-detail-grid">
              <section className="deal-panel">
                <BikeMini bike={inquiry.bike} />
                <div className="deal-detail-status"><Deadline expiresAt={inquiry.expiresAt} /></div>
                {inquiry.bike?.status === "sold" && <div className="deal-note-box">This bike has been marked as sold. The inquiry and its conversation remain available, but purchase actions are disabled.</div>}
                <h2>Buyer message</h2>
                <p className="deal-large-text">{inquiry.message}</p>
                <div className="deal-data-grid large">
                  <span>Purchase timeline<strong>{purchaseTimelineLabels[inquiry.purchaseTimeline] || "Not Decided"}</strong></span>
                  <span>Proposed price<strong>{money(inquiry.proposedPrice)}</strong></span>
                  <span>Preferred contact<strong>{inquiry.preferredContact || "Email"}</strong></span>
                  <span>Viewing requested<strong>{inquiry.viewingRequested ? "Yes" : "No"}</strong></span>
                  {inquiry.viewingDate && <span>Viewing date<strong>{dateTime(inquiry.viewingDate)}</strong></span>}
                  {inquiry.viewingLocation && <span>Viewing location<strong>{inquiry.viewingLocation}</strong></span>}
                </div>
                {inquiry.responseMessage && <div className="deal-response"><strong>Seller response</strong><p>{inquiry.responseMessage}</p><small>{dateTime(inquiry.respondedAt)}</small></div>}
              </section>

              <aside className="deal-panel deal-panel-side">
                <div className="deal-people">
                  <PersonRow label="Buyer" person={inquiry.buyer} />
                  <PersonRow label="Seller" person={inquiry.seller} />
                </div>
                <div className="deal-contact-stack">
                  {inquiry.buyer?.email && <a href={`mailto:${inquiry.buyer.email}`}><FiMail /> Buyer email</a>}
                  {inquiry.buyer?.phone && <a href={`tel:${inquiry.buyer.phone}`}><FiPhone /> Buyer phone</a>}
                  {inquiry.seller?.email && <a href={`mailto:${inquiry.seller.email}`}><FiMail /> Seller email</a>}
                  {inquiry.seller?.phone && <a href={`tel:${inquiry.seller.phone}`}><FiPhone /> Seller phone</a>}
                </div>

                {sellerView && status === "pending" && inquiry.bike?.status === "available" && inquiry.bike?.isAvailable !== false && <div className="deal-action-stack"><button className="deal-btn deal-btn-green full" disabled={!!busy} onClick={() => action("accept")}><FiCheck /> Accept inquiry</button><button className="deal-btn deal-btn-danger full" disabled={!!busy} onClick={() => action("reject")}><FiX /> Reject inquiry</button></div>}
                {buyerView && status === "accepted" && inquiry.bike?.status === "available" && inquiry.bike?.isAvailable !== false && <button className="deal-btn deal-btn-dark full" disabled={!!busy} onClick={() => action("convert")}><FiShoppingBag /> Proceed to purchase <FiChevronRight /></button>}
                {buyerView && status === "accepted" && inquiry.bike?.status === "sold" && <p className="deal-muted">This listing has been sold. The purchase action is no longer available.</p>}
                {buyerView && status === "accepted" && <Link className="deal-btn deal-btn-light full" to={`/bikes/${inquiry.bike?._id}`}>Back to bike</Link>}
              </aside>
            </div>

            <section className="deal-panel inquiry-chat-panel">
              <div className="inquiry-chat-heading">
                <div>
                  <h2><FiMessageCircle /> Conversation</h2>
                  <p>Messages stay attached to this bike inquiry.</p>
                </div>
                <span>{inquiry.messages?.length || 0} messages</span>
              </div>
              <div className="inquiry-chat-messages" aria-live="polite">
                {(inquiry.messages || []).length === 0 && (
                  <p className="deal-muted">No messages yet. Send a message to start the conversation.</p>
                )}
                {(inquiry.messages || []).map((message, index) => {
                  const mine = userId(message.sender) === userId(user);
                  return (
                    <article key={message._id || `${message.createdAt}-${index}`} className={`inquiry-chat-message ${mine ? "mine" : "theirs"}`}>
                      <div className="inquiry-chat-message-meta">
                        <strong>{mine ? "You" : (message.sender?.name || "Participant")}</strong>
                        <time dateTime={message.createdAt}>{dateTime(message.createdAt)}</time>
                      </div>
                      <p>{message.text}</p>
                    </article>
                  );
                })}
              </div>
              {!['rejected', 'expired'].includes(status) ? (
                <form className="inquiry-chat-composer" onSubmit={submitMessage}>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={messageDraft}
                    onChange={(event) => setMessageDraft(event.target.value)}
                    placeholder={sellerView ? "Reply to the buyer…" : "Message the seller…"}
                    aria-label="Write a message"
                  />
                  <button className="deal-btn deal-btn-dark" type="submit" disabled={messageBusy || !messageDraft.trim()}>
                    <FiSend /> {messageBusy ? "Sending…" : "Send message"}
                  </button>
                </form>
              ) : (
                <p className="deal-muted inquiry-chat-closed">This inquiry is closed. The conversation history remains available.</p>
              )}
            </section>
          </>
        )}
      </main>
    </Layout>
  );
}
