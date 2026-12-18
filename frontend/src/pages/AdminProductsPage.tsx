import React, { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { CategoryConfig, Product, ProductCategory, PublishStatus } from '../types/store';

export const AdminProductsPage: React.FC = () => {
  const {
    products,
    categories,
    addProduct,
    updateProduct,
    duplicateProduct,
    deleteProduct,
    adjustStock,
    toggleCategoryVisibility,
    updateCategoryConfig,
  } = useStore();

  const [tab, setTab] = useState<'products' | 'categories' | 'inventory'>('products');
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [filterCat, setFilterCat] = useState<'All' | ProductCategory | 'Low Stock'>('All');
  const [search, setSearch] = useState('');

  // Quick Add SKU fields
  const [newTitle, setNewTitle] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newMrp, setNewMrp] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('Rudraksh');
  const [newNaturalStatus, setNewNaturalStatus] = useState<Product['authenticity']['naturalStatus']>('Natural');
  const [newCertAvail, setNewCertAvail] = useState(true);

  // Full Edit Product Modal
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [editingCat, setEditingCat] = useState<CategoryConfig | null>(null);

  const handleCreateSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newPrice) return;
    addProduct({
      name: newTitle,
      sku: newSku,
      price: Number(newPrice),
      mrp: newMrp ? Number(newMrp) : undefined,
      category: newCategory,
      naturalStatus: newNaturalStatus,
      certificateAvailable: newCertAvail,
    });
    setNewTitle('');
    setNewSku('');
    setNewPrice('');
    setNewMrp('');
    setShowAddPanel(false);
  };

  const handleExportProductsCsv = () => {
    const rows = [
      ['ID', 'SKU', 'Name', 'Category', 'MRP', 'Price', 'Total Stock', 'Status', 'Certificate'],
      ...products.map((p) => [
        p.id,
        p.sku,
        `"${p.name}"`,
        p.category,
        String(p.mrp),
        String(p.price),
        String(p.stock),
        p.publishStatus,
        p.certificateAvailable ? p.certNumber : 'Not Available',
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astro-logical-catalogue-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = products.filter((p) => {
    const matchesCat =
      filterCat === 'All'
        ? true
        : filterCat === 'Low Stock'
        ? p.stock <= 5
        : p.category === filterCat;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.variants.some((v) => v.sku.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  return (
    <AdminLayout
      title="Products, Categories, Variants & Inventory"
      subtitle="Unlimited categories/subcategories, per-variant SKU stock, authenticity & certificates"
      headerActions={
        <>
          <button
            type="button"
            onClick={handleExportProductsCsv}
            className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('products');
              setShowAddPanel((v) => !v);
            }}
            className="rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-lg hover:bg-light-secondary whitespace-nowrap"
          >
            + Add Product
          </button>
        </>
      }
    >
      {/* Module Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3">
        {[
          { id: 'products' as const, label: `Product Catalogue (${products.length})` },
          { id: 'inventory' as const, label: 'Variant & SKU Inventory Manager' },
          { id: 'categories' as const, label: `Categories & Subcategories (${categories.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 font-label text-label-sm whitespace-nowrap ${
              tab === t.id
                ? 'bg-light-primary text-light-on-primary'
                : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Add Product Panel */}
      {showAddPanel && (
        <form onSubmit={handleCreateSku} className="rounded-xl bg-light-surface border border-light-primary p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-light-on-surface">New Catalogue SKU</h2>
            <button type="button" onClick={() => setShowAddPanel(false)} className="font-label text-label-sm text-light-on-surface-variant">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Product Title"
              required
              className="md:col-span-2 rounded-md border border-light-outline-variant px-3.5 py-2 font-body text-body-md"
            />
            <input
              type="text"
              value={newSku}
              onChange={(e) => setNewSku(e.target.value)}
              placeholder="SKU (e.g. ALS-RUD-07)"
              className="rounded-md border border-light-outline-variant px-3.5 py-2 font-mono text-mono-sm"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <input
              type="number"
              value={newMrp}
              onChange={(e) => setNewMrp(e.target.value)}
              placeholder="MRP INR"
              className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
            <input
              type="number"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Selling Price INR"
              required
              className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-body text-body-md">
              <span>Status:</span>
              <select
                value={newNaturalStatus}
                onChange={(e) => setNewNaturalStatus(e.target.value as Product['authenticity']['naturalStatus'])}
                className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-body text-body-md"
              >
                <option value="Natural">Natural</option>
                <option value="Untreated">Untreated</option>
                <option value="Lab-Grown">Lab-Grown</option>
                <option value="Treated">Treated</option>
                <option value="Handcrafted">Handcrafted</option>
              </select>
            </label>
            <label className="flex items-center gap-2 font-body text-body-md">
              <input type="checkbox" checked={newCertAvail} onChange={(e) => setNewCertAvail(e.target.checked)} />
              <span>ISO Certificate Issued</span>
            </label>
            <button type="submit" className="ml-auto rounded-full bg-light-primary text-light-on-primary px-6 py-2 font-label text-label-sm">
              Save SKU
            </button>
          </div>
        </form>
      )}

      {/* Tab 1: Products Table with Edit / Duplicate / Delete */}
      {tab === 'products' && (
        <section className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
          <div className="px-6 py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'Rudraksh', 'Gemstones', 'Crystals', 'Bracelets', 'Pooja Essentials', 'Sacred Devotional Mist', 'Low Stock'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterCat(f)}
                  className={
                    filterCat === f
                      ? 'rounded-full bg-light-primary text-light-on-primary px-3.5 py-1 font-label text-label-sm whitespace-nowrap'
                      : 'rounded-full border border-light-outline-variant px-3.5 py-1 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap'
                  }
                >
                  {f}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU or name..."
              className="w-full sm:w-64 rounded-full border border-light-outline-variant px-4 py-2 font-body text-body-md"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                  <th className="py-3 px-5">Product</th>
                  <th className="py-3 px-5">SKU / Variants</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5">MRP / Price</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Actions</th>
                </tr>
              </thead>
              <tbody className="font-body text-body-md divide-y divide-light-outline-variant">
                {filtered.map((prod) => (
                  <tr key={prod.id} className="hover:bg-light-surface-container-low/50">
                    <td className="py-3 px-5 flex items-center gap-3">
                      <SmartImage imageKey={prod.imageKey} alt={prod.name} className="w-10 h-10 rounded-md object-cover shrink-0" />
                      <div>
                        <span className="font-title text-title-md block">{prod.name}</span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {prod.authenticity.naturalStatus} · {prod.certificateAvailable ? `Cert #${prod.certNumber}` : 'No Cert'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-5 font-mono text-mono-sm">
                      <div>{prod.sku}</div>
                      <div className="text-light-primary">{prod.variants.length} variants</div>
                    </td>
                    <td className="py-3 px-5">{prod.category}</td>
                    <td className="py-3 px-5 font-mono text-mono-sm tabular-nums">
                      <div>{formatINR(prod.price)}</div>
                      <div className="text-light-on-surface-variant line-through">{formatINR(prod.mrp)}</div>
                    </td>
                    <td className="py-3 px-5">
                      <span className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${prod.publishStatus === 'published' ? 'bg-success/15 text-success' : 'bg-light-surface-container-low border border-light-outline-variant'}`}>
                        {prod.publishStatus}
                      </span>
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setEditingProd(prod)} className="font-label text-label-sm text-light-primary hover:underline">
                          Edit
                        </button>
                        <button type="button" onClick={() => duplicateProduct(prod.id)} className="font-label text-label-sm text-light-on-surface-variant hover:underline">
                          Duplicate
                        </button>
                        <button type="button" onClick={() => deleteProduct(prod.id)} className="font-label text-label-sm text-error hover:underline">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Per-Variant & Bead Size / Bracelet Size Inventory Manager */}
      {tab === 'inventory' && (
        <section className="flex flex-col gap-4">
          {products.map((prod) => (
            <div key={prod.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">{prod.name}</h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    Base SKU: {prod.sku} · Combined Stock: {prod.stock} units
                  </span>
                </div>
                <span className={`rounded-full px-3 py-1 font-label text-label-sm ${prod.stock <= 4 ? 'bg-error/10 text-error' : 'bg-success/15 text-success'}`}>
                  {prod.stockStatus}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {prod.variants.map((v) => (
                  <div key={v.id} className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-title-md truncate">{v.label}</p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant">
                        {v.sku} · {formatINR(v.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-mono text-mono-sm tabular-nums ${v.stock <= 3 ? 'text-error' : 'text-success'}`}>
                        {v.stock} qty
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustStock(prod.id, -1, v.id)}
                        className="w-7 h-7 rounded border border-light-outline-variant bg-light-surface font-mono"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustStock(prod.id, 1, v.id)}
                        className="w-7 h-7 rounded border border-light-outline-variant bg-light-surface font-mono"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Tab 3: Category & Subcategory Management */}
      {tab === 'categories' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {categories.map((cat) => (
            <article key={cat.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-mono-sm text-light-primary">Order #{cat.order}</span>
                  <h2 className="font-title text-title-lg text-light-on-surface">{cat.label}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCategoryVisibility(cat.id)}
                    className={`rounded-full px-3 py-1 font-label text-label-sm ${cat.visible ? 'bg-success/15 text-success' : 'bg-error/10 text-error'}`}
                  >
                    {cat.visible ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCat(cat)}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Edit
                  </button>
                </div>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">{cat.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {cat.subcategories.map((sub) => (
                  <span key={sub} className="rounded-full bg-light-surface-container-low border border-light-outline-variant px-2.5 py-0.5 font-mono text-mono-sm">
                    {sub}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Edit Product Modal (Authenticity, Cert, Publish, Specs, Variants) */}
      {editingProd && (
        <div className="fixed inset-0 z-50 bg-space-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
              <h2 className="font-headline text-headline-md">Edit Product — {editingProd.sku}</h2>
              <button type="button" onClick={() => setEditingProd(null)} className="font-label text-label-sm text-light-on-surface-variant">
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Product Name</span>
                <input
                  type="text"
                  value={editingProd.name}
                  onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Publish Status</span>
                <select
                  value={editingProd.publishStatus}
                  onChange={(e) => setEditingProd({ ...editingProd, publishStatus: e.target.value as PublishStatus })}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="hidden">Hidden</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">MRP (INR)</span>
                <input
                  type="number"
                  value={editingProd.mrp}
                  onChange={(e) => setEditingProd({ ...editingProd, mrp: Number(e.target.value) || 0 })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Selling Price (INR)</span>
                <input
                  type="number"
                  value={editingProd.price}
                  onChange={(e) => setEditingProd({ ...editingProd, price: Number(e.target.value) || 0 })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Authenticity Status</span>
                <select
                  value={editingProd.authenticity.naturalStatus}
                  onChange={(e) =>
                    setEditingProd({
                      ...editingProd,
                      authenticity: { ...editingProd.authenticity, naturalStatus: e.target.value as Product['authenticity']['naturalStatus'] },
                    })
                  }
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
                >
                  <option value="Natural">Natural</option>
                  <option value="Untreated">Untreated</option>
                  <option value="Lab-Grown">Lab-Grown</option>
                  <option value="Treated">Treated</option>
                  <option value="Handcrafted">Handcrafted</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Lab Certificate Number</span>
                <input
                  type="text"
                  value={editingProd.certNumber}
                  onChange={(e) => setEditingProd({ ...editingProd, certNumber: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 font-body text-body-md">
              <input
                type="checkbox"
                checked={Boolean(editingProd.isNewArrival)}
                onChange={(e) => setEditingProd({ ...editingProd, isNewArrival: e.target.checked })}
              />
              <span>Mark as New Arrival on Homepage</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Origin &amp; Testing Details (Only verifiable facts)</span>
              <textarea
                rows={2}
                value={editingProd.authenticity.testingInfo}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    authenticity: { ...editingProd.authenticity, testingInfo: e.target.value },
                  })
                }
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditingProd(null)} className="rounded-full border border-light-outline-variant px-5 py-2 font-label text-label-sm">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateProduct(editingProd);
                  setEditingProd(null);
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-6 py-2 font-label text-label-sm"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Category Modal */}
      {editingCat && (
        <div className="fixed inset-0 z-50 bg-space-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-md">Edit Category: {editingCat.label}</h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Description</span>
              <input
                type="text"
                value={editingCat.description}
                onChange={(e) => setEditingCat({ ...editingCat, description: e.target.value })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Subcategories (comma-separated)</span>
              <input
                type="text"
                value={editingCat.subcategories.join(', ')}
                onChange={(e) =>
                  setEditingCat({
                    ...editingCat,
                    subcategories: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCat(null)} className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateCategoryConfig(editingCat);
                  setEditingCat(null);
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm"
              >
                Save Category
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
