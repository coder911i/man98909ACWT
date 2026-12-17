import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getInventory, updateInventory } from "../../api/inventoryApi";
import "./AdminInventory.css";
import Loader from "../../components/Loader/Loader";

const FILTERS = [
  { id: "all", label: "All products" },
  { id: "low", label: "Low stock" },
  { id: "out", label: "Out of stock" },
];

/**
 * Inventory management.
 *
 * Stock is edited inline and saved as one batch, so the admin can correct
 * several products after a delivery instead of opening each product. Nothing is
 * written until Save is pressed, and the server validates the whole batch
 * before applying any of it.
 */
const AdminInventory = ({ token }) => {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ low: 0, out: 0 });
  const [threshold, setThreshold] = useState(5);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");

    const result = await getInventory(token, { filter, search });
    if (result.ok) {
      setItems(result.data.items || []);
      setSummary(result.data.summary || { low: 0, out: 0 });
      setThreshold(result.data.lowStockThreshold || 5);
      setDraft({});
    } else {
      setError(result.message || "Could not load inventory.");
    }
    setLoading(false);
  }, [token, filter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const dirtyCount = useMemo(() => Object.keys(draft).length, [draft]);

  const setStock = (id, value) => {
    setDraft((current) => ({ ...current, [id]: value }));
  };

  const handleSave = async () => {
    const updates = Object.entries(draft).map(([id, value]) => ({
      id,
      stockQuantity: value === "" ? 0 : Number(value),
    }));

    if (updates.length === 0) return;

    setSaving(true);
    setError("");
    const result = await updateInventory(updates, token);
    setSaving(false);

    if (result.ok) {
      setNotice(`Saved ${updates.length} product${updates.length === 1 ? "" : "s"}.`);
      load();
    } else {
      setError(result.message || "Could not save inventory.");
    }
  };

  const stockClass = (quantity) => {
    const value = Number(quantity);
    if (value <= 0) return "inv-stock inv-stock--out";
    if (value <= threshold) return "inv-stock inv-stock--low";
    return "inv-stock";
  };

  return (
    <section className="admin-inventory">
      <header className="inv-head">
        <div className="inv-summary">
          <span className="inv-chip inv-chip--low">{summary.low} low</span>
          <span className="inv-chip inv-chip--out">{summary.out} out of stock</span>
          <span className="inv-hint">Low means {threshold} or fewer units.</span>
        </div>

        <div className="inv-actions">
          <input
            type="search"
            className="inv-search"
            placeholder="Search by name or slug"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search inventory"
          />
          <button
            type="button"
            className="inv-save"
            onClick={handleSave}
            disabled={saving || dirtyCount === 0}
          >
            {saving ? "Saving..." : dirtyCount > 0 ? `Save ${dirtyCount}` : "Save"}
          </button>
        </div>
      </header>

      <div className="inv-filters" role="tablist" aria-label="Stock filter">
        {FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={filter === option.id}
            className={`inv-filter ${filter === option.id ? "active" : ""}`}
            onClick={() => setFilter(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {notice && <p className="inv-notice" role="status">{notice}</p>}
      {error && <p className="inv-error" role="alert">{error}</p>}

      {loading ? (
        <Loader label="Loading inventory..." />
      ) : items.length === 0 ? (
        <p className="inv-empty">No products match this filter.</p>
      ) : (
        <div className="inv-table-wrap">
          <table className="inv-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col">Status</th>
                <th scope="col">Stock</th>
                <th scope="col">Set stock</th>
              </tr>
            </thead>
            <tbody>
              {items.map((product) => {
                const value = draft[product.id] !== undefined ? draft[product.id] : product.stockQuantity;
                return (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category ? product.category.name : "—"}</td>
                    <td>{product.status}</td>
                    <td>
                      <span className={stockClass(product.stockQuantity)}>{product.stockQuantity}</span>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="inv-input"
                        value={value}
                        aria-label={`Set stock for ${product.name}`}
                        onChange={(event) => setStock(product.id, event.target.value)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default AdminInventory;
