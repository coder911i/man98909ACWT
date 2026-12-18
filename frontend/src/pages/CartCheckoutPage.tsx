import React, { useEffect, useMemo, useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { calculateGstBreakdown } from '../services/apiClient';
import { Order, PaymentMethod, PinServiceabilityResult } from '../types/store';

const INDIAN_STATES = [
  { name: 'Uttar Pradesh', code: 'UP' },
  { name: 'Delhi', code: 'DL' },
  { name: 'Maharashtra', code: 'MH' },
  { name: 'Karnataka', code: 'KA' },
  { name: 'Tamil Nadu', code: 'TN' },
  { name: 'Telangana', code: 'TS' },
  { name: 'Gujarat', code: 'GJ' },
  { name: 'Rajasthan', code: 'RJ' },
  { name: 'West Bengal', code: 'WB' },
  { name: 'Haryana', code: 'HR' },
  { name: 'Punjab', code: 'PB' },
  { name: 'Uttarakhand', code: 'UK' },
  { name: 'Kerala', code: 'KL' },
  { name: 'Madhya Pradesh', code: 'MP' },
  { name: 'Bihar', code: 'BR' },
  { name: 'Assam', code: 'AS' },
];

export const CartCheckoutPage: React.FC = () => {
  const {
    cart,
    buyNowItem,
    clearBuyNow,
    products,
    coupons,
    addresses,
    profile,
    settings,
    shippingRules,
    updateCartQuantity,
    setCartQuantityDirect,
    removeFromCart,
    verifyPinCode,
    placeOrder,
    retryOrderPayment,
    signInWithGoogle,
    signInWithOtp,
    navigate,
  } = useStore();

  const [useBuyNowMode, setUseBuyNowMode] = useState<boolean>(Boolean(buyNowItem));
  useEffect(() => {
    setUseBuyNowMode(Boolean(buyNowItem));
  }, [buyNowItem]);

  const activeCartLines = useBuyNowMode && buyNowItem ? [buyNowItem] : cart;

  const items = useMemo(
    () =>
      activeCartLines
        .map((item) => {
          const prod = products.find((p) => p.id === item.productId);
          return prod ? { item, prod } : null;
        })
        .filter(Boolean) as { item: (typeof activeCartLines)[number]; prod: (typeof products)[number] }[],
    [activeCartLines, products]
  );

  const subtotal = items.reduce((sum, x) => sum + x.item.unitPrice * x.item.quantity, 0);
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];

  // Customer & OTP verification state
  const [customerName, setCustomerName] = useState(profile.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(profile.phone || '');
  const [customerEmail, setCustomerEmail] = useState(profile.email || '');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(profile.isSignedIn);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (profile.isSignedIn) {
      setOtpVerified(true);
      if (profile.fullName) setCustomerName(profile.fullName);
      if (profile.phone) setCustomerPhone(profile.phone);
      if (profile.email) setCustomerEmail(profile.email);
    }
  }, [profile]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((r) => Math.max(0, r - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  // Shipping & billing addresses
  const [street, setStreet] = useState(defaultAddress?.street || '28 Shastri Nagar, Near Shiv Chowk');
  const [city, setCity] = useState(defaultAddress?.city || 'New Delhi');
  const [stateName, setStateName] = useState(defaultAddress?.state || 'Delhi');
  const [stateCode, setStateCode] = useState(defaultAddress?.stateCode || 'DL');
  const [pincode, setPincode] = useState(defaultAddress?.pincode || '110001');
  const [pinResult, setPinResult] = useState<PinServiceabilityResult>(() =>
    verifyPinCode(defaultAddress?.pincode || '110001', subtotal || 2100)
  );
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState('');

  // Re-evaluate shipping when subtotal changes
  useEffect(() => {
    if (pincode.replace(/\D/g, '').length === 6) {
      setPinResult(verifyPinCode(pincode, subtotal));
    }
  }, [subtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCheckPin = (value?: string) => {
    const clean = (value ?? pincode).replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    const res = verifyPinCode(clean, subtotal);
    setPinResult(res);
    if (res.serviceable) {
      setCity(res.city);
      setStateName(res.state);
      setStateCode(res.stateCode);
    }
  };

  // Coupons & Discounts
  const [couponInput, setCouponInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const activeCoupon = appliedCode
    ? coupons.find(
        (c) =>
          c.active &&
          c.code.toUpperCase() === appliedCode.toUpperCase() &&
          subtotal >= c.minOrderValue &&
          c.redemptions < c.usageLimit
      )
    : undefined;

  const couponDiscount = activeCoupon
    ? activeCoupon.type === 'free_shipping'
      ? 0
      : activeCoupon.type === 'fixed'
      ? activeCoupon.fixedAmount ?? 0
      : Math.round((subtotal * activeCoupon.discountPercent) / 100)
    : 0;

  const googleFirstDiscount =
    profile.authProvider === 'Google OAuth' && profile.googleFirstDiscountEligible
      ? Math.round((subtotal - couponDiscount) * 0.05)
      : 0;

  const shippingFee = activeCoupon?.type === 'free_shipping' ? 0 : pinResult.serviceable ? pinResult.shippingFee : 0;

  // Payment Method
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const codFee = paymentMethod === 'COD' && pinResult.codAvailable ? pinResult.codFee : 0;
  const totalPayable = Math.max(0, subtotal - couponDiscount - googleFirstDiscount + shippingFee + codFee);
  const gst = calculateGstBreakdown(totalPayable, stateCode || 'UP', settings.defaultGstPercent);

  const [simulateFailure, setSimulateFailure] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);
  const [failedOrder, setFailedOrder] = useState<Order | null>(null);
  const [retryMethod, setRetryMethod] = useState<PaymentMethod>('UPI');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = coupons.find((c) => c.code.toUpperCase() === code);
    if (!match || !match.active) {
      setCouponError('Invalid or inactive promo code. Try COSMOS10, RUDRA15, or FREESHIP.');
      setAppliedCode(null);
      return;
    }
    if (subtotal < match.minOrderValue) {
      setCouponError(`Minimum order value of ${formatINR(match.minOrderValue)} required for ${match.code}.`);
      setAppliedCode(null);
      return;
    }
    if (match.redemptions >= match.usageLimit) {
      setCouponError(`Usage limit reached for ${match.code}.`);
      setAppliedCode(null);
      return;
    }
    setCouponError(null);
    setAppliedCode(match.code);
  };

  const handleSendOtp = () => {
    const digits = customerPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setOtpMessage('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setOtpSent(true);
    setResendTimer(30);
    setOtpMessage('OTP sent via registered SMS route. Enter demo verification code 1234.');
  };

  const handleVerifyOtp = () => {
    if (otpCode.trim() !== '1234') {
      setOtpMessage('Incorrect OTP. Enter studio verification code 1234.');
      return;
    }
    setOtpVerified(true);
    setOtpMessage('Mobile verified via OTP. You may proceed as guest or registered customer.');
    signInWithOtp(customerPhone, customerName);
  };

  const handleSelectSavedAddress = (addrId: string) => {
    const addr = addresses.find((a) => a.id === addrId);
    if (!addr) return;
    setStreet(addr.street);
    setCity(addr.city);
    setStateName(addr.state);
    setStateCode(addr.stateCode);
    setPincode(addr.pincode);
    setPinResult(verifyPinCode(addr.pincode, subtotal));
  };

  const handleCheckout = () => {
    if (isPlacing) return;
    setCheckoutError(null);
    if (!customerName.trim() || !customerPhone.trim() || !customerEmail.trim()) {
      setCheckoutError('Please complete your name, mobile number, and email address.');
      return;
    }
    if (!otpVerified) {
      setCheckoutError('Please verify your mobile OTP (or sign in via Google) before placing the order.');
      return;
    }
    if (!street.trim() || !city.trim() || !pinResult.serviceable) {
      setCheckoutError(pinResult.serviceable ? 'Please enter your complete delivery street address.' : pinResult.message);
      return;
    }
    if (paymentMethod === 'COD' && !pinResult.codAvailable) {
      setCheckoutError(`COD unavailable for PIN ${pincode} or order values above ${formatINR(shippingRules.codMaxOrderValue)}.`);
      return;
    }

    setIsPlacing(true);
    const shippingFull = `${street.trim()}, ${city.trim()}, ${stateName} (${stateCode}) - ${pincode}`;
    const billingFull = billingSameAsShipping ? shippingFull : billingAddress.trim() || shippingFull;

    const result = placeOrder({
      customerName,
      customerPhone,
      customerEmail,
      shippingAddressText: shippingFull,
      billingAddressText: billingFull,
      city,
      state: stateName,
      stateCode,
      pincode,
      paymentMethod,
      couponCode: activeCoupon?.code,
      applyGoogleDiscount: googleFirstDiscount > 0,
      simulatePaymentFailure: simulateFailure,
      useBuyNowOnly: useBuyNowMode && Boolean(buyNowItem),
    });

    setIsPlacing(false);
    if (!result.ok) {
      if (result.paymentFailedOrder) {
        setFailedOrder(result.paymentFailedOrder);
      }
      setCheckoutError(result.error || 'Unable to process order.');
      return;
    }
    if (result.order) {
      setFailedOrder(null);
      setConfirmedOrder(result.order);
    }
  };

  const handleRetryPayment = () => {
    if (!failedOrder) return;
    const retried = retryOrderPayment(failedOrder.id, retryMethod);
    if (retried) {
      setFailedOrder(null);
      setCheckoutError(null);
      setConfirmedOrder(retried);
    }
  };

  if (confirmedOrder) {
    return (
      <StorefrontLayout>
        <main className="flex-1 max-w-[920px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-6">
          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-8 flex flex-col gap-6">
            <div className="text-center flex flex-col items-center gap-2">
              <span className="w-14 h-14 rounded-full bg-success/15 text-success flex items-center justify-center">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  verified
                </span>
              </span>
              <span className="font-mono text-mono-md text-light-primary">
                Order {confirmedOrder.id} · {confirmedOrder.status}
              </span>
              <h1 className="font-display text-display-md-mobile text-light-on-surface">
                Thank You, {confirmedOrder.customerName}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-xl">
                Confirmation &amp; automated GST Tax Invoice queued for dispatch via {confirmedOrder.courierName}. Payment:{' '}
                <strong>{confirmedOrder.paymentMethod}</strong> ({confirmedOrder.paymentStatus}).
              </p>
            </div>

            {/* Line Item Consistency Check Summary (5 Mukhi + 8 mm / SKU / Qty / Price) */}
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-2">
                <span className="font-label text-label-sm text-light-primary uppercase">Confirmed Items</span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  TXN: {confirmedOrder.transactionId}
                </span>
              </div>
              {confirmedOrder.items.map((line) => (
                <div key={line.sku} className="flex items-center justify-between gap-4 py-1.5 border-b border-light-outline-variant/60 last:border-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartImage imageKey={line.imageKey} alt={line.name} className="w-12 h-12 rounded-md object-cover shrink-0" />
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">
                        {line.name} — {line.variantLabel}
                      </p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant">
                        SKU: {line.sku} · Qty: {line.quantity} · Unit: {formatINR(line.unitPrice)}
                        {line.customNotes ? ` · ${line.customNotes}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-mono-md tabular-nums shrink-0">
                    {formatINR(line.unitPrice * line.quantity)}
                  </span>
                </div>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-light-outline-variant font-body text-body-md">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">Deliver To</span>
                  <p className="text-light-on-surface mt-0.5">{confirmedOrder.shippingAddressText}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">Subtotal</span>
                    <span className="font-mono tabular-nums">{formatINR(confirmedOrder.subtotal)}</span>
                  </div>
                  {confirmedOrder.couponDiscount > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Coupon ({confirmedOrder.couponCode})</span>
                      <span className="font-mono tabular-nums">-{formatINR(confirmedOrder.couponDiscount)}</span>
                    </div>
                  )}
                  {confirmedOrder.firstSignInDiscount > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Google 5% First Sign-in Discount</span>
                      <span className="font-mono tabular-nums">-{formatINR(confirmedOrder.firstSignInDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-light-on-surface-variant">
                    <span>
                      {confirmedOrder.igstAmount > 0
                        ? `IGST (Included @ ${settings.defaultGstPercent}%)`
                        : `CGST + SGST (Included)`}
                    </span>
                    <span className="font-mono tabular-nums">{formatINR(confirmedOrder.gstAmount)}</span>
                  </div>
                  <div className="flex justify-between font-title text-title-md pt-1 border-t border-light-outline-variant">
                    <span>Total Payable</span>
                    <span className="font-mono tabular-nums">{formatINR(confirmedOrder.amount)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowInvoiceModal(true)}
                className="rounded-full border border-light-primary text-light-primary px-6 py-2.5 font-label text-label-lg hover:bg-light-primary-container inline-flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  receipt_long
                </span>
                View / Print GST Invoice
              </button>
              <button
                type="button"
                onClick={() => navigate('orders')}
                className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg hover:bg-light-secondary"
              >
                Track in My Orders
              </button>
              <button
                type="button"
                onClick={() => navigate('shop')}
                className="rounded-full border border-light-outline-variant px-6 py-2.5 font-label text-label-lg hover:bg-light-surface-container-low"
              >
                Continue Shopping
              </button>
            </div>
          </section>

          {/* Printable GST Tax Invoice Modal */}
          {showInvoiceModal && (
            <div className="fixed inset-0 z-50 bg-space-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
              <div className="w-full max-w-2xl rounded-xl bg-light-surface border border-light-outline-variant p-6 md:p-8 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between border-b border-light-outline-variant pb-4">
                  <div>
                    <span className="font-label text-label-sm text-light-primary uppercase">GST Tax Invoice</span>
                    <h2 className="font-headline text-headline-md text-light-on-surface mt-0.5">{settings.businessLegalName}</h2>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant">
                      GSTIN: {settings.gstin} · {settings.dispatchAddress}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInvoiceModal(false)}
                    className="w-9 h-9 rounded-full border border-light-outline-variant flex items-center justify-center"
                    aria-label="Close invoice"
                  >
                    <span className="material-symbols-outlined text-title-md">close</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-4 text-body-md">
                  <div>
                    <span className="font-label text-label-sm text-light-on-surface-variant">Invoice &amp; Order</span>
                    <p className="font-mono text-mono-md">INV-{confirmedOrder.id.replace('#', '')}</p>
                    <p className="font-body text-light-on-surface-variant">Date: {confirmedOrder.placedDate}</p>
                  </div>
                  <div>
                    <span className="font-label text-label-sm text-light-on-surface-variant">Billed / Shipped To</span>
                    <p className="font-title text-title-md">{confirmedOrder.customerName}</p>
                    <p className="text-light-on-surface-variant">{confirmedOrder.shippingAddressText}</p>
                  </div>
                </div>
                <table className="w-full text-left border-collapse border-y border-light-outline-variant text-body-md">
                  <thead>
                    <tr className="border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                      <th className="py-2">Item &amp; SKU</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Rate</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {confirmedOrder.items.map((line) => (
                      <tr key={line.sku} className="border-b border-light-outline-variant/50">
                        <td className="py-2.5">
                          <div className="font-title text-title-md">{line.name} ({line.variantLabel})</div>
                          <div className="font-mono text-mono-sm text-light-on-surface-variant">SKU: {line.sku} · HSN 7103</div>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{line.quantity}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(line.unitPrice)}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(line.unitPrice * line.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex flex-col gap-1 text-body-md ml-auto w-full sm:w-72">
                  {confirmedOrder.cgstAmount > 0 ? (
                    <>
                      <div className="flex justify-between">
                        <span>CGST (1.5%)</span>
                        <span className="font-mono tabular-nums">{formatINR(confirmedOrder.cgstAmount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST (1.5%)</span>
                        <span className="font-mono tabular-nums">{formatINR(confirmedOrder.sgstAmount)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between">
                      <span>IGST (3% Place-of-Supply)</span>
                      <span className="font-mono tabular-nums">{formatINR(confirmedOrder.igstAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-title text-title-md border-t border-light-outline-variant pt-2">
                    <span>Grand Total</span>
                    <span className="font-mono tabular-nums">{formatINR(confirmedOrder.amount)}</span>
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
                  >
                    Print / Save PDF Invoice
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Guest &amp; Authenticated Checkout</span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              {useBuyNowMode && buyNowItem ? 'Express Buy Now Checkout' : 'Your Sacred Bag & Checkout'}
            </h1>
          </div>
          {buyNowItem && (
            <div className="flex items-center gap-2 rounded-full border border-light-primary bg-light-primary-container px-4 py-1.5">
              <span className="font-label text-label-sm text-light-on-primary-container">
                Buy Now mode active (existing cart preserved: {cart.length} items)
              </span>
              <button
                type="button"
                onClick={() => {
                  clearBuyNow();
                  setUseBuyNowMode(false);
                }}
                className="font-label text-label-sm text-light-primary underline"
              >
                Switch to Full Bag
              </button>
            </div>
          )}
        </div>

        {/* Held Payment Failure Retry Card */}
        {failedOrder && (
          <section className="rounded-xl border-2 border-error bg-error/5 p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-label text-label-sm text-error uppercase">Payment Interrupted — Order Held Securely</span>
                <h2 className="font-headline text-headline-md text-light-on-surface mt-0.5">
                  Retry Payment for {failedOrder.id} ({formatINR(failedOrder.amount)})
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Your bag and details are preserved. Pick a payment method below to complete payment without creating a duplicate order.
                </p>
              </div>
              <span className="font-mono text-mono-md text-error tabular-nums">Held · 15:00 window</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {(['UPI', 'Card', 'NetBanking', 'COD'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRetryMethod(m)}
                  className={`rounded-full px-4 py-2 font-label text-label-sm border ${
                    retryMethod === m
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'border-light-outline-variant bg-light-surface text-light-on-surface'
                  }`}
                >
                  {m === 'COD' ? 'Cash on Delivery' : m}
                </button>
              ))}
              <button
                type="button"
                onClick={handleRetryPayment}
                className="ml-auto rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg hover:bg-light-secondary"
              >
                Retry Payment Now
              </button>
            </div>
          </section>
        )}

        {items.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-12 flex flex-col items-center text-center gap-4">
            <h2 className="font-headline text-headline-md">Your Bag is Empty</h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Explore Nepal Rudraksh beads, untreated Jyotish Sapphires, Crystal bracelets, and consecrated Yantras.
            </p>
            <button
              type="button"
              onClick={() => navigate('shop')}
              className="rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-lg"
            >
              Explore Shop
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Cart Lines + Guest/OTP + Address + Payment Method */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* Line Items */}
              <section className="flex flex-col gap-3">
                {items.map(({ item, prod }) => {
                  const variant = prod.variants.find((v) => v.id === item.variantId);
                  const maxStock = Math.min(prod.maxQty || 10, variant?.stock ?? prod.stock);
                  return (
                    <article
                      key={item.lineId}
                      className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <SmartImage
                        imageKey={item.imageKey}
                        alt={`${prod.name} ${item.variantLabel}`}
                        className="w-20 h-20 rounded-lg object-cover shrink-0 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate('product', { productId: prod.id })}
                          className="font-title text-title-md text-light-on-surface hover:text-light-primary text-left"
                        >
                          {prod.name}
                        </button>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          Variant: <strong>{item.variantLabel}</strong> · SKU:{' '}
                          <span className="font-mono text-mono-sm text-light-primary">{item.sku}</span>
                        </p>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant mt-0.5">
                          Unit: {formatINR(item.unitPrice)}
                          {item.unitMrp > item.unitPrice && (
                            <span className="line-through ml-2">{formatINR(item.unitMrp)}</span>
                          )}
                          {item.energizeRequested && ' · Prana Pratishtha Included'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {!useBuyNowMode && (
                          <div className="inline-flex items-center border border-light-outline-variant rounded-full bg-light-surface-container-low">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.lineId, -1)}
                              aria-label="Decrease quantity"
                              className="px-3 py-1 font-mono text-mono-md hover:bg-light-surface rounded-l-full"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={prod.minQty || 1}
                              max={maxStock}
                              value={item.quantity}
                              onChange={(e) => setCartQuantityDirect(item.lineId, Number(e.target.value) || 1)}
                              aria-label="Direct quantity"
                              className="w-12 text-center font-mono text-mono-md tabular-nums bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.lineId, 1)}
                              aria-label="Increase quantity"
                              className="px-3 py-1 font-mono text-mono-md hover:bg-light-surface rounded-r-full"
                            >
                              +
                            </button>
                          </div>
                        )}
                        {useBuyNowMode && (
                          <span className="font-mono text-mono-md tabular-nums px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
                            Qty: {item.quantity}
                          </span>
                        )}
                        <span className="font-mono text-mono-md tabular-nums w-24 text-right font-semibold">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                        {!useBuyNowMode && (
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.lineId)}
                            aria-label="Remove item"
                            className="text-light-on-surface-variant hover:text-error"
                          >
                            <span className="material-symbols-outlined text-title-md">delete_outline</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>

              {/* Step 1: Customer Identity & Google 5% / Mobile OTP */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
                  <div>
                    <span className="font-label text-label-sm text-light-primary uppercase">Step 1 · Guest or Signed-In</span>
                    <h2 className="font-headline text-headline-md text-light-on-surface">Customer Details &amp; OTP</h2>
                  </div>
                  {profile.authProvider !== 'Google OAuth' ? (
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="rounded-full border border-light-primary bg-light-primary-container text-light-on-primary-container px-4 py-2 font-label text-label-sm hover:bg-light-primary hover:text-light-on-primary transition-colors whitespace-nowrap"
                    >
                      Sign in with Google · Unlock 5% First Sign-in Discount
                    </button>
                  ) : (
                    <span className="rounded-full bg-success/15 text-success px-3 py-1 font-label text-label-sm">
                      Google OAuth Signed In {profile.googleFirstDiscountEligible ? '· 5% Discount Active' : ''}
                    </span>
                  )}
                </div>

                <p className="font-body text-body-md text-light-on-surface-variant">
                  Account creation is never mandatory — complete your order seamlessly as a guest after quick mobile OTP verification.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">Full Name *</span>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Aarav Kulkarni"
                      className="rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">Email Address (for GST Invoice) *</span>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md"
                    />
                  </label>
                </div>

                <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                    <label className="flex-1 flex flex-col gap-1">
                      <span className="font-label text-label-sm">Mobile Number (10-digit India) *</span>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          setOtpVerified(false);
                        }}
                        placeholder="+91 98765 43210"
                        className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2 font-mono text-mono-md"
                      />
                    </label>
                    {!otpVerified && (
                      <button
                        type="button"
                        disabled={resendTimer > 0}
                        onClick={handleSendOtp}
                        className="rounded-full border border-light-primary text-light-primary px-5 py-2 font-label text-label-sm hover:bg-light-primary-container disabled:opacity-50 whitespace-nowrap"
                      >
                        {resendTimer > 0 ? `Resend in ${resendTimer}s` : otpSent ? 'Resend OTP' : 'Send OTP'}
                      </button>
                    )}
                    {otpVerified && (
                      <span className="rounded-full bg-success/15 text-success px-4 py-2 font-label text-label-sm whitespace-nowrap">
                        OTP Verified
                      </span>
                    )}
                  </div>

                  {otpSent && !otpVerified && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={4}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 4-digit OTP (1234)"
                        className="w-52 rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-md"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm"
                      >
                        Verify OTP
                      </button>
                    </div>
                  )}
                  {otpMessage && (
                    <p className={`font-body text-body-md ${otpVerified ? 'text-success' : 'text-light-on-surface-variant'}`}>
                      {otpMessage}
                    </p>
                  )}
                </div>
              </section>

              {/* Step 2: Shipping & Billing + 6-digit PIN Check */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                  <div>
                    <span className="font-label text-label-sm text-light-primary uppercase">Step 2 · Insured Delivery</span>
                    <h2 className="font-headline text-headline-md text-light-on-surface">Shipping &amp; Billing Address</h2>
                  </div>
                  {addresses.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {addresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleSelectSavedAddress(addr.id)}
                          className={`rounded-full px-3 py-1 font-label text-label-sm border ${
                            pincode === addr.pincode && street === addr.street
                              ? 'border-light-primary bg-light-primary-container text-light-primary'
                              : 'border-light-outline-variant text-light-on-surface-variant'
                          }`}
                        >
                          Use {addr.label} ({addr.pincode})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                  <label className="sm:col-span-5 flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">6-Digit Delivery PIN Code *</span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => handleCheckPin(e.target.value)}
                        placeholder="e.g. 110001"
                        className="flex-1 rounded-md border border-light-outline-variant px-3.5 py-2.5 font-mono text-mono-md tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => handleCheckPin(pincode)}
                        className="rounded-md border border-light-primary text-light-primary px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
                      >
                        Check PIN
                      </button>
                    </div>
                  </label>
                  <label className="sm:col-span-4 flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">City *</span>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md"
                    />
                  </label>
                  <label className="sm:col-span-3 flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">State (GST Place of Supply)</span>
                    <select
                      value={stateCode}
                      onChange={(e) => {
                        const sel = INDIAN_STATES.find((s) => s.code === e.target.value);
                        setStateCode(e.target.value);
                        if (sel) setStateName(sel.name);
                      }}
                      className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md"
                    >
                      {INDIAN_STATES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div
                  className={`rounded-lg px-4 py-2.5 font-body text-body-md ${
                    pinResult.serviceable ? 'bg-success/10 text-success' : 'bg-error/10 text-error'
                  }`}
                >
                  {pinResult.message} · {pinResult.serviceable && `${pinResult.courierName} · COD ${pinResult.codAvailable ? 'Available' : 'Unavailable'}`}
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">House / Street / Landmark *</span>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md"
                  />
                </label>

                <label className="flex items-center gap-2 font-body text-body-md text-light-on-surface-variant">
                  <input
                    type="checkbox"
                    checked={billingSameAsShipping}
                    onChange={(e) => setBillingSameAsShipping(e.target.checked)}
                    className="rounded border-light-outline text-light-primary"
                  />
                  <span>Billing address same as shipping address</span>
                </label>

                {!billingSameAsShipping && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm">Billing Street, City &amp; PIN</span>
                    <input
                      type="text"
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      placeholder="Full billing address for GST Invoice"
                      className="rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md"
                    />
                  </label>
                )}
              </section>

              {/* Step 3: Payment Methods (India) */}
              <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
                <div className="border-b border-light-outline-variant pb-3">
                  <span className="font-label text-label-sm text-light-primary uppercase">Step 3 · Encrypted Gateway</span>
                  <h2 className="font-headline text-headline-md text-light-on-surface">Payment Method</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'UPI' as PaymentMethod, label: 'UPI (Google Pay / PhonePe / BHIM)', desc: 'Intent & collect flow via gateway' },
                    { id: 'Card' as PaymentMethod, label: 'Debit & Credit Cards', desc: 'Gateway-hosted capture · zero card storage' },
                    { id: 'NetBanking' as PaymentMethod, label: 'Net Banking & Supported Wallets', desc: 'All major Indian banks supported' },
                    {
                      id: 'COD' as PaymentMethod,
                      label: `Cash on Delivery (+${formatINR(pinResult.codFee)})`,
                      desc: pinResult.codAvailable
                        ? `Available for PIN ${pincode}`
                        : `Unavailable above ${formatINR(shippingRules.codMaxOrderValue)} or remote PIN`,
                      disabled: !pinResult.codAvailable,
                    },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={m.disabled}
                      onClick={() => setPaymentMethod(m.id)}
                      className={`rounded-xl border p-4 text-left flex flex-col gap-1 transition-colors ${
                        paymentMethod === m.id
                          ? 'border-light-primary bg-light-primary-container'
                          : 'border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low'
                      } disabled:opacity-45 disabled:cursor-not-allowed`}
                    >
                      <span className="font-title text-title-md text-light-on-surface">{m.label}</span>
                      <span className="font-body text-body-md text-light-on-surface-variant">{m.desc}</span>
                    </button>
                  ))}
                </div>

                {paymentMethod !== 'COD' && (
                  <label className="flex items-center gap-2 font-mono text-mono-sm text-light-on-surface-variant pt-1">
                    <input
                      type="checkbox"
                      checked={simulateFailure}
                      onChange={(e) => setSimulateFailure(e.target.checked)}
                      className="rounded border-light-outline"
                    />
                    <span>QA Demo: Simulate Gateway Timeout / Failure (tests order hold &amp; payment retry)</span>
                  </label>
                )}
              </section>
            </div>

            {/* Right Column: Order Summary, Coupon & GST Breakdown */}
            <aside className="lg:col-span-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-col gap-5 sticky top-24">
              <h2 className="font-headline text-headline-md text-light-on-surface">Order &amp; Tax Summary</h2>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="COSMOS10 / RUDRA15 / FREESHIP"
                  className="flex-1 rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-sm uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="rounded-md border border-light-primary text-light-primary px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
                >
                  Apply
                </button>
              </div>
              {couponError && <p className="font-body text-body-md text-error">{couponError}</p>}
              {activeCoupon && (
                <div className="flex items-center justify-between font-mono text-mono-sm text-success">
                  <span>{activeCoupon.code} applied</span>
                  <button
                    type="button"
                    onClick={() => setAppliedCode(null)}
                    className="underline text-light-on-surface-variant"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="border-t border-light-outline-variant pt-4 flex flex-col gap-2 font-body text-body-md">
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Subtotal ({items.reduce((s, x) => s + x.item.quantity, 0)} items)</span>
                  <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Promo ({activeCoupon?.code})</span>
                    <span className="font-mono tabular-nums">-{formatINR(couponDiscount)}</span>
                  </div>
                )}
                {googleFirstDiscount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Google First Sign-in (5%)</span>
                    <span className="font-mono tabular-nums">-{formatINR(googleFirstDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Shiprocket Delivery ({pincode || 'India'})</span>
                  <span className={`font-mono tabular-nums ${shippingFee === 0 ? 'text-success' : ''}`}>
                    {shippingFee === 0 ? 'Complimentary' : formatINR(shippingFee)}
                  </span>
                </div>
                {codFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">COD Handling Charge</span>
                    <span className="font-mono tabular-nums">{formatINR(codFee)}</span>
                  </div>
                )}

                <div className="rounded-lg bg-light-surface border border-light-outline-variant p-3 mt-1 text-body-md flex flex-col gap-1">
                  <div className="flex justify-between text-light-on-surface-variant">
                    <span>Taxable Value</span>
                    <span className="font-mono tabular-nums">{formatINR(gst.baseValue)}</span>
                  </div>
                  {gst.isIntraState ? (
                    <div className="flex justify-between text-light-on-surface-variant">
                      <span>CGST (1.5%) + SGST (1.5%)</span>
                      <span className="font-mono tabular-nums">{formatINR(gst.cgst)} + {formatINR(gst.sgst)}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-light-on-surface-variant">
                      <span>IGST ({settings.defaultGstPercent}% · {stateCode})</span>
                      <span className="font-mono tabular-nums">{formatINR(gst.igst)}</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-between border-t border-light-outline-variant pt-3 mt-1 font-title text-title-lg">
                  <span>Final Payable</span>
                  <span className="font-mono tabular-nums">{formatINR(totalPayable)}</span>
                </div>
              </div>

              {checkoutError && (
                <div className="rounded-lg bg-error/10 border border-error/30 p-3 font-body text-body-md text-error">
                  {checkoutError}
                </div>
              )}

              <button
                type="button"
                disabled={isPlacing}
                onClick={handleCheckout}
                className="w-full rounded-full bg-light-primary text-light-on-primary py-3.5 font-label text-label-lg hover:bg-light-secondary transition-colors disabled:opacity-50"
              >
                {isPlacing ? 'Processing Order...' : `Place Certified Order (${formatINR(totalPayable)})`}
              </button>

              <button
                type="button"
                onClick={() => navigate('shop')}
                className="w-full rounded-full border border-light-outline-variant py-2.5 font-label text-label-sm hover:bg-light-surface transition-colors"
              >
                Continue Shopping
              </button>
            </aside>
          </div>
        )}
      </main>
    </StorefrontLayout>
  );
};
