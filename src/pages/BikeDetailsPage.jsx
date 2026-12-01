import { api, formatPrice, getImageUrl } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useWishlist } from "../hooks/useWishlist";
import AnimatedHeart from "../components/AnimatedHeart";
import { useEffect, useState } from "react";
import {
  Link,
  useParams,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  FiMapPin,
  FiCalendar,
  FiZap,
  FiActivity,
  FiShare2,
  FiFlag,
  FiMessageCircle,
  FiPhone,
  FiMail,
  FiStar,
  FiUser,
  FiCheckCircle,
  FiArrowLeft,
  FiDollarSign,
  FiShoppingCart,
  FiRepeat,
} from "react-icons/fi";

import Layout from "../components/Layout";
import { BikeCard } from "../components/BikeCard";
import BikePrice from "../components/BikePrice";

import SendInquiryModal from "../components/deals/SendInquiryModal";
import MakeOfferModal from "../components/deals/MakeOfferModal";
import TradeRequestModal from "../components/deals/TradeRequestModal";
import TradeStatusBadge from "../components/TradeStatusBadge";
import ChatModal from "../components/chat/ChatModal";

import { getUserId } from "../lib/inquiryUtils";
import { useDialog } from "../components/DialogProvider";
import toast from "react-hot-toast";

export default function BikeDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const { user } = useAuth();
  const { confirmDialog } = useDialog();
  const [soldBusy, setSoldBusy] = useState(false);

  const [showInquiry, setShowInquiry] =
    useState(false);

  const [showOffer, setShowOffer] =
    useState(false);

  const [showTrade, setShowTrade] =
    useState(false);

  const [showChat, setShowChat] = useState(false);

  const {
    isWishlisted,
    toggleWishlist,
  } = useWishlist();

  const [bike, setBike] =
    useState(null);

  const [similar, setSimilar] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [activeImage, setActiveImage] =
    useState(0);

  // Review form
  const [reviewRating, setReviewRating] =
    useState(5);

  const [reviewComment, setReviewComment] =
    useState("");

  const [reviewBusy, setReviewBusy] =
    useState(false);

  const [reviewMessage, setReviewMessage] =
    useState("");

  /*
   * =========================================================
   * LOAD BIKE
   * =========================================================
   */

  useEffect(() => {
    loadBike();

    // eslint-disable-next-line
  }, [id]);

  const loadBike = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        bikeRes,
        similarRes,
      ] = await Promise.all([
        api(`/api/bikes/${id}`),

        api(
          `/api/recommendations/similar/${id}?limit=3`
        ).catch(() => ({
          data: [],
        })),
      ]);

      setBike(
        bikeRes.data
      );

      setSimilar(
        similarRes.data || []
      );
    } catch (err) {
      setError(
        err.message ||
          "Failed to load bike details"
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * =========================================================
   * WISHLIST
   * =========================================================
   */

  const handleWishlistToggle = async () => {
    const result =
      await toggleWishlist(id);

    if (result.requiresAuth) {
      navigate("/login", {
        state: {
          from: location,
        },
      });
    }
  };

  /*
   * =========================================================
   * REVIEW
   * =========================================================
   */

  const submitReview = async (e) => {
    e.preventDefault();

    if (!user) {
      navigate("/login", {
        state: {
          from: location,
        },
      });

      return;
    }

    setReviewBusy(true);
    setReviewMessage("");

    try {
      await api(
        `/api/reviews/bike/${id}`,
        {
          method: "POST",
          body: JSON.stringify({
            rating: reviewRating,
            comment: reviewComment,
          }),
        }
      );

      setReviewComment("");
      setReviewRating(5);

      setReviewMessage(
        "Review submitted!"
      );

      await loadBike();
    } catch (err) {
      setReviewMessage(
        err.message ||
          "Failed to submit review"
      );
    } finally {
      setReviewBusy(false);
    }
  };

  /*
   * =========================================================
   * LOADING STATE
   * =========================================================
   */

  if (loading) {
    return (
      <Layout>
        <main className="bike-details wrap">
          <div className="details-loading">
            Loading bike details…
          </div>
        </main>
      </Layout>
    );
  }

  /*
   * =========================================================
   * ERROR STATE
   * =========================================================
   */

  if (error || !bike) {
    return (
      <Layout>
        <main className="bike-details wrap">
          <div className="empty">
            <p>
              {error ||
                "Bike not found"}
            </p>

            <button
              onClick={() =>
                navigate("/bikes")
              }
            >
              Back to listings
            </button>
          </div>
        </main>
      </Layout>
    );
  }

  /*
   * =========================================================
   * DERIVED DATA
   * =========================================================
   */

  const seller =
    bike.seller || {};

  const images = [
    bike.featuredImage,
    ...(bike.images || []),
  ].filter(Boolean);

  const uniqueImages = [
    ...new Set(images),
  ];

  const isOwnListing =
    !!user &&
    getUserId(user) ===
      String(
        seller._id || ""
      );

  const bikeCurrentlyRented = bike.status === "rented" || bike.rentalStatus === "rented";
  const bikeAvailable =
    bike.isAvailable !== false &&
    (
      !bike.status ||
      bike.status ===
        "available"
    );
  const incomingTradeRequest = isOwnListing && bike.tradeStatus === "requested" && (bike.tradeOffers?.length || 0) > 0;
  const tradeRequestLocked = ["requested", "in_progress", "traded"].includes(bike.tradeStatus);
  const tradeNotAvailable = ["in_progress", "traded"].includes(bike.tradeStatus);

  /*
   * Inquiry is available when:
   *
   * - user is not the seller
   * - bike is available
   */

  const canInquire =
    !isOwnListing &&
    bikeAvailable &&
    !tradeRequestLocked;

  /*
   * Offer is available only when:
   *
   * - listing is for sale
   * - bike is available
   * - user is not the seller
   */

  const canOffer =
    !isOwnListing &&
    bikeAvailable &&
    bike.isForSale !== false &&
    !tradeRequestLocked;

  /*
   * =========================================================
   * SEND INQUIRY
   * =========================================================
   */

  const handleSendInquiry = () => {
    if (!user) {
      navigate("/login", {
        state: {
          from: location,
        },
      });

      return;
    }

    if (!user.isPhoneVerified) {
      toast.error("Verify your mobile number before sending an inquiry.");
      navigate("/settings", { state: { openPhoneVerification: true, from: location } });
      return;
    }

    if (canInquire) {
      setShowInquiry(true);
    }
  };

  /*
   * =========================================================
   * MAKE OFFER
   * =========================================================
   */

  const handleMakeOffer = () => {
    if (!user) {
      navigate("/login", {
        state: {
          from: location,
        },
      });

      return;
    }

    if (canOffer) {
      setShowOffer(true);
    }
  };

  const handleTradeRequest = () => {
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (!isOwnListing && bikeAvailable && !tradeNotAvailable && bike.isForTrade) {
      setShowTrade(true);
    }
  };

  const handleOpenChat = () => {
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (isOwnListing) {
      toast.error("You cannot start a chat with yourself.");
      return;
    }
    setShowChat(true);
  };

  /*
   * =========================================================
   * TRANSACTION TYPES
   * =========================================================
   */

  const transactions = [];

  if (
    bike.status !== "sold" && bike.isForSale !== false
  ) {
    transactions.push({
      key: "buy",
      label: "For Sale",
    });
  }

  if (bike.status !== "sold" && bike.isForRent) {
    transactions.push({
      key: "rent",
      label: "For Rent",
    });
  }

  if (bike.status !== "sold" && bike.isForTrade) {
    transactions.push({
      key: "trade",
      label: "For Trade",
    });
  }

  /*
   * =========================================================
   * MAIN UI
   * =========================================================
   */

  return (
    <Layout>
      <main className="bike-details wrap">

        {/* =================================================
            BACK
        ================================================= */}

        <button
          className="back-link"
          onClick={() =>
            navigate(-1)
          }
        >
          <FiArrowLeft />
          Back
        </button>

        {/* =================================================
            MAIN BIKE SECTION
        ================================================= */}

        {bike.tradeStatus && bike.tradeStatus !== "none" && (
          <div className="bike-trade-status-panel">
            <TradeStatusBadge status={bike.tradeStatus} incoming={incomingTradeRequest} />
            <span>
              {incomingTradeRequest
                ? "Another user has requested a trade for this bike. Review it in Trade Management."
                : bike.tradeStatus === "requested"
                ? "A trade request is active for this bike. The owner can review requests in Trade Management."
                : bike.tradeStatus === "in_progress"
                  ? "This bike is reserved while both participants complete their trade."
                  : "This bike has been traded and is no longer available."}
            </span>
          </div>
        )}

        <div className="bike-details-grid">

          {/* =================================================
              GALLERY
          ================================================= */}

          <div className="bike-gallery">

            <div className="bike-gallery-main">

              <img
                src={getImageUrl(
                  uniqueImages[
                    activeImage
                  ]
                )}
                alt={
                  bike.title ||
                  `${bike.brand} ${bike.model}`
                }
              />

              {bike.isFeatured && (
                <span className="featured-badge">
                  Featured
                </span>
              )}

            </div>

            {uniqueImages.length >
              1 && (
              <div className="bike-gallery-thumbs">

                {uniqueImages.map(
                  (img, i) => (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() =>
                        setActiveImage(
                          i
                        )
                      }
                      className={
                        i ===
                        activeImage
                          ? "active"
                          : ""
                      }
                    >
                      <img
                        src={getImageUrl(
                          img
                        )}
                        alt={`${bike.title} ${
                          i + 1
                        }`}
                      />
                    </button>
                  )
                )}

              </div>
            )}

          </div>

          {/* =================================================
              PRIMARY INFO
          ================================================= */}

          <div className="bike-details-info">

            <p className="eyebrow">
              {bike.brand}
              {" · "}
              {bike.category}
            </p>

            <h1>
              {bike.title ||
                `${bike.brand} ${bike.model}`}
            </h1>

            {/* TRANSACTION / CONDITION / APPROVAL BADGES */}

            <div className="details-badges">

              {bike.status === "sold" && <span className="sold-status-badge">Sold</span>}

              {transactions.map(
                (transaction) => (
                  <span
                    key={
                      transaction.key
                    }
                    className={`txn-badge txn-${transaction.key}`}
                  >
                    {
                      transaction.label
                    }
                  </span>
                )
              )}

              {bike.rentalStatus && (
                <span className={`bike-rented-badge bike-rented-badge-inline bike-rental-status-${bike.rentalStatus}`}>
                  {bike.rentalStatus === "requested"
                    ? "Rental requested"
                    : bike.rentalStatus === "approved"
                      ? "Rental approved"
                      : "Currently rented"}
                </span>
              )}

              {bike.condition && (
                <span className="condition-badge">
                  {bike.condition}
                </span>
              )}

              {bike.isApproved && (
                <span className="approved-badge">
                  <FiCheckCircle />
                  Verified
                </span>
              )}

            </div>

            {/* =================================================
                PRICE
            ================================================= */}

            <div className="details-price">
              <BikePrice
                bike={bike}
                type={new URLSearchParams(location.search).get("type")}
                className="details-price-main"
                labelClassName="details-price-label"
                valueClassName="details-price-value"
              />
            </div>

            {/* =================================================
                QUICK STATS
            ================================================= */}

            <div className="details-quick">

              <div>
                <FiCalendar />
                <span>
                  Year
                </span>
                <b>
                  {bike.year ||
                    "—"}
                </b>
              </div>

              <div>
                <FiActivity />
                <span>
                  Mileage
                </span>
                <b>
                  {bike.mileage !==
                  undefined &&
                  bike.mileage !==
                    null
                    ? `${bike.mileage.toLocaleString(
                        "en-IN"
                      )} km`
                    : "—"}
                </b>
              </div>

              <div>
                <FiZap />
                <span>
                  Engine
                </span>
                <b>
                  {bike.engineCapacity
                    ? `${bike.engineCapacity} cc`
                    : "—"}
                </b>
              </div>

              <div>
                <FiMapPin />
                <span>
                  Location
                </span>
                <b>
                  {bike.location
                    ?.city ||
                    "—"}
                  {bike.location
                    ?.state
                    ? `, ${bike.location.state}`
                    : ""}
                </b>
              </div>

            </div>

            {/* =================================================
                ACTIONS
            ================================================= */}

            <div className="details-actions">

              {/* Transaction action buttons — visual UI only, no workflow attached yet */}
              <div className="mb-3 flex w-full flex-col gap-3 sm:flex-row">
                {bike.isForSale !== false && (
                  <button
                    type="button"
                    style={{ animationDelay: "0ms" }}
                    className="group animate-[fadeInUp_0.5s_ease-out_both] inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-transparent bg-[#092532] px-5 py-3 text-sm font-extrabold tracking-wide text-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:bg-[#143b49] hover:shadow-lg hover:shadow-[#092532]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#89C9B8] focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.97] motion-reduce:animate-none motion-reduce:transition-none"
                  >
                    <FiShoppingCart
                      aria-hidden="true"
                      className="h-[18px] w-[18px] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                    />
                    <span>BUY NOW</span>
                  </button>
                )}

                {bike.isForRent && (
                  <button
                    type="button"
                    style={{ animationDelay: "100ms" }}
                    onClick={() => navigate(`/rentals/new/${bike._id}`)}
                    disabled={bikeCurrentlyRented}
                    className="group animate-[fadeInUp_0.5s_ease-out_both] inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-transparent bg-[#092532] px-5 py-3 text-sm font-extrabold tracking-wide text-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:bg-[#143b49] hover:shadow-lg hover:shadow-[#092532]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#89C9B8] focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.97] motion-reduce:animate-none motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <FiCalendar
                      aria-hidden="true"
                      className="h-[18px] w-[18px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
                    />
                    <span>{bikeCurrentlyRented ? "CURRENTLY RENTED" : "RENT NOW"}</span>
                  </button>
                )}

                {bike.isForTrade && (
                  <button
                    type="button"
                    style={{ animationDelay: "200ms" }}
                    onClick={handleTradeRequest}
                    disabled={!!user && (isOwnListing || !bikeAvailable || tradeNotAvailable)}
                    title={isOwnListing ? "You cannot request a trade for your own listing" : tradeNotAvailable ? "This trade is already in progress or completed" : undefined}
                    className="group animate-[fadeInUp_0.5s_ease-out_both] inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-transparent bg-[#092532] px-5 py-3 text-sm font-extrabold tracking-wide text-white shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:bg-[#143b49] hover:shadow-lg hover:shadow-[#092532]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#89C9B8] focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.97] motion-reduce:animate-none motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <FiRepeat
                      aria-hidden="true"
                      className="h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-180 group-hover:scale-110"
                    />
                    <span>TRADE NOW</span>
                  </button>
                )}
              </div>

              {isOwnListing && bike.status !== "sold" && bike.status !== "rented" && (
                <button
                  type="button"
                  className="btn btn-sold-action"
                  disabled={soldBusy || tradeRequestLocked}
                  onClick={async () => {
                    const confirmed = await confirmDialog({
                      title: "Mark this bike as sold?",
                      message: "This will remove the listing from active buy/sell results and prevent new inquiries and offers. Existing conversations will remain accessible.",
                      confirmLabel: "Mark as sold",
                      tone: "danger",
                    });
                    if (!confirmed) return;
                    setSoldBusy(true);
                    try {
                      const response = await api(`/api/bikes/${bike._id}/sold`, { method: "PATCH" });
                      setBike((previous) => ({ ...previous, ...(response.data || {}), status: "sold", isAvailable: false }));
                      toast.success("Bike marked as sold.");
                    } catch (error) {
                      toast.error(error.message || "Unable to mark this bike as sold.");
                    } finally {
                      setSoldBusy(false);
                    }
                  }}
                >
                  {soldBusy ? "Updating…" : "Mark as Sold"}
                </button>
              )}

              {/* CONTACT SELLER */}

              <a
                href={
                  seller.phone
                    ? `tel:${seller.phone}`
                    : "#"
                }
                className="btn btn-mint"
                onClick={(event) => {
                  if (!seller.phone) {
                    event.preventDefault();
                  }
                }}
                title={
                  seller.phone
                    ? "Call seller"
                    : "Seller phone unavailable"
                }
              >
                <FiPhone />
                Contact Seller
              </a>

              {/* SEND INQUIRY */}

              <button
                type="button"
                className="btn btn-outline"
                disabled={
                  !!user &&
                  !canInquire
                }
                title={
                  isOwnListing
                    ? "This is your own listing"
                    : !bikeAvailable
                      ? "This bike is no longer available"
                      : undefined
                }
                onClick={
                  handleSendInquiry
                }
              >
                <FiMail />

                {isOwnListing
                  ? "Your listing"
                  : !bikeAvailable
                    ? "Unavailable"
                    : "Send Inquiry"}
              </button>

              {/* MAKE OFFER */}

              {bike.isForSale !==
                false && (
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={
                    !!user &&
                    !canOffer
                  }
                  title={
                    isOwnListing
                      ? "You cannot make an offer on your own listing"
                      : !bikeAvailable
                        ? "This bike is no longer available"
                        : undefined
                  }
                  onClick={
                    handleMakeOffer
                  }
                >
                  <FiDollarSign />

                  {isOwnListing
                    ? "Your listing"
                    : !bikeAvailable
                      ? "Unavailable"
                      : "Make Offer"}
                </button>
              )}

              {/* WISHLIST */}

              <button
                type="button"
                className={`icon-action ${
                  isWishlisted(id)
                    ? "active-wishlist"
                    : ""
                }`}
                title={
                  isWishlisted(id)
                    ? "Remove from wishlist"
                    : "Add to wishlist"
                }
                onClick={
                  handleWishlistToggle
                }
              >
                <AnimatedHeart active={isWishlisted(id)} />
              </button>

              {/* SHARE */}

              <button
                type="button"
                className="icon-action"
                title="Share"
                onClick={async () => {
                  const shareData = {
                    title:
                      bike.title ||
                      `${bike.brand} ${bike.model}`,
                    text:
                      "Check out this bike on Veloir.",
                    url:
                      window.location.href,
                  };

                  try {
                    if (
                      navigator.share
                    ) {
                      await navigator.share(
                        shareData
                      );
                    } else if (
                      navigator.clipboard
                    ) {
                      await navigator.clipboard.writeText(
                        window.location.href
                      );
                    }
                  } catch {
                    // User cancelled sharing
                  }
                }}
              >
                <FiShare2 />
              </button>

              {/* REPORT */}

              <button
                type="button"
                className="icon-action"
                title="Report listing"
              >
                <FiFlag />
              </button>

            </div>

          </div>

        </div>

        {/* =================================================
            DESCRIPTION
        ================================================= */}

        <section className="details-section">

          <h2>
            Description
          </h2>

          <p className="details-description">
            {normalizeLineBreaks(bike.description) ||
              "No description provided."}
          </p>

        </section>

        {/* =================================================
            SPECIFICATIONS
        ================================================= */}

        <section className="details-section">

          <h2>
            Specifications
          </h2>

          <div className="specs-grid">

            <Spec
              label="Brand"
              value={
                bike.brand ||
                "—"
              }
            />

            <Spec
              label="Model"
              value={
                bike.model ||
                "—"
              }
            />

            <Spec
              label="Year"
              value={
                bike.year ||
                "—"
              }
            />

            <Spec
              label="Category"
              value={
                bike.category ||
                "—"
              }
            />

            <Spec
              label="Condition"
              value={
                bike.condition ||
                "—"
              }
            />

            <Spec
              label="Color"
              value={
                bike.color ||
                "—"
              }
            />

            <Spec
              label="Engine Capacity"
              value={
                bike.engineCapacity
                  ? `${bike.engineCapacity} cc`
                  : "—"
              }
            />

            <Spec
              label="Mileage"
              value={
                bike.mileage !==
                  undefined &&
                bike.mileage !==
                  null
                  ? `${bike.mileage.toLocaleString(
                      "en-IN"
                    )} km`
                  : "—"
              }
            />

            {bike.specs
              ?.fuelType && (
              <Spec
                label="Fuel Type"
                value={
                  bike.specs
                    .fuelType
                }
              />
            )}

            {bike.specs
              ?.transmissionType && (
              <Spec
                label="Transmission"
                value={
                  bike.specs
                    .transmissionType
                }
              />
            )}

            {bike.specs
              ?.maxPower && (
              <Spec
                label="Max Power"
                value={
                  bike.specs
                    .maxPower
                }
              />
            )}

            {bike.specs?.torque && (
              <Spec
                label="Torque"
                value={
                  bike.specs.torque
                }
              />
            )}

            {bike.specs
              ?.topSpeed && (
              <Spec
                label="Top Speed"
                value={`${bike.specs.topSpeed} km/h`}
              />
            )}

            {bike.specs
              ?.fuelTankCapacity && (
              <Spec
                label="Fuel Tank"
                value={`${bike.specs.fuelTankCapacity} L`}
              />
            )}

            {bike.specs
              ?.weight && (
              <Spec
                label="Weight"
                value={`${bike.specs.weight} kg`}
              />
            )}

            {bike.specs
              ?.registrationNumber && (
              <Spec
                label="Registration No."
                value={
                  bike.specs
                    .registrationNumber
                }
              />
            )}

          </div>

        </section>

        {/* =================================================
            RENTAL DETAILS
        ================================================= */}

        {bike.isForRent &&
          bike.rentalDetails && (
            <section className="details-section">

              <h2>
                Rental Details
              </h2>

              <div className="specs-grid">

                {bike.rentalDetails
                  .pricePerDay && (
                  <Spec
                    label="Per Day"
                    value={formatPrice(
                      bike
                        .rentalDetails
                        .pricePerDay
                    )}
                  />
                )}

                {bike.rentalDetails
                  .pricePerWeek && (
                  <Spec
                    label="Per Week"
                    value={formatPrice(
                      bike
                        .rentalDetails
                        .pricePerWeek
                    )}
                  />
                )}

                {bike.rentalDetails
                  .pricePerMonth && (
                  <Spec
                    label="Per Month"
                    value={formatPrice(
                      bike
                        .rentalDetails
                        .pricePerMonth
                    )}
                  />
                )}

                {bike.rentalDetails
                  .securityDeposit && (
                  <Spec
                    label="Security Deposit"
                    value={formatPrice(
                      bike
                        .rentalDetails
                        .securityDeposit
                    )}
                  />
                )}

                {bike.rentalDetails
                  .minDuration && (
                  <Spec
                    label="Min Duration"
                    value={`${bike.rentalDetails.minDuration} day(s)`}
                  />
                )}

                {bike.rentalDetails
                  .maxDuration && (
                  <Spec
                    label="Max Duration"
                    value={`${bike.rentalDetails.maxDuration} day(s)`}
                  />
                )}

              </div>

              {bike.rentalDetails
                .terms && (
                <div className="details-notes">
                  <span className="terms-title">
                    Rental terms
                  </span>
                  <TermsContent
                    text={
                      bike.rentalDetails
                        .terms
                    }
                  />
                </div>
              )}

            </section>
          )}

        {/* =================================================
            TRADE DETAILS
        ================================================= */}

        {bike.isForTrade &&
          bike.tradeDetails && (
            <section className="details-section">

              <h2>
                Trade Details
              </h2>

              <div className="specs-grid">

                {bike.tradeDetails
                  .estimatedTradeValue && (
                  <Spec
                    label="Estimated Trade Value"
                    value={formatPrice(
                      bike
                        .tradeDetails
                        .estimatedTradeValue
                    )}
                  />
                )}

                {bike.tradeDetails
                  .preferredBrands
                  ?.length > 0 && (
                  <Spec
                    label="Preferred Brands"
                    value={bike.tradeDetails.preferredBrands.join(
                      ", "
                    )}
                  />
                )}

                {bike.tradeDetails
                  .preferredCategories
                  ?.length > 0 && (
                  <Spec
                    label="Preferred Categories"
                    value={bike.tradeDetails.preferredCategories.join(
                      ", "
                    )}
                  />
                )}

              </div>

              {bike.tradeDetails
                .conditions && (
                <p className="details-notes">
                  {
                    bike.tradeDetails
                      .conditions
                  }
                </p>
              )}

            </section>
          )}

        {/* =================================================
            SELLER INFORMATION
        ================================================= */}

        <section className="details-section">

          <h2>
            Seller Information
          </h2>

          <div className="seller-card">

            <div className="seller-avatar">

              <SellerAvatar seller={seller} />

            </div>

            <div className="seller-info">

              <h3>
                {seller.name ||
                  "Unknown Seller"}
              </h3>

              <p className="seller-meta">

                {seller
                  .sellerInfo
                  ?.verifiedSeller && (
                  <span className="verified-tag">
                    <FiCheckCircle />
                    Verified
                  </span>
                )}

                <span>
                  Member since{" "}
                  {seller.createdAt
                    ? new Date(
                        seller.createdAt
                      ).toLocaleDateString(
                        "en-IN",
                        {
                          month:
                            "short",
                          year:
                            "numeric",
                        }
                      )
                    : "—"}
                </span>

              </p>

              <p className="seller-location">
                <FiMapPin />

                {" "}

                {bike.location
                  ?.city ||
                  "—"}

                {bike.location
                  ?.state
                  ? `, ${bike.location.state}`
                  : ""}
              </p>

              <div className="seller-actions">

                {seller.phone && (
                  <a
                    href={`tel:${seller.phone}`}
                    className="seller-btn"
                  >
                    <FiPhone />
                    Call
                  </a>
                )}

                {seller.email && (
                  <a
                    href={`mailto:${seller.email}`}
                    className="seller-btn"
                  >
                    <FiMail />
                    Email
                  </a>
                )}

                <button
                  type="button"
                  className="seller-btn"
                  onClick={handleOpenChat}
                  disabled={!!user && isOwnListing}
                  title={isOwnListing ? "You cannot chat with yourself" : "Start a real-time chat with the seller"}
                >
                  <FiMessageCircle />
                  Chat
                </button>

              </div>

            </div>

          </div>

        </section>

        {/* =================================================
            REVIEWS
        ================================================= */}

        <section className="details-section">

          <h2>

            Reviews (
            {bike.numReviews ||
              0}
            )

            {bike.rating >
              0 && (
              <span className="avg-rating">
                <FiStar />
                {" "}
                {Number(
                  bike.rating
                ).toFixed(1)}
              </span>
            )}

          </h2>

          {/* REVIEW FORM */}

          {user && (
            <form
              className="review-form"
              onSubmit={
                submitReview
              }
            >

              <div className="review-stars">

                <span>
                  Your rating:
                </span>

                {[1, 2, 3, 4, 5].map(
                  (n) => (
                    <button
                      key={n}
                      type="button"
                      className={
                        n <=
                        reviewRating
                          ? "active"
                          : ""
                      }
                      onClick={() =>
                        setReviewRating(
                          n
                        )
                      }
                    >
                      <FiStar />
                    </button>
                  )
                )}

              </div>

              <textarea
                value={
                  reviewComment
                }
                onChange={(e) =>
                  setReviewComment(
                    e.target.value
                  )
                }
                placeholder="Share your thoughts about this bike…"
                required
                minLength={5}
                maxLength={1000}
              />

              {reviewMessage && (
                <p className="review-message">
                  {reviewMessage}
                </p>
              )}

              <button
                type="submit"
                className="btn btn-mint"
                disabled={
                  reviewBusy
                }
              >
                {reviewBusy
                  ? "Submitting…"
                  : "Submit Review"}
              </button>

            </form>
          )}

          {/* REVIEW LIST */}

          <div className="review-list">

            {bike.reviews?.length >
            0 ? (
              bike.reviews.map(
                (review) => (
                  <article
                    className="review-item"
                    key={
                      review._id
                    }
                  >

                    <div className="review-user">

                      <div className="review-avatar">

                        {review.user
                          ?.profileImage ||
                        review.user
                          ?.avatar ? (
                          <img
                            src={getImageUrl(
                              review
                                .user
                                .profileImage ||
                                review
                                  .user
                                  .avatar
                            )}
                            alt={
                              review
                                .user
                                .name ||
                              "User"
                            }
                          />
                        ) : (
                          <span>
                            {review.user?.name?.[0]?.toUpperCase() ||
                              "U"}
                          </span>
                        )}

                      </div>

                      <div>

                        <strong>
                          {
                            review
                              .user
                              ?.name ||
                            "Anonymous"
                          }
                        </strong>

                        <span className="review-date">

                          {review.createdAt
                            ? new Date(
                                review.createdAt
                              ).toLocaleDateString(
                                "en-IN",
                                {
                                  day:
                                    "numeric",
                                  month:
                                    "short",
                                  year:
                                    "numeric",
                                }
                              )
                            : "—"}

                        </span>

                      </div>

                    </div>

                    <div className="review-stars-display">

                      {[1, 2, 3, 4, 5].map(
                        (n) => (
                          <FiStar
                            key={n}
                            className={
                              n <=
                              review.rating
                                ? "filled"
                                : ""
                            }
                          />
                        )
                      )}

                    </div>

                    <p className="review-comment">
                      {
                        review.comment
                      }
                    </p>

                  </article>
                )
              )
            ) : (
              <p className="no-reviews">
                No reviews yet. Be
                the first to review!
              </p>
            )}

          </div>

        </section>

        {/* =================================================
            SIMILAR BIKES
        ================================================= */}

        {similar.length >
          0 && (
          <section className="details-section similar-section">

            <h2>
              Similar Bikes
            </h2>

            <div className="bike-grid">

              {similar.map(
                (similarBike) => (
                  <BikeCard
                    key={
                      similarBike._id
                    }
                    bike={
                      similarBike
                    }
                  />
                )
              )}

            </div>

          </section>
        )}

      </main>

      {/* ===================================================
          SEND INQUIRY MODAL
      =================================================== */}

      {showInquiry && (
        <SendInquiryModal
          bike={bike}
          user={user}
          onClose={() =>
            setShowInquiry(false)
          }
          onSuccess={(
            inquiry
          ) => {
            setShowInquiry(false);

            navigate(
              inquiry?._id
                ? `/inquiries/${inquiry._id}`
                : "/inquiries"
            );
          }}
        />
      )}

      {/* ===================================================
          MAKE OFFER MODAL
      =================================================== */}

      {showOffer && (
        <MakeOfferModal
          bike={bike}
          onClose={() =>
            setShowOffer(false)
          }
          onSuccess={(
            offer
          ) => {
            setShowOffer(false);

            navigate(
              offer?._id
                ? `/offers/${offer._id}`
                : "/offers"
            );
          }}
        />
      )}

      {showTrade && (
        <TradeRequestModal
          bike={bike}
          onClose={() => setShowTrade(false)}
          onSuccess={(trade) => {
            setShowTrade(false);
            navigate(trade?._id ? `/trades/${trade._id}` : "/trades");
          }}
        />
      )}

      {showChat && (
        <ChatModal bike={bike} onClose={() => setShowChat(false)} />
      )}

    </Layout>
  );
}

