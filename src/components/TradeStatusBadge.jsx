const STATUS = {
  requested: { label: "Trade requested", className: "trade-requested" },
  in_progress: { label: "Trade in progress", className: "trade-in-progress" },
  traded: { label: "Traded", className: "trade-completed" },
};

export default function TradeStatusBadge({ status, className = "" }) {
  const item = STATUS[status];
  if (!item) return null;
  return (
    <span className={`bike-trade-badge ${item.className} ${className}`.trim()}>
      {item.label}
    </span>
  );
}
