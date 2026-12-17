import React from "react";
import { useTranslation } from "react-i18next";
import "./ProductSpecs.css";

const isFilled = (value) => value !== null && value !== undefined && String(value).trim() !== "";

/**
 * The specification block on the product page.
 *
 * Rows are data-driven: a field that is empty simply does not render, so a
 * simple product and a fully documented one both look deliberate. Labels come
 * from i18n, values come from the product row.
 */
const ProductSpecs = ({ product }) => {
  const { t } = useTranslation();

  if (!product) return null;

  const rows = [
    { key: "mukhi", label: t("product.mukhi"), value: product.mukhiCount },
    { key: "bead", label: t("product.beadSize"), value: product.beadSizeMm ? `${product.beadSizeMm} mm` : null },
    { key: "bracelet", label: t("product.braceletSize"), value: product.braceletSizes },
    { key: "material", label: t("product.material"), value: product.material },
    { key: "origin", label: t("product.origin"), value: product.origin },
    // PRD 17 category-specific fields. Each renders only when filled, so a
    // gemstone does not show an empty "Bead count" row.
    { key: "carat", label: t("product.carat", "Carat"), value: product.carat },
    { key: "colour", label: t("product.colour", "Colour"), value: product.colour },
    { key: "beadCount", label: t("product.beadCount", "Bead count"), value: product.beadCount },
    { key: "length", label: t("product.length", "Length"), value: product.lengthMm },
  ].filter((row) => isFilled(row.value));

  const hasCertificate = Boolean(product.isCertified || isFilled(product.certificationUrl));
  if (rows.length === 0 && !hasCertificate) return null;

  return (
    <section className="product-specs" aria-labelledby="product-specs-heading">
      <h2 className="product-specs-heading" id="product-specs-heading">
        {t("product.specifications")}
      </h2>

      <dl className="product-specs-list">
        {rows.map((row) => (
          <div className="product-specs-row" key={row.key}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>

      {hasCertificate && (
        <div className="product-specs-certificate">
          <span className="product-specs-badge">{t("product.certified")}</span>
          {isFilled(product.certificationUrl) && (
            <a href={product.certificationUrl} target="_blank" rel="noopener noreferrer">
              {t("product.certificateView")}
            </a>
          )}
        </div>
      )}
    </section>
  );
};

export default ProductSpecs;
