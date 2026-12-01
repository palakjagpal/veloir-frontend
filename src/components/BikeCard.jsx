import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FiMapPin } from "react-icons/fi";
import AnimatedHeart from "./AnimatedHeart";
import { getImageUrl } from "../lib/api";
import BikePrice from "./BikePrice";
import TradeStatusBadge from "./TradeStatusBadge";
import { getBikePricing } from "../lib/bikePricing";
import { useWishlist } from "../hooks/useWishlist";


// Compute transaction badges
function getTransactionTypes(bike) {
  if (bike.status === "sold") return [];
  const types = [];
  if (bike.isForSale !== false) types.push({ key: "buy", label: "Buy" });
  if (bike.isForRent) types.push({ key: "rent", label: "Rent" });
  if (bike.isForTrade) types.push({ key: "trade", label: "Trade" });
  return types;
}

export function BikeCard({ bike, type }) {
  const [searchParams] = useSearchParams();
  const preferredType = type || searchParams.get("type") || "";
  const pricing = getBikePricing(bike, preferredType);
  const detailsUrl = `/bikes/${bike._id}?type=${encodeURIComponent(pricing.type)}`;
  const transactions = getTransactionTypes(bike);
  const navigate = useNavigate();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(bike._id);

  const handleWishlistClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const result = await toggleWishlist(bike._id);
    if (result.requiresAuth) navigate("/login");
  };

  return (
    <Link className="bike-card" to={detailsUrl}>
      <div className="bike-image">
        <img
          src={getImageUrl(bike.featuredImage || bike.images?.[0])}
          alt={bike.title}
        />
        {bike.isFeatured && (
          <span className="featured-badge">Featured</span>
        )}
        {bike.status === "sold" && (
          <span className="sold-status-badge bike-card-sold-badge">Sold</span>
        )}
        {bike.rentalStatus && (
          <span className={`bike-rented-badge bike-rental-status-${bike.rentalStatus}`}>
            {bike.rentalStatus === "requested"
              ? "Rental requested"
              : bike.rentalStatus === "approved"
                ? "Rental approved"
                : "Currently rented"}
          </span>
        )}
        <TradeStatusBadge status={bike.tradeStatus} />

        <button
          className={`wishlist-toggle ${wishlisted ? "active" : ""}`}
          onClick={handleWishlistClick}
          title={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        >
          <AnimatedHeart active={wishlisted} />
        </button>

        <div className="transaction-badges">
          {transactions.map((t) => (
            <span key={t.key} className={`txn-badge txn-${t.key}`}>
              {t.label}
            </span>
          ))}
        </div>
      </div>

      <div className="bike-card-copy">
        <p>
          {bike.brand} · {bike.category}
        </p>
        <h3>{bike.title || `${bike.brand} ${bike.model}`}</h3>

        <div className="bike-info">
          <span>{bike.year}</span>
          <i /> <span>{bike.mileage?.toLocaleString("en-IN")} km</span>
          <i /> <span>{bike.engineCapacity} cc</span>
        </div>

        <div className="bike-card-meta">
          <span className="bike-condition">{bike.condition}</span>
          {bike.rating > 0 && (
            <span className="bike-rating">
              ★ {bike.rating} ({bike.numReviews})
            </span>
          )}
        </div>

        <div className="bike-price">
          <BikePrice
            bike={bike}
            type={pricing.type}
            className="bike-price-main"
            labelClassName="bike-price-label"
            valueClassName="bike-price-value"
          />
          <small>
            <FiMapPin /> {bike.location?.city || "India"}
          </small>
        </div>

        <div className="bike-card-cta">
          <span className="view-details-btn">View Details</span>
        </div>
      </div>
    </Link>
  );
}

export function Skeletons() {
  return (
    <div className="bike-grid">
      {[1, 2, 3].map((item) => (
        <div className="skeleton" key={item} />
      ))}
    </div>
  );
}
