import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { FiInbox, FiCheck, FiX, FiEye } from "react-icons/fi";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import { acceptInquiry, getInquiries, rejectInquiry } from "../../services/dealsService";
import { EmptyState, ErrorState, LoadingState, Pager, PageHeader, StatusBadge, BikeMini, Deadline } from "./DealUI";
import { effectiveExpiryStatus, userId } from "./dealHelpers";
import { useDialog } from "../../components/DialogProvider";

const TABS = [
  { value: "", label: "All" },
  { value: "buyer", label: "As Buyer" },
  { value: "seller", label: "As Seller" },
];
const STATUSES = ["", "pending", "accepted", "rejected", "expired", "converted"];

export default function InquiriesPage() {
  const { promptDialog } = useDialog();
  const { user } = useAuth();
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await getInquiries({ role, status, page, limit: 10 });
      setResult(response);
    } catch (err) {
      setError(err.message || "Unable to load inquiries.");
      setResult(null);
    } finally { setLoading(false); }
  }, [role, status, page]);

  useEffect(() => { load(); }, [load]);

  const runAction = async (id, type) => {
    const promptText = type === "accept" ? "Optional response to the buyer:" : "Optional rejection reason:";
    const message = await promptDialog({
      title: type === "accept" ? "Accept inquiry" : "Reject inquiry",
      message: promptText,
      defaultValue: "",
      confirmLabel: type === "accept" ? "Accept inquiry" : "Reject inquiry",
      tone: type === "accept" ? "default" : "danger",
    });
    if (message === null) return;
    setBusy(`${type}:${id}`);
    try {
      if (type === "accept") await acceptInquiry(id, message);
      else await rejectInquiry(id, message);
      toast.success(type === "accept" ? "Inquiry accepted." : "Inquiry rejected.");
      load();
    } catch (err) {
      toast.error(err.message || "Action failed.");
    } finally { setBusy(""); }
  };

  return (
    <Layout>
      <main className="deal-page wrap">
        <div className="deal-page-topspace" />
        <PageHeader eyebrow="Your marketplace" title="Inquiries" description="See every buyer conversation involving your listings and every inquiry you have sent." />
        <div className="deal-tabs">
          {TABS.map((tab) => <button key={tab.value} className={role === tab.value ? "active" : ""} onClick={() => { setRole(tab.value); setPage(1); }}>{tab.label}</button>)}
        </div>
        <div className="deal-filters">
          <label>Status<select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>{STATUSES.map((s) => <option key={s} value={s}>{s ? s[0].toUpperCase()+s.slice(1) : "All statuses"}</option>)}</select></label>
          <Link className="deal-btn deal-btn-dark" to="/bikes"><FiInbox /> Browse bikes</Link>
        </div>

        {loading && <LoadingState />}
        {!loading && error && <ErrorState message={error} retry={load} />}
        {!loading && !error && !(result?.data || []).length && <EmptyState title="No inquiries yet" text="Your buyer and seller conversations will appear here." action={<Link className="deal-btn deal-btn-dark" to="/bikes">Explore bikes</Link>} />}
        {!loading && !error && !!(result?.data || []).length && (
          <div className="deal-list">
            {result.data.map((inquiry) => {
              const effective = effectiveExpiryStatus(inquiry.status, inquiry.expiresAt);
              const sellerCanAct = userId(inquiry.seller) === userId(user);
              return (
                <article className="deal-card" key={inquiry._id}>
                  <div className="deal-card-main">
                    <BikeMini bike={inquiry.bike} />
                    <div className="deal-card-info">
                      <div className="deal-card-title-row"><StatusBadge status={effective} /><Deadline expiresAt={inquiry.expiresAt} /></div>
                      <p className="deal-message">{inquiry.message}</p>
                      <div className="deal-data-grid">
                        <span>Purchase timeline <strong>{{ within_7_days: "Within 7 Days", "7_15_days": "7–15 Days", after_15_days: "After 15 Days", after_30_days: "After 30 Days", not_decided: "Not Decided" }[inquiry.purchaseTimeline] || "Not Decided"}</strong></span>
                        <span>Proposed price <strong>₹{Number(inquiry.proposedPrice || inquiry.bike?.price || 0).toLocaleString("en-IN")}</strong></span>
                        <span>Created <strong>{new Date(inquiry.createdAt).toLocaleDateString("en-IN")}</strong></span>
                      </div>
                    </div>
                  </div>
                  <div className="deal-card-actions">
                    <Link className="deal-icon-link" title={inquiry.unreadCount ? `${inquiry.unreadCount} unread message(s)` : "View inquiry"} to={`/inquiries/${inquiry._id}`}>
                      <FiEye />{inquiry.unreadCount > 0 && <span className="inquiry-unread-count">{inquiry.unreadCount}</span>}
                    </Link>
                    {sellerCanAct && effective === "pending" && inquiry.bike?.status === "available" && inquiry.bike?.isAvailable !== false && (
                      <>
                        <button className="deal-btn deal-btn-green" disabled={busy === `accept:${inquiry._id}`} onClick={() => runAction(inquiry._id, "accept")}><FiCheck /> Accept</button>
                        <button className="deal-btn deal-btn-danger" disabled={busy === `reject:${inquiry._id}`} onClick={() => runAction(inquiry._id, "reject")}><FiX /> Reject</button>
                      </>
                    )}
                    {sellerCanAct && effective === "pending" && (inquiry.bike?.status === "sold" || inquiry.bike?.isAvailable === false) && <span className="deal-muted">Listing unavailable — history only</span>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {!loading && !error && result?.pagination && <Pager pagination={result.pagination} onPage={setPage} />}
      </main>
    </Layout>
  );
}
