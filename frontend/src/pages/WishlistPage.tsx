import React from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';

export const WishlistPage: React.FC = () => {
  const { products, wishlist, toggleWishlist, addToCart, navigate } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-8">
        <div>
          <span className="font-label text-label-sm text-light-primary uppercase">Saved Artifacts</span>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
            Your Wishlist ({savedProducts.length})
          </h1>
        </div>

        {savedProducts.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-12 text-center flex flex-col items-center gap-4">
            <h2 className="font-headline text-headline-md">No Saved Artifacts Yet</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Tap the heart icon on any Rudraksh, gemstone, or Yantra to save it for later. Out-of-stock items remain saved here too.
            </p>
            <button
              type="button"
              onClick={() => navigate('shop')}
              className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
            >
              Explore Catalog
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {savedProducts.map((prod) => {
              const outOfStock = prod.stockStatus === 'out_of_stock' || prod.stock === 0;
              return (
                <article
                  key={prod.id}
                  className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col"
                >
                  <SmartImage imageKey={prod.imageKey} alt={prod.name} className="w-full h-52 object-cover" />
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-primary">{prod.graha}</span>
                        <span
                          className={`font-mono text-mono-sm ${
                            outOfStock ? 'text-error' : 'text-success'
                          }`}
                        >
                          {outOfStock ? 'Out of Stock' : `In Stock (${prod.stock})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('product', { productId: prod.id })}
                        className="font-title text-title-lg mt-1 text-left hover:text-light-primary"
                      >
                        {prod.name}
                      </button>
                      <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums block">
                        {formatINR(prod.price)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => {
                          addToCart(prod.id, { variantId: prod.variants[0]?.id });
                          navigate('cart');
                        }}
                        className="flex-1 rounded-full bg-light-primary text-light-on-primary py-2 font-label text-label-sm disabled:opacity-40"
                      >
                        {outOfStock ? 'Saved (Out of Stock)' : 'Move to Bag'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(prod.id)}
                        className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm text-error"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </StorefrontLayout>
  );
};
