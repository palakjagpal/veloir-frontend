import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheck, FiClock, FiMail, FiMessageCircle, FiPhone, FiRepeat, FiSend, FiX } from "react-icons/fi";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { useAuth } from "../../context/AuthContext";
import { useDialog } from "../../components/DialogProvider";
import {
  getTrade, acceptTrade, rejectTrade, counterTrade, cancelTrade,
  sendTradeMessage, approveTradeCompletion,
} from "../../services/dealsService";
import { BikeMini, ErrorState, LoadingState, PageHeader, PersonRow, StatusBadge } from "./DealUI";
import TradeStatusBadge from "../../components/TradeStatusBadge";
import { dateTime, userId, tradeBadgeFor } from "./dealHelpers";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const cashLabel = (amount) => {
  const value = Number(amount || 0);
  if (!value) return "No cash adjustment";
  return value > 0
    ? `Requester pays owner ${Math.abs(value).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })}`
    : `Owner pays requester ${Math.abs(value).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })}`;
};

export default function TradeDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { promptDialog } = useDialog();
  const [trade, setTrade] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [counterMessage, setCounterMessage] = useState("");
  const [counterAdjustment, setCounterAdjustment] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getTrade(id);
      setTrade(response.data);
      const latestCounter = response.data?.counterOffers?.[response.data.counterOffers.length - 1];
      const currentAdjustment = latestCounter?.status === "pending"
        ? latestCounter.cashAdjustment
        : response.data?.cashAdjustment;
      setCounterAdjustment(String(currentAdjustment ?? 0));
    } catch (err) {
      setError(err.message || "Unable to load this trade request.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const isRequester = trade && userId(trade.requester) === userId(user);
  const isOwner = trade && userId(trade.owner) === userId(user);
  const lastCounter = trade?.counterOffers?.[trade.counterOffers.length - 1];
  const lastCounterByMe = lastCounter && userId(lastCounter.madeBy) === userId(user);
  const canRespond = trade && (
    (trade.status === "pending" && isOwner) ||
    (trade.status === "countered" && lastCounter?.status === "pending" && !lastCounterByMe)
  );
  const canCancel = trade && isRequester &&
    ["pending", "countered"].includes(trade.status) &&
    Date.now() - new Date(trade.createdAt).getTime() <= SIX_HOURS_MS;
  const approvalField = isRequester ? "requesterAt" : "ownerAt";
  const hasApprovedCompletion = Boolean(trade?.completionApprovals?.[approvalField]);

  const doAction = async (type) => {
    setBusy(type);
    try {
      if (type === "accept") {
        await acceptTrade(id);
        toast.success("Trade accepted. Contact details are now available to both participants.");
      } else if (type === "reject") {
        const reason = await promptDialog({
          title: "Reject trade request",
          message: "Add an optional reason for the other participant:",
          defaultValue: "",
          confirmLabel: "Reject trade",
          tone: "danger",
        });
        if (reason === null) return;
        await rejectTrade(id, reason);
        toast.success("Trade request rejected.");
      } else if (type === "cancel") {
        const reason = await promptDialog({
          title: "Cancel trade request",
          message: "A cancellation reason is required:",
          defaultValue: "",
          confirmLabel: "Cancel trade",
          tone: "danger",
        });
        if (reason === null) return;
        if (reason.trim().length < 5) {
          toast.error("Please enter a reason of at least 5 characters.");
          return;
        }
        await cancelTrade(id, reason.trim());
        toast.success("Trade request cancelled.");
      } else if (type === "counter") {
        const amount = Number(counterAdjustment);
        if (!Number.isFinite(amount)) {
          toast.error("Enter a valid cash adjustment.");
          return;
        }
        const latestCounter = trade?.counterOffers?.[trade.counterOffers.length - 1];
        const currentAdjustment = Number(
          latestCounter?.status === "pending"
            ? latestCounter.cashAdjustment
            : trade?.cashAdjustment || 0
        );
        if (!counterMessage.trim() && amount === currentAdjustment) {
          toast.error("Add a message or change the cash adjustment.");
          return;
        }
        await counterTrade(id, { cashAdjustment: amount, message: counterMessage.trim() });
        setCounterMessage("");
        toast.success("Counter offer sent.");
      } else if (type === "complete") {
        await approveTradeCompletion(id);
        toast.success("Your completion approval was saved.");
      } else if (type === "message") {
        if (!message.trim()) return;
        await sendTradeMessage(id, message.trim());
        setMessage("");
        toast.success("Message sent.");
      }
      await load();
    } catch (err) {
      toast.error(err.message || "Trade action failed.");
    } finally {
      setBusy("");
    }
  };

  const approvalSummary = useMemo(() => {
    const approvals = trade?.completionApprovals || {};
    return {
      requester: Boolean(approvals.requesterAt),
      owner: Boolean(approvals.ownerAt),
    };
  }, [trade]);

  return (
    <Layout>
      <main className="deal-page wrap">
        <div className="deal-page-topspace" />
        {loading && <LoadingState />}
        {!loading && error && <ErrorState message={error} retry={load} />}
        {!loading && !error && trade && (
          <>
            <Link to="/trades" className="deal-back"><FiArrowLeft /> Back to trades</Link>
            <PageHeader
              eyebrow="Trade request"
              title={trade.bike?.title || "Trade details"}
              description={`Created ${dateTime(trade.createdAt)} · ${isRequester ? "You requested this trade" : "You own the requested listing"}`}
              action={(() => {
                const badge = tradeBadgeFor(trade, userId(user));
                return (
                  <div className="trade-header-badges">
                    {badge && <TradeStatusBadge {...badge} />}
                    <StatusBadge status={trade.status} />
                  </div>
                );
              })()}
            />

            <div className="trade-comparison-grid">
              <section className="deal-panel">
                <div className="section-heading"><h2>Your exchange</h2><span><FiRepeat /> Bike for bike</span></div>
                <div className="trade-comparison-bikes">
                  <div><small>{isRequester ? "Your offered bike" : "Requester’s bike"}</small><BikeMini bike={trade.offeredBike} /></div>
                  <div className="trade-comparison-arrow"><FiRepeat /></div>
                  <div><small>{isRequester ? "Requested bike" : "Your bike listing"}</small><BikeMini bike={trade.bike} /></div>
                </div>
                <div className="deal-response">
                  <strong>Cash adjustment</strong>
                  <p>{cashLabel(trade.cashAdjustment)}</p>
                  {trade.message && <><strong>Request message</strong><p>{trade.message}</p></>}
                </div>

                <div className="counter-history">
                  <div className="section-heading"><h2>Counter offers</h2><span>{trade.counterOffers?.length || 0} offers</span></div>
                  {trade.counterOffers?.length ? trade.counterOffers.map((counter, index) => (
                    <div className="counter-row" key={`${counter.createdAt}-${index}`}>
                      <div><strong>{cashLabel(counter.cashAdjustment)}</strong><p>{counter.message || "No message added."}</p><small>{counter.madeBy?.name || "Participant"} · {dateTime(counter.createdAt)}</small></div>
                      <StatusBadge status={counter.status} />
                    </div>
                  )) : <p className="deal-muted">No counter offers yet.</p>}
                </div>

                <div className="trade-people">
                  <div><PersonRow label="Requester" person={trade.requester} /></div>
                  <div><PersonRow label="Listing owner" person={trade.owner} /></div>
                </div>
                {trade.status === "accepted" || trade.status === "completed" ? (
                  <div className="deal-response">
                    <strong>Contact each other</strong>
                    <p>The trade has been accepted. Contact the other participant to arrange inspection, handover and any agreed payment directly.</p>
                    {[{ label: "Requester", person: trade.requester }, { label: "Owner", person: trade.owner }].map(({ label, person }) => (
                      <div className="trade-contact-row" key={label}>
                        <b>{label}: {person?.name || "Participant"}</b>
                        {person?.email && <a href={`mailto:${person.email}`}><FiMail /> {person.email}</a>}
                        {person?.phone && <a href={`tel:${person.phone}`}><FiPhone /> {person.phone}</a>}
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>

              <aside className="deal-panel deal-panel-side">
                <div className="trade-action-stack">
                  {canRespond && (
                    <>
                      <button className="deal-btn deal-btn-green full" disabled={!!busy} onClick={() => doAction("accept")}><FiCheck /> Accept trade terms</button>
                      <button className="deal-btn deal-btn-danger full" disabled={!!busy} onClick={() => doAction("reject")}><FiX /> Reject request</button>
                    </>
                  )}
                  {canRespond && (
                    <div className="deal-form">
                      <div className="section-heading"><h3><FiRepeat /> Counter offer</h3></div>
                      <label>Cash adjustment (₹)
                        <input type="number" step="1" value={counterAdjustment} onChange={(event) => setCounterAdjustment(event.target.value)} />
                      </label>
                      <label>Message
                        <textarea rows={3} maxLength={1000} value={counterMessage} onChange={(event) => setCounterMessage(event.target.value)} placeholder="Suggest different terms…" />
                      </label>
                      <button className="deal-btn deal-btn-dark full" disabled={!!busy} onClick={() => doAction("counter")}>Send counter offer</button>
                    </div>
                  )}
                  {canCancel && <button className="deal-btn deal-btn-danger full" disabled={!!busy} onClick={() => doAction("cancel")}><FiX /> Cancel request (within 6 hours)</button>}
                  {trade.status === "accepted" && !hasApprovedCompletion && (
                    <button className="deal-btn deal-btn-green full" disabled={!!busy} onClick={() => doAction("complete")}><FiCheck /> Confirm trade completed</button>
                  )}
                  {trade.status === "accepted" && hasApprovedCompletion && <div className="deal-note-box"><FiClock /> You have confirmed completion. Waiting for the other participant.</div>}
                  {trade.status === "accepted" && <div className="trade-approval-state">
                    <span className={approvalSummary.requester ? "is-approved" : ""}>Requester {approvalSummary.requester ? "approved" : "pending"}</span>
                    <span className={approvalSummary.owner ? "is-approved" : ""}>Owner {approvalSummary.owner ? "approved" : "pending"}</span>
                  </div>}
                  {trade.status === "completed" && <div className="deal-note-box"><FiCheck /> Both participants confirmed. This trade is complete.</div>}
                  {trade.status === "cancelled" && trade.cancellationReason && <div className="deal-note-box"><FiX /> Cancellation reason: {trade.cancellationReason}</div>}
                  {trade.status === "rejected" && trade.rejectionReason && <div className="deal-note-box"><FiX /> Rejection reason: {trade.rejectionReason}</div>}
                </div>
              </aside>
            </div>

            {["pending", "countered", "accepted"].includes(trade.status) && (
              <section className="deal-panel trade-chat-panel">
                <div className="section-heading"><h2><FiMessageCircle /> Trade negotiation</h2><span>{trade.messages?.length || 0} messages</span></div>
                <div className="trade-chat-messages">
                  {(trade.messages || []).map((item, index) => (
                    <div className={`trade-chat-message ${userId(item.sentBy) === userId(user) ? "mine" : ""}`} key={`${item.createdAt}-${index}`}>
                      <b>{item.sentBy?.name || "Participant"}</b><p>{item.message}</p><small>{dateTime(item.createdAt)}</small>
                    </div>
                  ))}
                  {!trade.messages?.length && <p className="deal-muted">No messages yet. Use this conversation to discuss inspection, condition and handover arrangements.</p>}
                </div>
                <form className="trade-chat-form" onSubmit={(event) => { event.preventDefault(); doAction("message"); }}>
                  <textarea rows={2} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write a message to the other participant…" />
                  <button className="deal-btn deal-btn-dark" type="submit" disabled={!!busy || !message.trim()}><FiSend /> Send message</button>
                </form>
              </section>
            )}
          </>
        )}
      </main>
    </Layout>
  );
}