/*
 * =========================================================
 * SPECIFICATION COMPONENT
 * =========================================================
 */

function TermsContent({ text }) {
  // Terms may be stored with literal "\r\n" text instead of real line breaks.
  const raw = String(text || "").replace(/\\r\\n|\\n|\\r/g, "\n");
  let items = raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-*\u2022]|\d+[.)])\s+/, "")
        .trim()
    )
    .filter(Boolean);

  // A single long paragraph is split into sentences so it is easier to scan.
  if (items.length === 1 && items[0].length > 160) {
    items = items[0]
      .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  if (items.length === 0) {
    return null;
  }

  if (items.length === 1) {
    return <p className="terms-text">{items[0]}</p>;
  }

  return (
    <ul className="terms-list">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

// Converts literal "\r\n" text stored in the description into real line breaks.
function normalizeLineBreaks(value) {
  if (!value) return value;
  return String(value).replace(/\\r\\n|\\n|\\r/g, "\n");
}

function SellerAvatar({ seller }) {
  const [failed, setFailed] = useState(false);
  const src = seller?.profileImage || seller?.avatar;

  if (!src || failed) {
    return (
      <span>
        {seller?.name?.[0]?.toUpperCase() || "U"}
      </span>
    );
  }

  return (
    <img
      src={getImageUrl(src)}
      alt={seller?.name || "Seller"}
      onError={() => setFailed(true)}
    />
  );
}

function Spec({
  label,
  value,
}) {
  return (
    <div className="spec-item">
      <span>
        {label}
      </span>

      <b>
        {value || "—"}
      </b>
    </div>
  );
}
