const STATUS = {
  requested: { label: "Trade requested", className: "trade-requested" },
  in_progress: { label: "Trade in progress", className: "trade-in-progress" },
  traded: { label: "Trade confirmed", className: "trade-completed" },
};

// `incoming` highlights the owner's view: another user has requested a trade
// and the request is waiting for a response.
const INCOMING = { label: "New trade request", className: "trade-incoming" };

export default function TradeStatusBadge({ status, incoming = false, className = "" }) {
  const item = incoming && status === "requested" ? INCOMING : STATUS[status];
  if (!item) return null;
  return (
    <span className={`bike-trade-badge ${item.className} ${className}`.trim()}>
      {incoming && status === "requested" && <i className="trade-badge-dot" aria-hidden="true" />}
      {item.label}
    </span>
  );
}
