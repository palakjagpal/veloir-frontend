import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bike,
  CalendarRange,
  CheckCircle2,
  Download,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, formatPrice } from "../lib/api";

const PERIODS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "12m", label: "Last 12 months" },
  { value: "all", label: "All time" },
];

const CHART_COLORS = ["#0b3440", "#4b8d7d", "#8bbfae", "#d4a66a", "#d47b68", "#8c91b5", "#a9b6b0"];
const TOOLTIP_STYLE = {
  border: "1px solid #e3ebe4",
  borderRadius: 12,
  fontSize: 12,
  boxShadow: "0 12px 30px rgba(9,37,50,.08)",
};

const number = (value) => new Intl.NumberFormat("en-IN").format(Number(value || 0));
const money = (value) => formatPrice(Number(value || 0));
const titleCase = (value = "") => String(value).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const percentWidth = (value, max) => `${max > 0 ? Math.max(4, (Number(value || 0) / max) * 100) : 0}%`;

function downloadCsv(data) {
  const rows = [];
  const addSection = (name, entries) => {
    rows.push([name, "Metric", "Value"]);
    entries.forEach(([label, value]) => rows.push([name, label, value ?? 0]));
    rows.push([]);
  };
  addSection("Summary", Object.entries(data.summary || {}).map(([key, value]) => [titleCase(key), value]));
  Object.entries(data.breakdowns || {}).forEach(([key, values]) => {
    if (Array.isArray(values)) addSection(titleCase(key), values.map((item) => [titleCase(item.name), item.value]));
  });
  addSection("Activity trend", (data.trend || []).map((item) => [item.date, `Users ${item.users} | Listings ${item.listings} | Purchases ${item.purchases} | Rentals ${item.rentals}`]));
  addSection("Top viewed listings", (data.topViewed || []).map((item) => [item.title || `${item.brand || "Bike"} ${item.model || ""}`, item.views]));
  addSection("Review rating trend", (data.reviewTrend || []).map((item) => [item.date, `Average ${item.averageRating}/5 | Reviews ${item.reviewCount} | Good ${item.good} | Partial ${item.partial} | Bad ${item.bad}`]));
  addSection("Highest rated bikes", (data.topRatedBikes || []).map((item) => [item.title, `${item.averageRating}/5 (${item.reviewCount} reviews)`]));
  addSection("Lowest rated bikes", (data.lowestRatedBikes || []).map((item) => [item.title, `${item.averageRating}/5 (${item.reviewCount} reviews)`]));

  const csv = rows.map((row) => row.map((cell) => {
    const value = String(cell ?? "");
    return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(",")).join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `veloir-admin-report-${data.period || "30d"}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function MetricCard({ icon: Icon, label, value, detail, tone = "mint" }) {
  const tones = {
    mint: "bg-[#edf6f1] text-[#3d7b68]",
    navy: "bg-[#eaf0f2] text-[#315d6b]",
    gold: "bg-[#fbf4e8] text-[#9a7137]",
    rose: "bg-[#fff0ed] text-[#b85643]",
  };
  return (
    <div className="rounded-2xl border border-[#e5ece6] bg-white p-4 shadow-[0_5px_18px_rgba(9,37,50,.035)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[.09em] text-[#82918b]">{label}</p>
          <p className="mt-2 break-words text-[25px] font-extrabold leading-none tracking-tight text-[#092532] sm:text-[28px]">{value}</p>
          {detail ? <p className="mt-2 text-xs leading-5 text-[#81908a]">{detail}</p> : null}
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone] || tones.mint}`}>
          <Icon size={19} />
        </span>
      </div>
    </div>
  );
}

