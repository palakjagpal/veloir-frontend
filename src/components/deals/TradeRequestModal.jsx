import { useEffect, useMemo, useState } from "react";
import { FiRepeat, FiX, FiInfo } from "react-icons/fi";
import toast from "react-hot-toast";
import { api } from "../../lib/api";
import { createTradeRequest } from "../../services/dealsService";

const normalize = (value) => String(value || "").trim().toLowerCase();
const conditionOptions = ["like new", "needs work", "excellent", "good", "fair", "new"];

function matchesOwnerPreferences(target, offered) {
  const preferences = target?.tradeDetails || {};
  const ignored = new Set(["any", "all", "no preference", "no preferences"]);
  const brands = (preferences.preferredBrands || []).map(normalize).filter((value) => value && !ignored.has(value));
  const categories = (preferences.preferredCategories || []).map(normalize).filter((value) => value && !ignored.has(value));
  let remainingConditionText = normalize(preferences.conditions);
  const conditionPrefs = [];
  for (const value of [...conditionOptions].sort((a, b) => b.length - a.length)) {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = new RegExp(`(^|[^a-z])${escaped}($|[^a-z])`, "i");
    if (expression.test(remainingConditionText)) {
      conditionPrefs.push(value);
      remainingConditionText = remainingConditionText.replace(expression, " ");
    }
  }
  if (!brands.length && !categories.length && !conditionPrefs.length) return false;
  if (brands.length && !brands.includes(normalize(offered.brand))) return false;
  if (categories.length && !categories.includes(normalize(offered.category))) return false;
  if (conditionPrefs.length && !conditionPrefs.includes(normalize(offered.condition))) return false;
  return true;
}

export default function TradeRequestModal({ bike, onClose, onSuccess }) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offeredBikeId, setOfferedBikeId] = useState("");
  const [cashAdjustment, setCashAdjustment] = useState("0");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let active = true;

    const loadListings = async () => {
      try {
        const response = await api("/api/bikes/my-listings?limit=100");
        const eligible = (response.data || []).filter((item) =>
          item._id !== bike?._id &&
          item.isApproved === true &&
          item.isAvailable !== false &&
          item.status === "available" &&
          !["requested", "in_progress", "traded"].includes(item.tradeStatus) &&
          matchesOwnerPreferences(bike, item)
        );
        if (active) {
          setListings(eligible);
          setOfferedBikeId(eligible[0]?._id || "");
        }
      } catch (error) {
        if (active) toast.error(error.message || "Unable to load your bike listings.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadListings();
    return () => {
      active = false;
      document.body.style.overflow = previousOverflow;
    };
  }, [bike?._id]);

  const preferenceText = useMemo(() => {
    const details = bike?.tradeDetails || {};
    return [
      ...(details.preferredBrands || []).map((value) => `Brand: ${value}`),
      ...(details.preferredCategories || []).map((value) => `Category: ${value}`),
      details.conditions ? `Condition: ${details.conditions}` : "",
    ].filter(Boolean).join(" · ");
  }, [bike]);

  const submit = async (event) => {
    event.preventDefault();
    if (!offeredBikeId) {
      toast.error("You need an approved, available bike listing that matches the owner's preferences.");
      return;
    }
    const adjustment = Number(cashAdjustment);
    if (!Number.isFinite(adjustment)) {
      toast.error("Enter a valid cash adjustment amount.");
      return;
    }

    setBusy(true);
    try {
      const response = await createTradeRequest(bike._id, {
        offeredBikeId,
        cashAdjustment: adjustment,
        message: message.trim(),
      });
      toast.success("Trade request sent. The owner has been notified by email.");
      onSuccess?.(response.data);
    } catch (error) {
      toast.error(error.message || "Unable to send your trade request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="deal-modal-backdrop" onMouseDown={onClose}>
      <div className="deal-modal deal-trade-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="deal-modal-head">
          <div>
            <p className="eyebrow">Trade marketplace</p>
            <h2>Request this trade</h2>
            <p>{bike?.title} · Owner's preferences must match your bike.</p>
          </div>
          <button type="button" className="deal-close" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </div>

        {preferenceText ? (
          <div className="deal-note-box"><FiInfo /> <span><strong>Owner is looking for:</strong> {preferenceText}</span></div>
        ) : (
          <div className="deal-note-box"><FiInfo /> <span>The owner has not set a brand, category or condition preference yet, so a matching trade cannot be requested.</span></div>
        )}

        {loading ? <div className="deal-state"><div className="deal-spinner" />Loading your listings…</div> : (
          listings.length ? (
            <form onSubmit={submit}>
              <label>
                Choose your bike to offer
                <select value={offeredBikeId} onChange={(event) => setOfferedBikeId(event.target.value)} required>
                  {listings.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.title || `${item.brand} ${item.model}`} · {item.brand} · {item.category} · {item.condition}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Cash adjustment (₹)
                <input type="number" step="1" value={cashAdjustment} onChange={(event) => setCashAdjustment(event.target.value)} />
                <small className="deal-note">Positive amount = you pay the owner extra. Negative amount = owner pays you.</small>
              </label>

              <label>
                Message to the owner
                <textarea rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Add details about your bike or the exchange…" />
              </label>

              <div className="deal-modal-actions">
                <button type="button" className="deal-btn deal-btn-light" onClick={onClose}>Cancel</button>
                <button type="submit" className="deal-btn deal-btn-dark" disabled={busy || !offeredBikeId}>
                  <FiRepeat /> {busy ? "Sending…" : "Send trade request"}
                </button>
              </div>
            </form>
          ) : (
            <div className="deal-state">
              <h3>No matching bike listing found</h3>
              <p>To request this trade, you must own an approved and available bike listing that matches the owner's brand, category and condition preferences. A bike you do not own or a listing already involved in a trade cannot be offered.</p>
              <button type="button" className="deal-btn deal-btn-dark" onClick={onClose}>Close</button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
