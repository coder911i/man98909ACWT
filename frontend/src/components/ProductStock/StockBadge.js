import React from "react";
import { useTranslation } from "react-i18next";
import "./StockBadge.css";

// Below this many units the badge says how many are actually left, which is
// what nudges a buyer to decide.
const LOW_STOCK_THRESHOLD = 5;

/**
 * Stock availability for a product.
 *
 * One small component so the rule ("0 = out, <=5 = low, else in") lives in a
 * single place instead of being repeated on every card and page.
 */
const StockBadge = ({ quantity, status }) => {
  const { t } = useTranslation();

  const isDraft = status && status !== "active" && status !== "published";
  const count = Number(quantity);
  const safeCount = Number.isFinite(count) ? count : 0;

  let tone = "in";
  let label = t("product.stock.in");

  if (isDraft || safeCount <= 0) {
    tone = "out";
    label = isDraft ? t("product.stock.unavailable") : t("product.stock.out");
  } else if (safeCount <= LOW_STOCK_THRESHOLD) {
    tone = "low";
    label = t("product.stock.low", { count: safeCount });
  }

  return (
    <span className={`stock-badge stock-badge--${tone}`} role="status">
      <span className="stock-badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
};

export default StockBadge;
