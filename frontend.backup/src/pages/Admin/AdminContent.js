import React, { useCallback, useEffect, useState } from "react";
import BASE_URL from "../../config";
import "./AdminContent.css";
import Loader from "../../components/Loader/Loader";

const SECTIONS = [
  { id: "why-choose-us", label: "Why Choose Us" },
  { id: "shipping-promise", label: "Shipping promises" },
];

const EMPTY = { section: "why-choose-us", title: "", detail: "", sortOrder: 0, isActive: true };

/**
 * Editable homepage copy (PRD "Banner and Content — Why Choose Us", P1).
 */
const AdminContent = ({ token }) => {
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (path, options = {}) => {
      const response = await fetch(`${BASE_URL}/content${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(options.headers || {}) },
      });
      const data = await response.json().catch(() => ({}));
      return { ok: response.ok, ...data };
    },
    [token]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const result = await call("/admin/list");
    if (result.ok) setPoints(result.data?.points || []);
    else setError(result.message || "Could not load the content.");
    setLoading(false);
  }, [call]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("A point needs a title.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    const result = editingId
      ? await call(`/admin/${editingId}`, { method: "PUT", body: JSON.stringify(form) })
      : await call("/admin", { method: "POST", body: JSON.stringify(form) });

    setBusy(false);

    if (result.ok) {
      setNotice(editingId ? "Point updated." : "Point added.");
      setForm({ ...EMPTY, section: form.section });
      setEditingId("");
      load();
    } else {
      setError(result.message || "Could not save the point.");
    }
  };

  const toggle = async (point) => {
    setBusy(true);
    const result = await call(`/admin/${point.id}`, {
      method: "PUT",
      body: JSON.stringify({ isActive: !point.isActive }),
    });
    setBusy(false);

    if (result.ok) load();
    else setError(result.message || "Could not change the point.");
  };

  const remove = async (point) => {
    setBusy(true);
    const result = await call(`/admin/${point.id}`, { method: "DELETE" });
    setBusy(false);

    if (result.ok) {
      setNotice("Point deleted.");
      load();
    } else {
      setError(result.message || "Could not delete the point.");
    }
  };

  const startEdit = (point) => {
    setEditingId(point.id);
    setForm({
      section: point.section,
      title: point.title || "",
      detail: point.detail || "",
      sortOrder: point.sortOrder || 0,
      isActive: point.isActive !== false,
    });
  };

  const labelFor = (id) => (SECTIONS.find((s) => s.id === id) || {}).label || id;

  return (
    <section className="admin-content">
      <h2 className="act-title">Homepage copy</h2>

      {notice && <p className="act-notice" role="status">{notice}</p>}
      {error && <p className="act-error" role="alert">{error}</p>}

      <form className="act-form" onSubmit={save}>
        <label htmlFor="act-section">Section</label>
        <select
          id="act-section"
          value={form.section}
          disabled={Boolean(editingId)}
          onChange={(e) => setForm({ ...form, section: e.target.value })}
        >
          {SECTIONS.map((section) => (
            <option key={section.id} value={section.id}>{section.label}</option>
          ))}
        </select>

        <label htmlFor="act-title-input">Title *</label>
        <input id="act-title-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />

        <label htmlFor="act-detail">Detail</label>
        <input id="act-detail" value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} />

        <label htmlFor="act-order">Sort order</label>
        <input
          id="act-order"
          type="number"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
        />

        <label className="act-check">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
          Show on the homepage
        </label>

        <div className="act-actions">
          <button type="submit" className="act-save" disabled={busy}>
            {busy ? "Saving..." : editingId ? "Save changes" : "Add point"}
          </button>
          {editingId && (
            <button type="button" className="act-cancel" onClick={() => { setEditingId(""); setForm(EMPTY); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <Loader label="Loading..." />
      ) : points.length === 0 ? (
        <p className="act-muted">
          Nothing saved yet. The homepage shows its built-in copy until a point is added.
        </p>
      ) : (
        <ul className="act-list">
          {points.map((point) => (
            <li className="act-item" key={point.id}>
              <div className="act-who">
                <span className="act-section-tag">{labelFor(point.section)}</span>
                <strong>{point.title}</strong>
                {point.detail && <span className="act-meta">{point.detail}</span>}
                <span className="act-meta">Order {point.sortOrder} · {point.isActive ? "live" : "hidden"}</span>
              </div>
              <div className="act-actions">
                <button type="button" className="act-edit" onClick={() => startEdit(point)}>Edit</button>
                <button type="button" className="act-toggle" disabled={busy} onClick={() => toggle(point)}>
                  {point.isActive ? "Hide" : "Show"}
                </button>
                <button type="button" className="act-delete" disabled={busy} onClick={() => remove(point)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AdminContent;
