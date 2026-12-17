import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import Loader from "../../components/Loader/Loader";
import { useAuth } from "../../context/AuthContext";
import { getWishlist, removeFromWishlist } from "../../api/wishlistApi";
import { trackWishlistToggle } from "../../utils/analytics";
import "../../styles/wishlist.css";
import Seo from "../../seo/Seo";

const imageOf = (product) => {
  const images = (product && product.images) || [];
  const primary = images.find((image) => image.isPrimary) || images[0];
  return primary ? primary.url : "";
};

const Wishlist = () => {
  const { isLoggedIn, accessToken } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!isLoggedIn || !accessToken) {
        setLoading(false);
        return;
      }
      const result = await getWishlist(accessToken);
      if (cancelled) return;

      if (result.ok) {
        setItems(result.data || []);
      } else {
        setError(result.message || "Could not load your wishlist.");
      }
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, accessToken]);

  const handleRemove = async (item) => {
    if (busyId) return;
    setBusyId(item.productId);

    const result = await removeFromWishlist(item.productId, accessToken);
    if (result.ok) {
      setItems((current) => current.filter((row) => row.productId !== item.productId));
      trackWishlistToggle(item.product, false);
    } else {
      setError(result.message || "Could not remove that item.");
    }
    setBusyId(null);
  };

  return (
    <>
      <Seo title="My Wishlist" noIndex path="/wishlist" />
      <Header />
      <main className="wishlist-page">
        <h1>My Wishlist</h1>

        {!isLoggedIn && (
          <p className="wishlist-empty">
            Please <Link to="/login">sign in</Link> to see your saved products.
          </p>
        )}

        {isLoggedIn && loading && <Loader />}

        {isLoggedIn && !loading && error && (
          <p className="wishlist-empty" role="alert">
            {error}
          </p>
        )}

        {isLoggedIn && !loading && !error && items.length === 0 && (
          <p className="wishlist-empty">
            Nothing saved yet. Tap the heart on any product to keep it here.
          </p>
        )}

        {isLoggedIn && !loading && items.length > 0 && (
          <div className="wishlist-grid">
            {items.map((item) => {
              const product = item.product || {};
              const image = imageOf(product);
              return (
                <article className="wishlist-card" key={item.id}>
                  {image && <PlaceholderImg slot="wishlist" src={image} alt={product.name || "Saved product"} loading="lazy" />}
                  <div className="wishlist-card-body">
                    <Link to={`/product/${item.productId}`}>{product.name}</Link>
                    <span className="wishlist-card-price">
                      ₹{product.price !== undefined ? Number(product.price).toLocaleString("en-IN") : "—"}
                    </span>
                    <div className="wishlist-card-actions">
                      <Link to={`/product/${item.productId}`}>View</Link>
                      <button
                        type="button"
                        onClick={() => handleRemove(item)}
                        disabled={busyId === item.productId}
                      >
                        {busyId === item.productId ? "..." : "Remove"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
};

export default Wishlist;
