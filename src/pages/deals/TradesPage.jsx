import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiRepeat } from "react-icons/fi";
import Layout from "../../components/Layout";
import { getTrades } from "../../services/dealsService";
import { LoadingState, ErrorState, EmptyState, Pager, PageHeader, StatusBadge, BikeMini } from "./DealUI";
import TradeStatusBadge from "../../components/TradeStatusBadge";
import { dateTime, userId, tradeBadgeFor } from "./dealHelpers";
import { useAuth } from "../../context/AuthContext";

const ROLES = [
  { value: "all", label: "All trades" },
  { value: "requester", label: "As requester" },
  { value: "owner", label: "As owner" },
];
const STATUSES = ["", "pending", "countered", "accepted", "rejected", "cancelled", "completed"];

export default function TradesPage() {
  const { user } = useAuth();
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setResult(await getTrades({ role, status, page, limit: 10 }));
    } catch (err) {
      setError(err.message || "Unable to load your trade requests.");
    } finally {
      setLoading(false);
    }
  }, [role, status, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <Layout>
      <main className="deal-page wrap">
        <div className="deal-page-topspace" />
        <PageHeader
          eyebrow="Trade management"
          title="Your trades"
          description="Manage trade requests, compare bikes, negotiate terms and confirm completed exchanges."
          action={<Link className="deal-btn deal-btn-dark" to="/deals"><FiArrowRight /> Deals hub</Link>}
        />
        <div className="deal-tabs">
          {ROLES.map((item) => (
            <button key={item.value} className={role === item.value ? "active" : ""} onClick={() => { setRole(item.value); setPage(1); }}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="deal-filters">
          <label>Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
              {STATUSES.map((item) => <option key={item} value={item}>{item ? item[0].toUpperCase() + item.slice(1).replace("_", " ") : "All statuses"}</option>)}
            </select>
          </label>
        </div>

        {loading && <LoadingState />}
        {!loading && error && <ErrorState message={error} retry={load} />}
        {!loading && !error && !(result?.data || []).length && (
          <EmptyState title="No trade requests yet" text="When you request a trade or someone responds to one of your trade listings, the conversation will appear here." action={<Link className="deal-btn deal-btn-dark" to="/bikes?type=trade"><FiRepeat /> Explore trade listings</Link>} />
        )}
        {!loading && !error && !!(result?.data || []).length && (
          <div className="deal-list">
            {result.data.map((trade) => {
              const isRequester = userId(trade.requester) === userId(user);
              const badge = tradeBadgeFor(trade, userId(user));
              return (
                <article className="deal-card trade-card" key={trade._id}>
                  <div className="trade-card-bikes">
                    <div className="trade-card-bike">
                      <span>{isRequester ? "Your bike offered" : "Requester offers"}</span>
                      <BikeMini bike={trade.offeredBike} />
                    </div>
                    <div className="trade-card-arrow"><FiRepeat /></div>
                    <div className="trade-card-bike">
                      <span>{isRequester ? "Bike requested" : "Your listing"}</span>
                      <BikeMini bike={trade.bike} />
                    </div>
                  </div>
                  <div className="trade-card-meta">
                    {badge && <TradeStatusBadge {...badge} />}
                    <StatusBadge status={trade.status} />
                    <small>{isRequester ? `Owner: ${trade.owner?.name || "Veloir user"}` : `Requester: ${trade.requester?.name || "Veloir user"}`}</small>
                    <small>Updated {dateTime(trade.updatedAt || trade.createdAt)}</small>
                    <Link className="deal-btn deal-btn-dark" to={`/trades/${trade._id}`}>Manage trade <FiArrowRight /></Link>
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
