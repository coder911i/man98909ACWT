import React, { useCallback, useEffect, useState } from "react";
import { deleteAddress, getAddresses, updateAddress } from "../../api/addressApi";
import "./AddressBook.css";
import Loader from "../../components/Loader/Loader";

const EMPTY = {
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
};

/**
 * Address book (PRD "My Account — addresses").
 *
 * Addresses could only be created, from checkout. The API has had update and
 * delete endpoints all along; nothing ever called them, so a customer could never
 * fix a wrong PIN or remove an old address.
 */
const AddressBook = ({ token }) => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const result = await getAddresses(token);
    if (result.ok) setAddresses(result.data?.addresses || result.data || []);
    else setError(result.message || "Could not load your addresses.");
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (address) => {
    setEditingId(address.uuid);
    setForm({
      fullName: address.fullName || "",
      phone: address.phone || "",
      line1: address.line1 || "",
      line2: address.line2 || "",
      landmark: address.landmark || "",
      city: address.city || "",
      state: address.state || "",
      pincode: address.pincode || "",
    });
  };

  const save = async () => {
    if (!form.fullName.trim() || !form.phone.trim() || !form.line1.trim() || !form.city.trim() || !form.state.trim()) {
      setError("Name, phone, address line, city and state are required.");
      return;
    }
    if (!/^\d{6}$/.test(form.pincode.trim())) {
      setError("Enter a 6-digit PIN code.");
      return;
    }

    setBusyId(editingId);
    setError("");
    const result = await updateAddress(editingId, form, token);
    setBusyId("");

    if (result.ok) {
      setEditingId("");
      setForm(EMPTY);
      load();
    } else {
      setError(result.message || "Could not save the address.");
    }
  };

  const remove = async (address) => {
    setBusyId(address.uuid);
    setError("");
    const result = await deleteAddress(address.uuid, token);
    setBusyId("");

    if (result.ok) load();
    else setError(result.message || "Could not remove the address.");
  };

  if (loading) return <Loader label="Loading your addresses..." />;

  return (
    <section className="address-book" aria-labelledby="ab-title">
      <h2 id="ab-title" className="ab-title">Addresses</h2>

      {error && <p className="ab-error" role="alert">{error}</p>}

      {addresses.length === 0 ? (
        <p className="ab-muted">No saved addresses yet. You can add one at checkout.</p>
      ) : (
        <ul className="ab-list">
          {addresses.map((address) => (
            <li key={address.uuid} className="ab-item">
              {editingId === address.uuid ? (
                <div className="ab-form">
                  <label htmlFor={`ab-name-${address.uuid}`}>Full name</label>
                  <input
                    id={`ab-name-${address.uuid}`}
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />

                  <label htmlFor={`ab-phone-${address.uuid}`}>Phone</label>
                  <input
                    id={`ab-phone-${address.uuid}`}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />

                  <label htmlFor={`ab-line1-${address.uuid}`}>Address</label>
                  <input
                    id={`ab-line1-${address.uuid}`}
                    value={form.line1}
                    onChange={(e) => setForm({ ...form, line1: e.target.value })}
                  />

                  <label htmlFor={`ab-city-${address.uuid}`}>City</label>
                  <input
                    id={`ab-city-${address.uuid}`}
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />

                  <label htmlFor={`ab-state-${address.uuid}`}>State</label>
                  <input
                    id={`ab-state-${address.uuid}`}
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />

                  <label htmlFor={`ab-pin-${address.uuid}`}>PIN code</label>
                  <input
                    id={`ab-pin-${address.uuid}`}
                    inputMode="numeric"
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "") })}
                  />

                  <div className="ab-actions">
                    <button type="button" className="ab-save" disabled={busyId === address.uuid} onClick={save}>
                      {busyId === address.uuid ? "Saving..." : "Save"}
                    </button>
                    <button type="button" className="ab-cancel" onClick={() => { setEditingId(""); setForm(EMPTY); }}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="ab-detail">
                    <strong>{address.fullName}</strong>
                    <span>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</span>
                    <span>{[address.city, address.state].filter(Boolean).join(", ")} — {address.pincode}</span>
                    <span className="ab-phone">{address.phone}</span>
                  </div>
                  <div className="ab-actions">
                    <button type="button" className="ab-edit" onClick={() => startEdit(address)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ab-delete"
                      disabled={busyId === address.uuid}
                      onClick={() => remove(address)}
                    >
                      {busyId === address.uuid ? "Removing..." : "Remove"}
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AddressBook;