function SectionCard({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-[#e5ece6] bg-white p-4 shadow-[0_5px_18px_rgba(9,37,50,.035)] sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-extrabold text-[#153c45]">{title}</h2>
          {subtitle ? <p className="mt-1 text-xs leading-5 text-[#81908a]">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyChart({ message = "No records found for this period." }) {
  return <div className="grid h-[210px] place-items-center rounded-xl border border-dashed border-[#e2eae4] bg-[#fbfdfb] px-4 text-center text-xs text-[#8b9993]">{message}</div>;
}

function StatusChart({ title, subtitle, items, color = "#4b8d7d" }) {
  const rows = (items || []).filter((item) => Number(item.value) >= 0);
  const total = rows.reduce((sum, item) => sum + Number(item.value || 0), 0);
  const chartRows = rows.filter((item) => item.value > 0);
  return (
    <SectionCard title={title} subtitle={subtitle}>
      {total === 0 ? <EmptyChart /> : (
        <>
          <div className="h-[205px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 8 }}>
                <CartesianGrid stroke="#edf2ee" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: "#8a9991" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={102} tickFormatter={titleCase} tick={{ fontSize: 10, fill: "#667a72" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [number(value), "Records"]} labelFormatter={titleCase} />
                <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#edf2ee] pt-3 text-xs">
            <span className="text-[#82918b]">Total records</span>
            <strong className="text-[#153c45]">{number(total)}</strong>
          </div>
        </>
      )}
    </SectionCard>
  );
}

function RankedList({ items, valueLabel = "Listings" }) {
  const max = Math.max(0, ...(items || []).map((item) => Number(item.value || 0)));
  if (!items?.length || max === 0) return <p className="py-8 text-center text-xs text-[#8b9993]">No data available for this period.</p>;
  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={`${item.name}-${index}`}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
            <span className="min-w-0 truncate font-semibold text-[#47635a]">{item.name || "Unspecified"}</span>
            <span className="shrink-0 font-bold tabular-nums text-[#153c45]">{number(item.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#edf2ee]">
            <div className="h-full rounded-full bg-[#5b9a86]" style={{ width: percentWidth(item.value, max) }} />
          </div>
          <span className="sr-only">{valueLabel}</span>
        </div>
      ))}
    </div>
  );
}

function RatedBikeList({ items, emptyMessage, accent = "good" }) {
  const ratingTone = accent === "bad"
    ? "bg-[#fff0ed] text-[#b85643]"
    : "bg-[#edf6f1] text-[#3d7b68]";

  if (!items?.length) {
    return <p className="py-8 text-center text-xs text-[#8b9993]">{emptyMessage || "No rated bikes found for this period."}</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.bikeId} className="flex items-center justify-between gap-3 rounded-xl border border-[#edf2ee] bg-[#fcfdfc] p-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-[#31534d]">{item.title || `${item.brand || "Bike"} ${item.model || ""}`}</p>
            <p className="mt-1 text-[10px] text-[#8a9991]">{number(item.reviewCount)} {item.reviewCount === 1 ? "review" : "reviews"}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold ${ratingTone}`}><Star size={12} /> {Number(item.averageRating || 0).toFixed(2)} / 5</span>
            <Link to={`/admin/listings/${item.bikeId}`} className="text-[10px] font-bold text-[#4b806f] hover:underline">View</Link>
          </div>
        </div>
      ))}
    </div>
  );
}

function QuickLink({ to, icon: Icon, title, description }) {
  return (
    <Link to={to} className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#e6ede7] bg-[#fcfdfc] p-3 transition hover:border-[#a9cdbd] hover:bg-[#f4faf6]">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#edf6f1] text-[#4a806f]"><Icon size={17} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-extrabold text-[#254b50]">{title}</span>
        <span className="mt-0.5 block truncate text-[10px] text-[#87958e]">{description}</span>
      </span>
      <ArrowRight size={14} className="shrink-0 text-[#9bad9f] transition group-hover:translate-x-0.5 group-hover:text-[#3d7b68]" />
    </Link>
  );
}

export default function AdminAnalyticsPage() {
  const [period, setPeriod] = useState("30d");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const loadReport = useCallback(async (signal, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await api(`/api/admin/analytics?period=${encodeURIComponent(period)}`, { signal });
      setReport(response?.data || null);
    } catch (loadError) {
      if (loadError?.name !== "AbortError") {
        setError(loadError?.message || "Unable to load analytics right now.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [period]);

  useEffect(() => {
    const controller = new AbortController();
    loadReport(controller.signal, reloadKey > 0);
    return () => controller.abort();
  }, [loadReport, reloadKey]);

  const summary = report?.summary || {};
  const breakdowns = report?.breakdowns || {};
  const trend = report?.trend || [];
  const topViewed = report?.topViewed || [];
  const reviewTrend = report?.reviewTrend || [];
  const topRatedBikes = report?.topRatedBikes || [];
  const lowestRatedBikes = report?.lowestRatedBikes || [];
  const dateLabel = useMemo(() => {
    if (period === "all") return "All recorded activity";
    const start = report?.range?.startAt ? new Date(report.range.startAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Selected period";
    const end = report?.range?.endAt ? new Date(report.range.endAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Today";
    return `${start} – ${end}`;
  }, [period, report?.range?.startAt, report?.range?.endAt]);

  const handleRefresh = () => setReloadKey((value) => value + 1);
  const handleExport = () => report && downloadCsv(report);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 pb-10 pt-7 text-[#092532] sm:px-6 xl:px-9">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#dce9df] bg-white px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.09em] text-[#52766a]">
            <BarChart3 size={13} /> Marketplace intelligence
          </div>
          <h1 className="text-[27px] font-extrabold leading-tight text-[#092532] sm:text-[34px]">Analytics & reporting</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#71817f]">A consolidated view of marketplace activity, listing performance, deal workflows, rentals, trades, reviews and compliance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 items-center gap-2 rounded-xl border border-[#e1eae3] bg-white px-3 text-xs font-semibold text-[#61776c]">
            <CalendarRange size={15} className="text-[#5a8d7c]" />
            <span className="sr-only">Report period</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)} className="max-w-[150px] border-0 bg-transparent pr-5 text-xs font-bold text-[#31534d] outline-none focus:ring-0">
              {PERIODS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <button type="button" onClick={handleExport} disabled={!report || loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#dce9df] bg-white px-3.5 text-xs font-bold text-[#315b51] transition hover:bg-[#f3f8f3] disabled:cursor-not-allowed disabled:opacity-50">
            <Download size={14} /> Export CSV
          </button>
          <button type="button" onClick={handleRefresh} disabled={refreshing || loading} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#092532] px-4 text-xs font-bold text-white transition hover:bg-[#174352] disabled:cursor-not-allowed disabled:opacity-60">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4ece5] bg-white px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-[#577168]"><Activity size={14} /> {dateLabel}</span>
        <span className="text-[#8a9991]">{report?.generatedAt ? `Updated ${new Date(report.generatedAt).toLocaleString("en-IN")}` : "Report data loads from your marketplace database"}</span>
      </div>

      {error ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#f2d2ca] bg-[#fff7f4] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3"><AlertTriangle size={19} className="mt-0.5 shrink-0 text-[#bd654f]" /><div><p className="text-sm font-extrabold text-[#8d4537]">Analytics could not be loaded</p><p className="mt-1 text-xs leading-5 text-[#9c6a5d]">{error}</p></div></div>
          <button type="button" onClick={handleRefresh} className="rounded-lg bg-[#092532] px-4 py-2 text-xs font-bold text-white">Try again</button>
        </div>
      ) : null}

      {loading && !report ? (
        <div className="grid min-h-[300px] place-items-center rounded-2xl border border-[#e5ece6] bg-white text-sm font-semibold text-[#789087]"><span className="inline-flex items-center gap-2"><RefreshCw size={16} className="animate-spin" /> Loading marketplace reports…</span></div>
      ) : report ? (
        <>
          <section>
            <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-[15px] font-extrabold text-[#153c45]">Marketplace snapshot & activity</h2><span className="text-[10px] font-semibold text-[#8a9991]">Inventory = current · Activity = selected period</span></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard icon={Users} label="Marketplace users" value={number(summary.totalUsers)} detail={`${number(summary.newUsers)} new in this period`} tone="navy" />
              <MetricCard icon={Bike} label="Bike listings" value={number(summary.totalBikes)} detail={`${number(summary.availableBikes)} currently published & available`} />
              <MetricCard icon={ShoppingBag} label="Completed purchases" value={number(summary.completedPurchases)} detail={`${number(summary.purchaseCount)} purchase records in period`} tone="gold" />
              <MetricCard icon={Wallet} label="Completed purchase value" value={money(summary.completedPurchaseValue)} detail="Recorded final prices; not platform revenue" tone="navy" />
              <MetricCard icon={CalendarRange} label="Rental bookings" value={number(summary.rentalCount)} detail={`${number(summary.completedRentals)} completed bookings`} />
              <MetricCard icon={Wallet} label="Recorded rental payments" value={money(summary.recordedRentalPayments)} detail={`${number(summary.rentalPaymentsCount)} payments marked completed`} tone="gold" />
              <MetricCard icon={ArrowRight} label="Completed trades" value={number(summary.completedTrades)} detail={`${number(summary.tradeCount)} trade requests in period`} tone="mint" />
              <MetricCard icon={Activity} label="Tracked bike views" value={number(summary.totalViews)} detail="Cumulative view counter across listings" tone="rose" />
            </div>
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
            <SectionCard title="Marketplace activity trend" subtitle={period === "all" ? "Monthly trend for the most recent 12 months; totals above cover all recorded history." : "New records created during the selected period."}>
              {trend.length === 0 ? <EmptyChart /> : (
                <div className="h-[285px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 2 }}>
                      <CartesianGrid stroke="#edf2ee" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8a9991" }} tickLine={false} axisLine={false} minTickGap={22} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#8a9991" }} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 12 }} />
                      <Line type="monotone" dataKey="users" name="New users" stroke="#0b3440" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="listings" name="New listings" stroke="#4b8d7d" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="purchases" name="Purchases" stroke="#d4a66a" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="rentals" name="Rental bookings" stroke="#d47b68" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>
            <SectionCard title="Listing portfolio" subtitle="Current listing types. A bike can appear in more than one type." action={<Link to="/admin/listings" className="text-[11px] font-bold text-[#4b806f] hover:underline">Manage listings</Link>}>
              <div className="h-[205px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={breakdowns.listingTypes || []} dataKey="value" nameKey="name" innerRadius={53} outerRadius={80} paddingAngle={3}>
                      {(breakdowns.listingTypes || []).map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index]} />)}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => number(value)} />
                    <Legend verticalAlign="bottom" height={30} wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#edf2ee] pt-3 text-center">
                <div><p className="text-lg font-extrabold text-[#153c45]">{number(summary.saleListings)}</p><p className="text-[10px] text-[#82918b]">For sale</p></div>
                <div><p className="text-lg font-extrabold text-[#153c45]">{number(summary.rentalListings)}</p><p className="text-[10px] text-[#82918b]">For rent</p></div>
                <div><p className="text-lg font-extrabold text-[#153c45]">{number(summary.tradeListings)}</p><p className="text-[10px] text-[#82918b]">For trade</p></div>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-[#edf2ee] pt-3 text-center">
                <div><p className="text-sm font-extrabold text-[#3d7b68]">{number(summary.availableBikes)}</p><p className="text-[9px] text-[#82918b]">Available</p></div>
                <div><p className="text-sm font-extrabold text-[#153c45]">{number(summary.soldBikes)}</p><p className="text-[9px] text-[#82918b]">Sold</p></div>
                <div><p className="text-sm font-extrabold text-[#153c45]">{number(summary.rentedBikes)}</p><p className="text-[9px] text-[#82918b]">Rented</p></div>
                <div><p className="text-sm font-extrabold text-[#9a7137]">{number(summary.featuredBikes)}</p><p className="text-[9px] text-[#82918b]">Featured</p></div>
              </div>
            </SectionCard>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <StatusChart title="Inquiries" subtitle="Buyer interest and seller response status" items={breakdowns.inquiriesByStatus} />
            <StatusChart title="Offers" subtitle="Negotiation and offer lifecycle" items={breakdowns.offersByStatus} color="#567f9a" />
            <StatusChart title="Purchases" subtitle="Purchase progress, completion and cancellation" items={breakdowns.purchasesByStatus} color="#b38c55" />
            <StatusChart title="Rental bookings" subtitle="Request, active, completed and cancelled booking states" items={breakdowns.rentalsByStatus} color="#4b8d7d" />
            <StatusChart title="Trade requests" subtitle="Trade proposals and completion states" items={breakdowns.tradesByStatus} color="#8a82a9" />
            <StatusChart title="Rental disputes" subtitle="Dispute review status across bookings" items={breakdowns.rentalDisputesByStatus} color="#c87967" />
          </section>

          <section className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-[15px] font-extrabold text-[#153c45]">Review & rating analytics</h2>
                <p className="mt-1 text-xs leading-5 text-[#81908a]">Review quality, star distribution and rating performance for {dateLabel.toLowerCase()}.</p>
              </div>
              <span className="text-[10px] font-semibold text-[#8a9991]">Good: 4–5★ · Partial: 3★ · Bad: 1–2★</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard icon={Star} label="Average rating" value={`${Number(summary.averageReviewRating || 0).toFixed(2)} / 5`} detail={`${number(summary.reviewCount)} reviews in this period`} tone="gold" />
              <MetricCard icon={CheckCircle2} label="Good reviews" value={number(summary.goodReviews)} detail={`${Number(summary.goodReviewPercentage || 0).toFixed(1)}% · 4–5 stars`} tone="mint" />
              <MetricCard icon={Activity} label="Partial reviews" value={number(summary.partialReviews)} detail={`${Number(summary.partialReviewPercentage || 0).toFixed(1)}% · 3 stars`} tone="navy" />
              <MetricCard icon={AlertTriangle} label="Bad reviews" value={number(summary.badReviews)} detail={`${Number(summary.badReviewPercentage || 0).toFixed(1)}% · 1–2 stars`} tone="rose" />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <StatusChart title="Review quality" subtitle="Good, partial and bad reviews grouped by star rating" items={breakdowns.reviewQuality} color="#4b8d7d" />
              <StatusChart title="Star rating distribution" subtitle="Number of 1, 2, 3, 4 and 5-star reviews" items={breakdowns.reviewRatings} color="#c49b55" />
            </div>

            <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr_1fr]">
              <SectionCard title="Average rating trend" subtitle="Average star rating and review volume over time">
                {reviewTrend.length ? (
                  <div className="h-[245px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={reviewTrend} margin={{ top: 8, right: 12, left: -12, bottom: 2 }}>
                        <CartesianGrid stroke="#edf2ee" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8a9991" }} tickLine={false} axisLine={false} minTickGap={22} />
                        <YAxis yAxisId="rating" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: "#8a9991" }} tickLine={false} axisLine={false} />
                        <YAxis yAxisId="volume" orientation="right" allowDecimals={false} tick={{ fontSize: 10, fill: "#8a9991" }} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [name === "Average rating" ? `${Number(value).toFixed(2)} / 5` : number(value), name]} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <Line yAxisId="rating" type="monotone" dataKey="averageRating" name="Average rating" stroke="#c49b55" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                        <Line yAxisId="volume" type="monotone" dataKey="reviewCount" name="Review count" stroke="#4b8d7d" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : <EmptyChart message="No review activity is available for this period." />}
              </SectionCard>
              <SectionCard title="Highest rated bikes" subtitle="Bikes with the strongest average rating in this period">
                <RatedBikeList items={topRatedBikes} accent="good" emptyMessage="No rated bikes found in this period." />
              </SectionCard>
              <SectionCard title="Needs attention" subtitle="Bikes with the lowest average rating in this period">
                <RatedBikeList items={lowestRatedBikes} accent="bad" emptyMessage="No low-rated bikes found in this period." />
              </SectionCard>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <SectionCard title="Listing approval" subtitle="Current moderation state for all bike listings">
              <div className="space-y-4">
                {[
                  ["Approved", summary.approvedBikes, "#4b8d7d"],
                  ["Pending review", summary.pendingBikes, "#d4a66a"],
                  ["Rejected", summary.rejectedBikes, "#d47b68"],
                ].map(([label, value, color]) => (
                  <div key={label}>
                    <div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold text-[#61766d]">{label}</span><strong className="text-[#153c45]">{number(value)}</strong></div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#edf2ee]"><div className="h-full rounded-full" style={{ width: percentWidth(value, summary.totalBikes), backgroundColor: color }} /></div>
                  </div>
                ))}
              </div>
              <Link to="/admin/listings" className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#4b806f] hover:underline">Open listing moderation <ArrowRight size={13} /></Link>
            </SectionCard>
            <SectionCard title="Manual document review" subtitle="RC and driving licence review records">
              <div className="grid grid-cols-3 gap-2">
                {[["Pending", summary.pendingManualReviews, "text-[#a27538] bg-[#fbf4e8]"], ["Verified", summary.verifiedManualReviews, "text-[#3d7b68] bg-[#edf6f1]"], ["Rejected", summary.rejectedManualReviews, "text-[#b85643] bg-[#fff0ed]"]].map(([label, value, tone]) => (
                  <div key={label} className={`rounded-xl p-3 ${tone}`}><p className="text-[10px] font-bold">{label}</p><p className="mt-2 text-xl font-extrabold">{number(value)}</p></div>
                ))}
              </div>
              <Link to="/admin/document-review" className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#4b806f] hover:underline">Open document reviews <ArrowRight size={13} /></Link>
            </SectionCard>
            <SectionCard title="Newsletter audience" subtitle="Subscriber growth and current audience">
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-[#f7faf7] p-3"><span className="text-xs font-semibold text-[#61766d]">Active newsletter subscribers</span><strong className="text-lg text-[#153c45]">{number(summary.activeNewsletterSubscribers)}</strong></div>
                <div className="flex items-center justify-between rounded-xl bg-[#f7faf7] p-3"><span className="text-xs font-semibold text-[#61766d]">All newsletter records</span><strong className="text-lg text-[#153c45]">{number(summary.totalNewsletterSubscribers)}</strong></div>
                <div className="flex items-center justify-between rounded-xl bg-[#f7faf7] p-3"><span className="text-xs font-semibold text-[#61766d]">New signups in period</span><strong className="text-lg text-[#153c45]">{number(summary.newsletterSignups)}</strong></div>
              </div>
            </SectionCard>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Top viewed bikes" subtitle="All-time accumulated views recorded on bike listings" action={<Link to="/admin/listings" className="text-[11px] font-bold text-[#4b806f] hover:underline">All listings</Link>}>
              {topViewed.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-xs">
                    <thead><tr className="border-b border-[#edf2ee] text-[10px] uppercase tracking-wide text-[#8a9991]"><th className="pb-3 font-bold">Bike</th><th className="pb-3 font-bold">Listing type</th><th className="pb-3 text-right font-bold">Views</th><th className="pb-3" /></tr></thead>
                    <tbody>{topViewed.map((bike) => {
                      const types = [bike.isForSale && "Sale", bike.isForRent && "Rent", bike.isForTrade && "Trade"].filter(Boolean).join(" · ") || "—";
                      return <tr key={bike._id} className="border-b border-[#f0f4f0] last:border-0"><td className="py-3 pr-3"><span className="block max-w-[230px] truncate font-bold text-[#31534d]">{bike.title || `${bike.brand || "Bike"} ${bike.model || ""}`}</span><span className="mt-0.5 block text-[10px] text-[#95a19b]">{bike.brand || ""} {bike.model || ""}</span></td><td className="py-3 pr-3 text-[#71847a]">{types}</td><td className="py-3 text-right font-extrabold tabular-nums text-[#153c45]">{number(bike.views)}</td><td className="py-3 pl-3 text-right"><Link to={`/admin/listings/${bike._id}`} className="font-bold text-[#4b806f] hover:underline">View</Link></td></tr>;
                    })}</tbody>
                  </table>
                </div>
              ) : <EmptyChart message="No tracked bike views are available yet." />}
            </SectionCard>
            <div className="grid gap-4 sm:grid-cols-2">
              <SectionCard title="Top brands" subtitle="Listings created in this report period"><RankedList items={report.topBrands} /></SectionCard>
              <SectionCard title="Popular categories" subtitle="Listings created in this report period"><RankedList items={report.topCategories} /></SectionCard>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="User roles" subtitle="Current non-admin account composition">
              <div className="h-[210px] w-full">
                {breakdowns.userRoles?.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={breakdowns.userRoles} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>{breakdowns.userRoles.map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Pie><Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => number(value)} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer> : <EmptyChart />}
              </div>
            </SectionCard>
            <SectionCard title="Rental payment & dispute snapshot" subtitle="Owner-recorded settlement information and current dispute queue">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#edf6f1] p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-[#66887b]">Recorded payments</p><p className="mt-2 text-xl font-extrabold text-[#285b4d]">{money(summary.recordedRentalPayments)}</p><p className="mt-1 text-[10px] text-[#78968a]">{number(summary.rentalPaymentsCount)} marked paid</p></div>
                <div className="rounded-xl bg-[#fff0ed] p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-[#a56f62]">Recorded refunds</p><p className="mt-2 text-xl font-extrabold text-[#9a5142]">{money(summary.recordedRentalRefunds)}</p><p className="mt-1 text-[10px] text-[#ab8278]">{number(summary.rentalRefundsCount)} refund records</p></div>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#edf2ee] p-3"><span className="inline-flex items-center gap-2 text-xs font-semibold text-[#667b71]"><ShieldCheck size={15} /> Open / under-review disputes</span><strong className="text-lg font-extrabold text-[#153c45]">{number(summary.openRentalDisputes)}</strong></div>
              <Link to="/admin/rentals/disputes" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#4b806f] hover:underline">Manage rental disputes <ArrowRight size={13} /></Link>
            </SectionCard>
          </section>

          <SectionCard title="Admin module shortcuts" subtitle="Open the management pages already available in your admin console">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              <QuickLink to="/admin/listings" icon={Bike} title="All bike listings" description="Moderate and inspect marketplace bikes" />
              <QuickLink to="/admin/listings/for-sale" icon={ShoppingBag} title="Selling listings" description="Review bikes listed for sale" />
              <QuickLink to="/admin/listings/for-rent" icon={CalendarRange} title="Rental listings" description="Review bikes listed for rent" />
              <QuickLink to="/admin/listings/for-trade" icon={Activity} title="Trading listings" description="Review bikes listed for trade" />
              <QuickLink to="/admin/featured-bikes" icon={Star} title="Featured bikes" description="Manage marketplace highlights" />
              <QuickLink to="/admin/document-review" icon={FileCheck2} title="Document reviews" description="Review manually submitted documents" />
              <QuickLink to="/admin/rentals/disputes" icon={ShieldCheck} title="Rental disputes" description="Review and resolve rental disputes" />
            </div>
          </SectionCard>

          <div className="flex flex-col gap-2 rounded-xl border border-[#e6ede7] bg-[#f8fbf8] px-4 py-3 text-[10px] leading-5 text-[#819089] sm:flex-row sm:items-start">
            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#5b927f]" />
            <p>Reporting notes: inventory, listing availability, moderation queues, user roles, views and open disputes are current snapshots. New-record activity follows the selected creation date range; purchase and trade completions use completion dates, rental completions use actual return dates, and rental payments use their recorded paid dates. Completed purchase value uses recorded final prices; rental payment totals use owner-marked completed payments and are not Veloir platform revenue. Bike listing types can overlap. Review quality is derived from stored star ratings only: good = 4–5, partial = 3 and bad = 1–2; written comments are not sentiment-classified. The trend for “All time” displays the latest 12 months for readability while its totals cover all records.</p>
          </div>
        </>
      ) : null}
    </div>
  );
}
