import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiCreditCard,
  FiMail,
  FiMapPin,
  FiPhone,
  FiRefreshCw,
  FiTruck,
} from "react-icons/fi";
import toast from "react-hot-toast";
import Layout from "../../components/Layout";
import {
  getPurchase,
  updatePayment,
  updatePurchaseStatus,
} from "../../services/dealsService";
import {
  BikeMini,
  ErrorState,
  LoadingState,
  PageHeader,
  PersonRow,
  StatusBadge,
} from "./DealUI";
import { dateTime, money, userId } from "./dealHelpers";
import { useAuth } from "../../context/AuthContext";
import { useDialog } from "../../components/DialogProvider";

// Payment status (pending / completed) is set only by the seller through the payment
// form below, so it is not offered as a manual status change here.
const transitionMap = {
  pending: ["cancelled"],
  payment_pending: ["cancelled"],
  payment_completed: ["completed", "cancelled"],
  disputed: ["completed", "cancelled"],
};

export default function PurchaseDetailPage() {
  const { promptDialog } = useDialog();
  const { id } = useParams();
  const { user } = useAuth();
  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [payment, setPayment] = useState({
    method: "upi",
    transactionId: "",
    paymentAmount: "",
  });
  const [statusNotes, setStatusNotes] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setPurchase((await getPurchase(id)).data);
    } catch (err) {
      setError(err.message || "Unable to load purchase.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [id]);

  const buyerView = purchase && userId(purchase.buyer) === userId(user);
  const sellerView = purchase && userId(purchase.seller) === userId(user);
  const paymentDone =
    purchase &&
    ["completed", "success"].includes(purchase.paymentDetails?.paymentStatus) &&
    ["payment_completed", "completed"].includes(
      purchase.status,
    );
  const nextStatuses = useMemo(
    () =>
      (transitionMap[purchase?.status] || []).filter(
        (next) => next !== "completed" || sellerView,
      ),
    [purchase?.status, sellerView],
  );

  const submitPayment = async (paymentStatus) => {
    setBusy("payment");
    try {
      await updatePayment(id, {
        ...payment,
        paymentAmount: Number(payment.paymentAmount || purchase.finalPrice),
        paymentStatus,
      });
      toast.success(
        paymentStatus === "completed"
          ? "Payment marked completed."
          : "Payment marked pending.",
      );
      await load();
    } catch (err) {
      toast.error(err.message || "Unable to update payment.");
    } finally {
      setBusy("");
    }
  };

  const changeStatus = async (status) => {
    const notes =
      status === "cancelled"
        ? await promptDialog({
            title: "Cancel purchase",
            message: "Cancellation reason:",
            defaultValue: "",
            confirmLabel: "Cancel purchase",
            tone: "danger",
          })
        : statusNotes;
    if (status === "cancelled" && notes === null) return;
    setBusy(`status:${status}`);
    try {
      await updatePurchaseStatus(id, status, notes || "");
      toast.success(`Purchase moved to ${status.replaceAll("_", " ")}.`);
      setStatusNotes("");
      await load();
    } catch (err) {
      toast.error(err.message || "Unable to update purchase status.");
    } finally {
      setBusy("");
    }
  };

  return (
    <Layout>
      <main className="deal-page wrap">
        <div className="deal-page-topspace" />
        {loading && <LoadingState />}
        {!loading && error && <ErrorState message={error} retry={load} />}
        {!loading && !error && purchase && (
          <>
            <Link to="/purchases" className="deal-back">
              <FiArrowLeft /> Back to purchases
            </Link>
            <PageHeader
              eyebrow="Purchase details"
              title={purchase.bike?.title || "Purchase"}
              description={`Created ${dateTime(purchase.createdAt)}`}
              action={<StatusBadge status={purchase.status} />}
            />
            <div className="deal-detail-grid">
              <section className="deal-panel">
                <BikeMini bike={purchase.bike} />
                <div className="deal-offer-summary">
                  <div>
                    <span>Final price</span>
                    <strong>{money(purchase.finalPrice)}</strong>
                  </div>
                  <div>
                    <span>Listed price</span>
                    <strong>{money(purchase.originalListedPrice)}</strong>
                  </div>
                  <div>
                    <span>Savings</span>
                    <strong>
                      {money(
                        (purchase.originalListedPrice || 0) -
                          (purchase.finalPrice || 0),
                      )}
                    </strong>
                  </div>
                </div>
                <h2>People</h2>
                <div className="deal-people">
                  <PersonRow label="Buyer" person={purchase.buyer} />
                  <PersonRow label="Seller" person={purchase.seller} />
                </div>
                <div className="deal-timeline">
                  <Timeline
                    label="Purchase created"
                    date={purchase.createdAt}
                    done
                  />
                  <Timeline
                    label="Payment completed"
                    date={purchase.paymentDetails?.paymentDate}
                    done={
                      ["payment_completed", "completed"].includes(
                        purchase.status,
                      )
                    }
                  />
                  <Timeline
                    label="Completed"
                    date={purchase.completedAt}
                    done={purchase.status === "completed"}
                  />
                </div>
              </section>
              <aside className="deal-panel deal-panel-side">
                {!["cancelled", "disputed"].includes(purchase.status) && (
                <div className="deal-form">
                  <div className="section-heading">
                    <h3>
                      <FiCreditCard /> Payment
                    </h3>
                    <StatusBadge
                      status={
                        paymentDone ? "payment_completed" : "payment_pending"
                      }
                    />
                  </div>
                  <small className="deal-note">
                    Payment is made directly between buyer and seller. Nothing
                    is paid through Veloir.
                  </small>
                </div>
                )}
                {buyerView &&
                  ["pending", "payment_pending"].includes(purchase.status) && (
                    <div className="deal-form">
                      <div className="section-heading">
                        <h3>
                          <FiPhone /> Contact the seller to pay
                        </h3>
                      </div>
                      <p className="deal-note">
                        Agree the payment of{" "}
                        <strong>{money(purchase.finalPrice)}</strong> with{" "}
                        {purchase.seller?.name || "the seller"}. Once they
                        receive it, they will mark the payment as completed here
                        and the seller will hand the bike over to you.
                      </p>
                      {purchase.seller?.phone && (
                        <a
                          className="deal-btn deal-btn-light full"
                          href={`tel:${purchase.seller.phone}`}
                        >
                          <FiPhone /> {purchase.seller.phone}
                        </a>
                      )}
                      {purchase.seller?.email && (
                        <a
                          className="deal-btn deal-btn-light full"
                          href={`mailto:${purchase.seller.email}`}
                        >
                          <FiMail /> {purchase.seller.email}
                        </a>
                      )}
                    </div>
                  )}
                {sellerView &&
                  ["pending", "payment_pending", "payment_completed"].includes(
                    purchase.status,
                  ) && (
                    <div className="deal-form">
                      <div className="section-heading">
                        <h3>
                          <FiCheckCircle /> Update payment status
                        </h3>
                      </div>
                      <p className="deal-note">
                        The buyer will contact you. Mark the payment as
                        completed only after you have received it.
                      </p>
                      {purchase.buyer?.phone && (
                        <a
                          className="deal-btn deal-btn-light full"
                          href={`tel:${purchase.buyer.phone}`}
                        >
                          <FiPhone /> {purchase.buyer.phone}
                        </a>
                      )}
                      <select
                        value={payment.method}
                        onChange={(e) =>
                          setPayment((p) => ({ ...p, method: e.target.value }))
                        }
                      >
                        <option value="upi">UPI</option>
                        <option value="card">Card</option>
                        <option value="netbanking">Net banking</option>
                        <option value="cash">Cash</option>
                        <option value="bank_transfer">Bank transfer</option>
                        <option value="other">Other</option>
                      </select>
                      <input
                        placeholder="Reference / transaction ID (optional)"
                        value={payment.transactionId}
                        onChange={(e) =>
                          setPayment((p) => ({
                            ...p,
                            transactionId: e.target.value,
                          }))
                        }
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder={`Amount received (default ${purchase.finalPrice})`}
                        value={payment.paymentAmount}
                        onChange={(e) =>
                          setPayment((p) => ({
                            ...p,
                            paymentAmount: e.target.value,
                          }))
                        }
                      />
                      {purchase.status !== "payment_completed" && (
                        <button
                          className="deal-btn deal-btn-green full"
                          disabled={busy === "payment"}
                          onClick={() => submitPayment("completed")}
                        >
                          <FiCheckCircle /> Mark payment completed
                        </button>
                      )}
                      {purchase.status !== "payment_pending" && (
                        <button
                          className="deal-btn deal-btn-light full"
                          disabled={busy === "payment"}
                          onClick={() => submitPayment("pending")}
                        >
                          Mark payment pending
                        </button>
                      )}
                    </div>
                  )}
                {nextStatuses.length > 0 && (
                  <div className="deal-form">
                    <div className="section-heading">
                      <h3>
                        <FiRefreshCw /> Purchase status
                      </h3>
                    </div>
                    {sellerView && nextStatuses.includes("completed") && (
                      <p className="deal-note">
                        Confirm the purchase only after the sale is finalized
                        and the bike has been handed over. This confirmation
                        marks the listing as sold and removes it from available
                        listings.
                      </p>
                    )}
                    {nextStatuses.map((next) => (
                      <button
                        key={next}
                        className={`deal-btn full ${next === "cancelled" ? "deal-btn-danger" : "deal-btn-light"}`}
                        disabled={busy === `status:${next}`}
                        onClick={() => changeStatus(next)}
                      >
                        {next === "completed"
                          ? "Confirm purchase completed"
                          : next
                              .replaceAll("_", " ")
                              .replace(/\b\w/g, (c) => c.toUpperCase())}
                      </button>
                    ))}
                    <textarea
                      maxLength={500}
                      placeholder="Optional status notes"
                      value={statusNotes}
                      onChange={(e) => setStatusNotes(e.target.value)}
                    />
                  </div>
                )}
                {purchase.deliveryDetails && (
                  <div className="deal-form">
                    <div className="section-heading">
                      <h3>
                        <FiTruck /> Delivery
                      </h3>
                    </div>
                    <p>
                      <FiMapPin />{" "}
                      {purchase.deliveryDetails.address ||
                        "Pickup / delivery details not set"}
                    </p>
                    <p>
                      {purchase.deliveryDetails.city}
                      {purchase.deliveryDetails.state
                        ? `, ${purchase.deliveryDetails.state}`
                        : ""}{" "}
                      {purchase.deliveryDetails.pincode || ""}
                    </p>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
function Timeline({ label, date, done }) {
  return (
    <div className={`timeline-item ${done ? "done" : ""}`}>
      <div className="timeline-dot" />{" "}
      <div>
        <strong>{label}</strong>
        <span>{date ? dateTime(date) : "Not reached"}</span>
      </div>
    </div>
  );
}
