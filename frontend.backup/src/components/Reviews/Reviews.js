import React, { useEffect, useMemo, useState } from "react";
import { FaStar, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import BASE_URL from "../../config";
import "./Reviews.css";
import Loader from "../../components/Loader/Loader";

/**
 * Customer reviews.
 *
 * Every card here comes from the reviews table. This component used to hold six
 * invented testimonials with stock portrait photos and a hardcoded
 * "4.9 rating of 400+ reviews" — publishing fabricated customer feedback and a
 * rating nobody had measured. Both are gone: the cards are real rows, and the
 * summary line reports the actual count (and is omitted when there is nothing to
 * report).
 */
const Reviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState(0);
  const [cardsPerView, setCardsPerView] = useState(3);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch(`${BASE_URL}/reviews/latest?limit=12`);
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;

        if (response.ok) setReviews((data.data && data.data.items) || []);
        else setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 600) setCardsPerView(1);
      else if (window.innerWidth <= 991) setCardsPerView(2);
      else setCardsPerView(3);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const maxIndex = Math.max(reviews.length - cardsPerView, 0);

  useEffect(() => {
    if (reviews.length <= cardsPerView) return undefined;

    const interval = setInterval(() => {
      setCurrent((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 4500);

    return () => clearInterval(interval);
  }, [maxIndex, reviews.length, cardsPerView]);

  const nextSlide = () => setCurrent((prev) => (prev >= maxIndex ? 0 : prev + 1));
  const prevSlide = () => setCurrent((prev) => (prev <= 0 ? maxIndex : prev - 1));
  const goToSlide = (index) => setCurrent(index);

  // The average is computed from the reviews actually shown, so the number on
  // screen can always be traced to the cards below it.
  const average = useMemo(() => {
    if (reviews.length === 0) return null;
    const total = reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0);
    return Math.round((total / reviews.length) * 10) / 10;
  }, [reviews]);

  const renderStars = (rating) =>
    Array.from({ length: 5 }).map((_, index) => (
      <FaStar key={index} className={index < Math.round(Number(rating) || 0) ? "star-on" : "star-off"} />
    ));

  return (
    <section className="reviews-section" aria-labelledby="reviews-title">
      <div className="reviews-container">
        <div className="reviews-header">
          <h2 id="reviews-title">What Our Customers Say</h2>
        </div>

        <div className="reviews-summary">
          <div className="google-review-info">
            <div className="google-review-content">
              {average === null ? (
                <h3>Be the first to review</h3>
              ) : (
                <>
                  <h3>Rated by our customers</h3>
                  <div className="rating-row">
                    <div className="stars">{renderStars(average)}</div>
                    <span>
                      {average} out of 5 · {reviews.length} review{reviews.length === 1 ? "" : "s"}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <Loader label="Loading reviews..." />
        ) : failed ? (
          <p className="reviews-empty">Reviews are unavailable right now.</p>
        ) : reviews.length === 0 ? (
          <p className="reviews-empty">No reviews yet.</p>
        ) : (
          <>
            <div className="reviews-slider-wrapper">
              <button
                className="review-arrow review-arrow-left"
                onClick={prevSlide}
                aria-label="Previous reviews"
              >
                <FaChevronLeft />
              </button>

              <div className="reviews-slider">
                <div
                  className="reviews-track"
                  style={{ transform: `translateX(-${current * (100 / cardsPerView)}%)` }}
                >
                  {reviews.map((item) => (
                    <div className="review-slide" key={item.id}>
                      <div className="review-card">
                        <div className="card-stars">{renderStars(item.rating)}</div>

                        <p className="review-text">{item.comment}</p>

                        <div className="review-divider"></div>

                        <div className="review-user">
                          <div className="review-avatar-letter">
                            {(item.authorName || "C").charAt(0)}
                          </div>
                          <div className="review-user-info">
                            <h4>
                              {item.authorName || "Customer"}
                              {/* PRD H1.8: shown only when the server confirmed a
                                  completed order for this product. Never inferred
                                  here - the badge is evidence, not decoration. */}
                              {item.isVerifiedPurchase === true && (
                                <span className="review-verified" title="Bought this product">
                                  Verified Purchase
                                </span>
                              )}
                            </h4>
                            {item.product && item.product.name && (
                              <span>{item.product.name}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                className="review-arrow review-arrow-right"
                onClick={nextSlide}
                aria-label="Next reviews"
              >
                <FaChevronRight />
              </button>
            </div>

            {maxIndex > 0 && (
              <div className="review-dots">
                {Array.from({ length: maxIndex + 1 }).map((_, index) => (
                  <button
                    key={index}
                    className={`review-dot ${current === index ? "active" : ""}`}
                    onClick={() => goToSlide(index)}
                    aria-label={`Go to review slide ${index + 1}`}
                  ></button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default Reviews;
