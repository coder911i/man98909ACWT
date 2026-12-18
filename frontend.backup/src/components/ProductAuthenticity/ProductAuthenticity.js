import React from "react";
import "./ProductAuthenticity.css";

/**
 * Authenticity and certificate details (PRD features 15 and 16).
 *
 * Two rules shape this component:
 *
 *  1. Only evidence-backed claims are shown. There is no "100% Genuine" or
 *     "Guaranteed" wording anywhere - the PRD forbids it, and a shop that
 *     cannot prove a claim should not make one.
 *  2. If a field is empty, its row is not rendered. A product with no
 *     certificate shows no certificate block at all, rather than an empty one
 *     that implies something is missing.
 */
const Row = ({ label, value }) => {
  if (!value) return null;
  return (
    <div className="pa-row">
      <span className="pa-label">{label}</span>
      <span className="pa-value">{value}</span>
    </div>
  );
};

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const ProductAuthenticity = ({ product }) => {
  if (!product) return null;

  const status = product.authenticityStatus || "";
  const source = product.sourceInfo || "";
  const grade = product.qualityGrade || "";
  const testing = product.testingInfo || "";

  const lab = product.certificateLab || "";
  const number = product.certificateNumber || "";
  const issued = formatDate(product.certificateDate);
  const file = product.certificationUrl || "";

  const hasAuthenticity = Boolean(status || source || grade || testing);
  const hasCertificate = Boolean(lab || number || issued || file);

  if (!hasAuthenticity && !hasCertificate) return null;

  return (
    <section className="pa-panel" aria-label="Authenticity and certificate">
      {hasAuthenticity && (
        <div className="pa-block">
          <h3 className="pa-heading">Authenticity</h3>
          <div className="pa-rows">
            <Row label="Identification" value={status} />
            <Row label="Source" value={source} />
            <Row label="Quality" value={grade} />
            <Row label="Testing" value={testing} />
          </div>
        </div>
      )}

      {hasCertificate && (
        <div className="pa-block">
          <h3 className="pa-heading">Certificate</h3>
          <div className="pa-rows">
            <Row label="Laboratory" value={lab} />
            <Row label="Certificate no." value={number} />
            <Row label="Issued" value={issued} />
          </div>

          {file && (
            <a
              className="pa-download"
              href={file}
              target="_blank"
              rel="noopener noreferrer"
            >
              View certificate
            </a>
          )}
        </div>
      )}
    </section>
  );
};

export default ProductAuthenticity;
