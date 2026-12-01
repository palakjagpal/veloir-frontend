import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ScrollToTop from "./components/ScrollToTop";
import HomePage from "./pages/HomePage";
import BikesPage from "./pages/BikesPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import SettingsPage from "./pages/SettingsPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ProtectedRoute from "./components/ProtectedRoute";
import BikeDetailsPage from "./pages/BikeDetailsPage";
import MessagesPage from "./pages/MessagesPage";
import { ChatProvider } from "./context/ChatContext";
import WishlistPage from "./pages/WishlistPage";
import CreateBikeListingPage from "./pages/CreateBikeListingPage";
import MyBikesPage from "./pages/MyBikesPage";
import EditBikeListingPage from "./pages/EditBikeListingPage";
import AllRegionsPage from "./pages/AllRegionsPage";
import KycVerificationPage from "./pages/KycVerificationPage";
import KycVerificationSuccessPage from "./pages/KycVerificationSuccessPage";
import AdminManualDocumentReviewPage from "./pages/AdminManualDocumentReviewPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminAnalyticsPage from "./pages/AdminAnalyticsPage";
import AdminListingsPage from "./pages/AdminListingsPage";
import AdminBikeDetailsPage from "./pages/AdminBikeDetailsPage";
import AdminListingCategoryPage from "./pages/AdminListingCategoryPage";
import AdminFeaturedBikesPage from "./pages/AdminFeaturedBikesPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminRegisterPage from "./pages/AdminRegisterPage";
import AdminProtectedRoute from "./components/AdminProtectedRoute";
import AdminLayout from "./admin/AdminLayout";
import { AdminAuthProvider } from "./context/AdminAuthContext";

import {
  DealsPage,
  InquiriesPage,
  InquiryDetailPage,
  OffersPage,
  OfferDetailPage,
  PurchasesPage,
  PurchaseDetailPage,
  TradesPage,
  TradeDetailPage
} from "./pages/deals";
import MyRentalsPage from "./pages/rentals/MyRentalsPage";
import RentalStartPage from "./pages/rentals/RentalStartPage";
import RentalDetailPage from "./pages/rentals/RentalDetailPage";
import OwnerRentalManagementPage from "./pages/rentals/OwnerRentalManagementPage";
import AdminRentalDisputesPage from "./pages/rentals/AdminRentalDisputesPage";

// Small helper to keep the route table readable.
// Online checkout was removed; old checkout links open the booking instead.
function RentalCheckoutRedirect() {
  const { id } = useParams();
  return <Navigate to={`/rentals/${id}`} replace />;
}

const guard = (element, roles) => (
  <ProtectedRoute roles={roles}>{element}</ProtectedRoute>
);

export default function App() {
  return (
    <AuthProvider>
      <ChatProvider>
      <AdminAuthProvider>
      <ScrollToTop />
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/bikes" element={<BikesPage />} />
        <Route path="/bikes/:id" element={<BikeDetailsPage />} />
        <Route path="/messages" element={guard(<MessagesPage />)} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/regions" element={<AllRegionsPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/register" element={<AdminRegisterPage />} />


        {/* Authenticated */}
        <Route path="/settings" element={guard(<SettingsPage />)} />
        <Route path="/kyc" element={guard(<KycVerificationPage />)} />
        <Route path="/kyc/verification-success" element={guard(<KycVerificationSuccessPage />)} />
        <Route path="/wishlist" element={guard(<WishlistPage />)} />
        <Route path="/bikes/create" element={guard(<CreateBikeListingPage />)} />
        <Route path="/bikes/:id/edit" element={guard(<EditBikeListingPage />)} />
        <Route path="/my-bikes" element={guard(<MyBikesPage />)} />

        {/* Admin panel: guarded once, rendered inside its own isolated shell
            (no user navbar/footer). Paths are unchanged. */}
        <Route element={<AdminProtectedRoute><AdminLayout /></AdminProtectedRoute>}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
          <Route path="/admin/listings" element={<AdminListingsPage />} />
          <Route path="/admin/listings/for-rent" element={<AdminListingCategoryPage key="rent" type="rent" />} />
          <Route path="/admin/listings/for-sale" element={<AdminListingCategoryPage key="sale" type="sale" />} />
          <Route path="/admin/listings/for-trade" element={<AdminListingCategoryPage key="trade" type="trade" />} />
          <Route path="/admin/listings/:id" element={<AdminBikeDetailsPage />} />
          <Route path="/admin/featured-bikes" element={<AdminFeaturedBikesPage />} />
          <Route path="/admin/rentals/disputes" element={<AdminRentalDisputesPage />} />
          <Route path="/admin/document-review" element={<AdminManualDocumentReviewPage />} />
        </Route>

        {/* Deals*/}
        <Route path="/deals" element={guard(<DealsPage />)} />
        <Route path="/inquiries" element={guard(<InquiriesPage />)} />
        <Route path="/inquiries/:id" element={guard(<InquiryDetailPage />)} />
        <Route path="/offers" element={guard(<OffersPage />)} />
        <Route path="/offers/:id" element={guard(<OfferDetailPage />)} />
        <Route path="/purchases" element={guard(<PurchasesPage />)} />
        <Route path="/purchases/:id" element={guard(<PurchaseDetailPage />)} />
        <Route path="/trades" element={guard(<TradesPage />)} />
        <Route path="/trades/:id" element={guard(<TradeDetailPage />)} />

        {/* Rentals — isolated from existing buy/sell/trade and deals routes */}
        <Route path="/rentals/new/:bikeId" element={<RentalStartPage />} />
        <Route path="/rentals" element={guard(<MyRentalsPage />)} />
        <Route path="/rentals/:id/checkout" element={<RentalCheckoutRedirect />} />
        <Route path="/rentals/:id" element={guard(<RentalDetailPage />)} />
        <Route path="/rental-management" element={guard(<OwnerRentalManagementPage />)} />


        <Route path="*" element={<HomePage />} />
      </Routes>
      </AdminAuthProvider>
      </ChatProvider>
    </AuthProvider>
  );
}
