export const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export const dateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

export const dateOnly = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

export const userId = (u) => String(u?._id || u?.id || "");

export const imageUrl = (value) =>
  value || "/veloir-placeholder-bike.jpg";

export const displayName = (u) => u?.name || "Unknown user";

export const effectiveExpiryStatus = (status, expiresAt) => {
  if (["pending", "accepted", "countered"].includes(status) && expiresAt) {
    if (new Date(expiresAt).getTime() < Date.now()) return "expired";
  }
  return status;
};

// Maps a TradeRequest to the shared TradeStatusBadge props for the viewer:
// requested (incoming = another user is waiting on this viewer), in_progress
// (accepted, not yet confirmed by both) and traded (confirmed by both).
export const tradeBadgeFor = (trade, viewerId) => {
  if (!trade) return null;
  if (trade.status === "accepted") return { status: "in_progress", incoming: false };
  if (trade.status === "completed") return { status: "traded", incoming: false };
  if (["pending", "countered"].includes(trade.status)) {
    const last = trade.counterOffers?.[trade.counterOffers.length - 1];
    const awaitingViewer = trade.status === "pending"
      ? userId(trade.owner) === String(viewerId)
      : last?.status === "pending" && userId(last.madeBy) !== String(viewerId);
    return { status: "requested", incoming: Boolean(awaitingViewer) };
  }
  return null;
};

export const statusLabel = (status) =>
  String(status || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
