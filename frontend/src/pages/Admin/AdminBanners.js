import React, { useCallback, useEffect, useState } from "react";
import BASE_URL from "../../config";
import "./AdminBanners.css";
import Loader from "../../components/Loader/Loader";

const EMPTY = { title: "", subtitle: "", ctaLabel: "", ctaHref: "", imageUrl: "", isActive: true, sortOrder: 0 };

/**
 * Homepage banners (PRD "Banner and Content — Hero banners", P1).
 */
const AdminBanners = ({ token }) => {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (path, options = {}) => {
      const response = await fetch(`${BASE_URL}/banners${path}`, {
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
    const result = await call("/admin");
    if (result.ok) setBanners(result.data?.banners || []);
    else setError(result.message || "Could not load banners.");
    setLoading(false);
  }, [call]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("A banner needs a title.");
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
      setNotice(editingId ? "Banner updated." : "Banner created.");
      setForm(EMPTY);
      setEditingId("");
      load();
    } else {
      setError(result.message || "Could not save the banner.");
    }
  };

  const toggle = async (banner) => {
    setBusy(true);
    const result = await call(`/admin/${banner.id}`, {
      method: "PUT",
      body: JSON.stringify({ isActive: !banner.isActive }),
    });
    setBusy(false);

    if (result.ok) load();
    else setError(result.message || "Could not change the banner.");
  };

  const remove = async (banner) => {
    setBusy(true);
    const result = await call(`/admin/${banner.id}`, { method: "DELETE" });
    setBusy(false);

    if (result.ok) {
      setNotice("Banner deleted.");
      load();
    } else {
      setError(result.message || "Could not delete the banner.");
    }
  };

  const startEdit = (banner) => {
    setEditingId(banner.id);
    setForm({
      title: banner.title || "",
      subtitle: banner.subtitle || "",
      ctaLabel: banner.ctaLabel || "",
      ctaHref: banner.ctaHref || "",
      imageUrl: banner.imageUrl || "",
      isActive: banner.isActive !== false,
      sortOrder: banner.sortOrder || 0,
    });
  };

  return (
    <section className="admin-banners">
      <h2 className="abn-title">Homepage banners</h2>

      {notice && <p className="abn-notice" role="status">{notice}</p>}
      {error && <p className="abn-error" role="alert">{error}</p>}

      <form className="abn-form" onSubmit={save}>
        <label htmlFor="abn-title">Title *</label>
        <input id="abn-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />

        <label htmlFor="abn-subtitle">Subtitle</label>
        <input id="abn-subtitle" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />

        <label htmlFor="abn-cta-label">Button label</label>
        <input id="abn-cta-label" value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} />

        <label htmlFor="abn-cta-href">Button link</label>
        <input id="abn-cta-href" value={form.ctaHref} onChange={(e) => setForm({ ...form, ctaHref: e.target.value })} placeholder="/shop/rudrakshas" />

        <label htmlFor="abn-image">Image URL</label>
        <input id="abn-image" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />

        <label htmlFor="abn-order">Sort order</label>
        <input
          id="abn-order"
          type="number"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
        />

        <label className="abn-check">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
          Show on the homepage
        </label>

        <div className="abn-actions">
          <button type="submit" className="abn-save" disabled={busy}>
            {busy ? "Saving..." : editingId ? "Save changes" : "Add banner"}
          </button>
          {editingId && (
            <button type="button" className="abn-cancel" onClick={() => { setEditingId(""); setForm(EMPTY); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <Loader label="Loading banners..." />
      ) : banners.length === 0 ? (
        <p className="abn-muted">No banners yet. The homepage shows its built-in hero until one is added.</p>
      ) : (
        <ul className="abn-list">
          {banners.map((banner) => (
            <li className="abn-item" key={banner.id}>
              <div className="abn-who">
                <strong>{banner.title}</strong>
                {banner.subtitle && <span className="abn-meta">{banner.subtitle}</span>}
                <span className="abn-meta">
                  Order {banner.sortOrder} · {banner.isActive ? "live" : "hidden"}
                </span>
              </div>
              <div className="abn-actions">
                <button type="button" className="abn-edit" onClick={() => startEdit(banner)}>Edit</button>
                <button type="button" className="abn-toggle" disabled={busy} onClick={() => toggle(banner)}>
                  {banner.isActive ? "Hide" : "Show"}
                </button>
                <button type="button" className="abn-delete" disabled={busy} onClick={() => remove(banner)}>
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

export default AdminBanners;
