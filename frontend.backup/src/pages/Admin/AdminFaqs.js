import React, { useCallback, useEffect, useState } from "react";
import BASE_URL from "../../config";
import "./AdminFaqs.css";
import Loader from "../../components/Loader/Loader";

const EMPTY = { category: "", question: "", answer: "", sortOrder: 0, isActive: true };

/**
 * Site FAQs (PRD "Banner and Content — FAQs", P1).
 */
const AdminFaqs = ({ token }) => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (path, options = {}) => {
      const response = await fetch(`${BASE_URL}/faqs${path}`, {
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
    if (result.ok) setEntries(result.data?.entries || []);
    else setError(result.message || "Could not load the FAQs.");
    setLoading(false);
  }, [call]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event) => {
    event.preventDefault();

    if (!form.category.trim() || !form.question.trim() || !form.answer.trim()) {
      setError("Category, question and answer are all required.");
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
      setNotice(editingId ? "FAQ updated." : "FAQ added.");
      setForm(EMPTY);
      setEditingId("");
      load();
    } else {
      setError(result.message || "Could not save the FAQ.");
    }
  };

  const toggle = async (entry) => {
    setBusy(true);
    const result = await call(`/admin/${entry.id}`, {
      method: "PUT",
      body: JSON.stringify({ isActive: !entry.isActive }),
    });
    setBusy(false);

    if (result.ok) load();
    else setError(result.message || "Could not change the FAQ.");
  };

  const remove = async (entry) => {
    setBusy(true);
    const result = await call(`/admin/${entry.id}`, { method: "DELETE" });
    setBusy(false);

    if (result.ok) {
      setNotice("FAQ deleted.");
      load();
    } else {
      setError(result.message || "Could not delete the FAQ.");
    }
  };

  const startEdit = (entry) => {
    setEditingId(entry.id);
    setForm({
      category: entry.category || "",
      question: entry.question || "",
      answer: entry.answer || "",
      sortOrder: entry.sortOrder || 0,
      isActive: entry.isActive !== false,
    });
  };

  return (
    <section className="admin-faqs">
      <h2 className="afq-title">Site FAQs</h2>

      {notice && <p className="afq-notice" role="status">{notice}</p>}
      {error && <p className="afq-error" role="alert">{error}</p>}

      <form className="afq-form" onSubmit={save}>
        <label htmlFor="afq-category">Category *</label>
        <input
          id="afq-category"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          placeholder="Shipping"
        />

        <label htmlFor="afq-question">Question *</label>
        <input
          id="afq-question"
          value={form.question}
          onChange={(e) => setForm({ ...form, question: e.target.value })}
        />

        <label htmlFor="afq-answer">Answer *</label>
        <textarea
          id="afq-answer"
          rows={4}
          value={form.answer}
          onChange={(e) => setForm({ ...form, answer: e.target.value })}
        />

        <label htmlFor="afq-order">Sort order</label>
        <input
          id="afq-order"
          type="number"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
        />

        <label className="afq-check">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
          Show on the FAQ page
        </label>

        <div className="afq-actions">
          <button type="submit" className="afq-save" disabled={busy}>
            {busy ? "Saving..." : editingId ? "Save changes" : "Add FAQ"}
          </button>
          {editingId && (
            <button type="button" className="afq-cancel" onClick={() => { setEditingId(""); setForm(EMPTY); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <Loader label="Loading FAQs..." />
      ) : entries.length === 0 ? (
        <p className="afq-muted">
          No FAQs saved yet. The FAQ page shows its built-in questions until one is added.
        </p>
      ) : (
        <ul className="afq-list">
          {entries.map((entry) => (
            <li className="afq-item" key={entry.id}>
              <div className="afq-who">
                <span className="afq-cat">{entry.category}</span>
                <strong>{entry.question}</strong>
                <span className="afq-meta">Order {entry.sortOrder} · {entry.isActive ? "live" : "hidden"}</span>
              </div>
              <div className="afq-actions">
                <button type="button" className="afq-edit" onClick={() => startEdit(entry)}>Edit</button>
                <button type="button" className="afq-toggle" disabled={busy} onClick={() => toggle(entry)}>
                  {entry.isActive ? "Hide" : "Show"}
                </button>
                <button type="button" className="afq-delete" disabled={busy} onClick={() => remove(entry)}>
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

export default AdminFaqs;
