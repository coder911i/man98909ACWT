const crypto = require('crypto');
const { prisma, User, Order, Payment, OrderTracking, Address } = require('../models');
const payuService = require('./payu.service');
const notificationService = require('./notification.service');
const { resolveCouponDiscount, consumeCoupon } = require('./coupon.service');
const { getCheckoutSettings, computeCharges, computePrepaidDiscount, computeAdvance } = require('./settings.service');
const { checkDelivery, windowFor } = require('./delivery.service');
const { parsePreferredDate, SelfServiceError } = require('./orderSelfService');
const { priceItem, round2 } = require('./orderItemPricing');

class OrderError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Initiate an order creation (Registered User or Guest)
 * @param {string|null} userId - ID of user placing the order (null for guests)
 * @param {object} orderData - items, couponCode, shippingFee, guest metadata, addressId, paymentMethod, etc.
 */
const createOrder = async (userId, orderData) => {
  const {
    items,
    guestName,
    guestEmail,
    guestPhone,
    addressId,
    couponCode,
    deliveryPreferredDate,
    currency = 'INR',
    paymentMethod = 'payu',
    idempotencyKey
  } = orderData;

  // Shipping and COD charges come from the admin's checkout settings, never
  // from the client, so the total the buyer saw is exactly what is charged.
  const settings = await getCheckoutSettings();
  if (paymentMethod === 'cod' && !settings.codEnabled) {
    throw new OrderError('Cash on Delivery is currently unavailable. Please pay online.', 400);
  }

  // COD is for customers with an account (they can be reached and held to their order);
  // a guest can still pay online.
  if (paymentMethod === 'cod' && !userId && settings.codRequiresAccount) {
    throw new OrderError('Please log in or create an account to use Cash on Delivery, or pay online.', 400);
  }

  // The address must exist, belong to this buyer, and be somewhere we deliver. Checked here, on the
  // server, so a customer cannot get past it by skipping the checkout page's own PIN check.
  const address = await Address.findUnique({ where: { uuid: addressId } });
  if (!address) throw new OrderError('Delivery address not found', 404);
  if (address.userId && address.userId !== userId) throw new OrderError('This address does not belong to you', 403);
  const delivery = await checkDelivery(address.pincode, settings, { cod: paymentMethod === 'cod' });
  if (!delivery.serviceable) {
    throw new OrderError(
      `Sorry, we cannot deliver to PIN code ${address.pincode} yet. Please use a different delivery address.`,
      400
    );
  }
  const promised = windowFor(delivery, settings);

  let preferredDay;
  try {
    preferredDay = parsePreferredDate(deliveryPreferredDate);
  } catch (error) {
    if (error instanceof SelfServiceError) throw new OrderError(error.message, 400);
    throw error;
  }

  // PayU's hosted checkout has no "create order" API call — the txnid is
  // ours to pick, so it's generated up front and used directly as the hash
  // subject, unlike Razorpay's TEMP-placeholder-then-update dance.
  const generatedTxnId = crypto.randomBytes(10).toString('hex');
  let payuTxnId = null;
  let advanceAmount = 0;

  // 1. Create the order, its line items, and decrement stock atomically.
  //    subtotal is computed here from real Product rows, never trusted from the client.
  const tempOrder = await prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { id: { in: items.map((item) => item.productId) } },
      include: { category: { select: { isActive: true } }, subcategory: { select: { isActive: true } } }
    });
    const productById = new Map(products.map((product) => [product.id, product]));

    // Option groups (with choices) for every product in this order, so each
    // item's selectedChoiceIds can be validated against the right product.
    const optionGroups = await tx.productOptionGroup.findMany({
      where: { productId: { in: items.map((item) => item.productId) } },
      include: { choices: true }
    });
    const groupsByProduct = new Map();
    for (const group of optionGroups) {
      const list = groupsByProduct.get(group.productId) || [];
      list.push(group);
      groupsByProduct.set(group.productId, list);
    }

    let subtotal = 0;
    const orderItemsData = [];
    const couponLineItems = [];

    for (const { productId, quantity, selectedChoiceIds = [] } of items) {
      const product = productById.get(productId);

      if (!product) {
        throw new OrderError(`Product with ID ${productId} not found`, 404);
      }
      if (product.status !== 'active') {
        throw new OrderError(`Product '${product.name}' is not currently available for purchase`, 400);
      }
      // Products in a category/subcategory the admin has hidden can't be bought.
      if (!product.category.isActive || (product.subcategory && !product.subcategory.isActive)) {
        throw new OrderError(`Product '${product.name}' is not currently available for purchase`, 400);
      }
      if (product.stockQuantity < quantity) {
        throw new OrderError(`Insufficient stock for '${product.name}' (available: ${product.stockQuantity})`, 400);
      }

      // Options, their conditions and the price: the same function the coupon
      // preview uses, so both are worked out on exactly the same amount.
      const { unitPrice, lineTotal, selectedChoices } = priceItem(
        product,
        quantity,
        selectedChoiceIds,
        groupsByProduct.get(productId) || []
      );
      subtotal = round2(subtotal + lineTotal);
      couponLineItems.push({ productId: product.id, categoryId: product.categoryId, lineTotal });

      orderItemsData.push({
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice,
        lineTotal,
        options: {
          create: selectedChoices.map((choice) => ({
            groupName: choice.group.name,
            choiceLabel: choice.label,
            priceDelta: Number(choice.priceDelta)
          }))
        }
      });
    }

    // The discount is never trusted from the client — it's recomputed here
    // from the real coupon rules and the items actually being purchased,
    // and the coupon is atomically marked as redeemed in the same
    // transaction that creates the order (mirrors the stock decrement
    // above), so a single-use code can't be "won" by two concurrent orders.
    let discountAmount = 0;
    let appliedCoupon = null;

    if (couponCode) {
      const couponUser = userId
        ? await tx.user.findUnique({ where: { id: userId }, select: { id: true, phoneVerified: true, role: true } })
        : null;
      const resolved = await resolveCouponDiscount(tx, couponCode, couponLineItems, {
        // Admin/astrologer accounts skip OTP, so they count as verified.
        user: couponUser ? { ...couponUser, phoneVerified: couponUser.phoneVerified || couponUser.role !== 'USER' } : null
      });
      await consumeCoupon(tx, resolved.coupon);
      discountAmount = resolved.discountAmount;
      appliedCoupon = resolved.coupon;
    }

    // PRD H6.10 - the live freight quote was already fetched for this address above
    // (checkDelivery), so the number charged is the number the courier quoted.
    const { shippingFee, codFee, shippingSource } = computeCharges(
      settings,
      subtotal,
      paymentMethod,
      delivery
    );

    // Cash discount for paying online, worked out on the goods after any coupon.
    const prepaidDiscount = computePrepaidDiscount(settings, subtotal - discountAmount, paymentMethod);
    const total = round2(subtotal + shippingFee + codFee - discountAmount - prepaidDiscount);

    // Partial COD: part of the order (the delivery charge, and/or a small advance for high-risk
    // orders) is paid online first (PayU), the rest on delivery.
    advanceAmount = computeAdvance(settings, total, paymentMethod, shippingFee);
    payuTxnId = paymentMethod === 'payu' || advanceAmount > 0 ? generatedTxnId : null;

    if (total <= 0) {
      throw new OrderError('Order total must be greater than zero', 400);
    }

    // Generate unique human-readable order number (e.g., AST-2026-00231)
    const currentYear = new Date().getFullYear();
    const orderCount = await tx.order.count();
    const nextNum = String(orderCount + 1).padStart(5, '0');
    const orderNumber = `AST-${currentYear}-${nextNum}`;

    const order = await tx.order.create({
      data: {
        userId: userId || null,
        guestName: guestName || null,
        guestEmail: guestEmail || null,
        guestPhone: guestPhone || null,
        addressId,
        orderNumber,
        // Null when the client sent no key, which the unique index allows.
        idempotencyKey: idempotencyKey ? String(idempotencyKey).slice(0, 80) : null,
        subtotal,
        discountAmount,
        couponId: appliedCoupon ? appliedCoupon.id : null,
        shippingFee,
        codFee,
        advanceAmount,
        prepaidDiscount,
        estimatedDeliveryFrom: promised.from,
        estimatedDeliveryTo: promised.to,
        // a COD customer confirms with one click on a link sent to them
        codConfirmToken: paymentMethod === 'cod' ? crypto.randomBytes(24).toString('hex') : null,
        deliveryPreferredDate: preferredDay,
        total,
        currency,
        status: 'pending',
        paymentMethod,
        payuTxnId,
        orderItems: {
          create: orderItemsData
        }
      },
      include: { orderItems: { include: { options: true } }, coupon: true }
    });

    for (const { productId, quantity } of items) {
      await tx.product.update({
        where: { id: productId },
        data: { stockQuantity: { decrement: quantity } }
      });
    }

    return order;
  });

  // PRD H10.3: a cart that produced an order is not abandoned. Best-effort — the
  // order is already placed and must not fail on a KPI write.
  if (userId) {
    require('./cart.service').markConverted(userId).catch(() => {});
  }

  // 2. Log initial tracking event
  await OrderTracking.create({
    data: {
      orderId: tempOrder.id,
      statusLabel:
        paymentMethod === 'cod'
          ? advanceAmount > 0
            ? 'Order Placed (COD - advance payment pending)'
            : 'Order Placed (COD)'
          : 'Order Placed',
      courierName: null,
      awbNumber: null
    }
  });

  // 3. Plain COD orders are confirmed at delivery, not via a payment gateway - return as-is.
  //    (A COD order with an advance still goes through PayU below, for the advance only.)
  if (paymentMethod === 'cod' && advanceAmount === 0) {
    // Fire-and-forget: email delivery (an SMTP round-trip) must not add
    // latency to the checkout response. Failures are still caught and
    // logged by the notification service itself.
    notificationService
      .notifyOrderStatus(tempOrder.id, 'Order Placed (COD)')
      .catch((e) => console.error('Failed to dispatch order-placed email:', e.message));
    return tempOrder;
  }

  // 4. Build the PayU hosted-checkout form fields (hash generated locally —
  //    no network round-trip to PayU is needed before redirecting the buyer).
  const payer = userId ? await User.findUnique({ where: { id: userId } }) : null;
  const firstname = payer ? payer.name : guestName;
  const email = payer ? payer.email : guestEmail;
  const phone = (payer && payer.phone) || guestPhone || '';

  const payuPayment = payuService.createPaymentRequest({
    txnid: tempOrder.payuTxnId,
    amount: advanceAmount > 0 ? advanceAmount : tempOrder.total,
    productinfo: advanceAmount > 0 ? `Order ${tempOrder.orderNumber} advance` : `Order ${tempOrder.orderNumber}`,
    firstname,
    email,
    phone
  });

  return { ...tempOrder, payuPayment };
};

/**
 * Verify and capture payment for an order, from PayU's surl/furl postback.
 *
 * Unlike Razorpay's checkout.js flow, this isn't an authenticated call from
 * our frontend — it's the buyer's browser being redirected here directly by
 * PayU with a server-side POST, so there's no JWT/userId and no ownership
 * check to make. The hash is the only thing that authenticates this data as
 * genuinely coming from PayU.
 */
const verifyAndCompleteOrder = async (payuResponse) => {
  const { txnid, status, amount, productinfo, firstname, email, hash, mihpayid, additionalCharges } = payuResponse;

  // 1. Find the order in DB
  const order = await Order.findUnique({
    where: { payuTxnId: txnid }
  });

  if (!order) {
    throw new Error('Order not found with the specified PayU transaction ID');
  }

  // Already processed by an earlier postback (PayU can post more than once)
  // — return the existing state instead of re-processing or erroring.
  if (order.status !== 'pending') {
    // The buyer cancelled while the payment page was open but still paid:
    // the money has to go back, so flag it for the admin (hash-verified first).
    if (order.status === 'cancelled' && status === 'success' && !order.refundRequired) {
      const genuine = payuService.verifyResponseHash({ status, txnid, amount, productinfo, firstname, email, hash, additionalCharges });
      if (genuine) {
        return Order.update({ where: { id: order.id }, data: { refundRequired: true } });
      }
    }
    return order;
  }

  // 2. Verify hash — this is what proves the postback actually came from
  // PayU and wasn't forged by a third party hitting our public surl/furl.
  const isValid = payuService.verifyResponseHash({ status, txnid, amount, productinfo, firstname, email, hash, additionalCharges });

  if (!isValid) {
    await Order.update({
      where: { id: order.id },
      data: { status: 'cancelled' }
    });

    await OrderTracking.create({
      data: {
        orderId: order.id,
        statusLabel: 'Payment Validation Failed',
        courierName: null,
        awbNumber: null
      }
    });

    throw new Error('Payment verification failed. Invalid hash.');
  }

  // 3. A verified hash with a non-success status is a legitimate
  // gateway-reported failure (declined card, user cancelled, etc.) — not a
  // security issue, so it's recorded rather than thrown.
  if (status !== 'success') {
    const cancelledOrder = await Order.update({
      where: { id: order.id },
      data: { status: 'cancelled' }
    });

    await OrderTracking.create({
      data: {
        orderId: order.id,
        statusLabel: 'Payment Failed',
        courierName: null,
        awbNumber: null
      }
    });

    return cancelledOrder;
  }

  // 4. Update order to paid. A COD order that has paid its advance is confirmed by that payment.
  const completedOrder = await Order.update({
    where: { id: order.id },
    data: { status: 'paid', ...(order.paymentMethod === 'cod' && !order.codConfirmedAt ? { codConfirmedAt: new Date() } : {}) }
  });

  // Log paid tracking status event
  await OrderTracking.create({
    data: {
      orderId: order.id,
      statusLabel: 'Payment Received / Paid',
      courierName: null,
      awbNumber: null
    }
  });

  // 5. Record payment transaction
  await Payment.create({
    data: {
      orderId: order.id,
      payuTxnId: txnid,
      payuPaymentId: mihpayid,
      payuHash: hash,
      // a COD order only paid its advance online
      amount: Number(order.advanceAmount) > 0 ? Number(order.advanceAmount) : Number(order.total),
      status: 'captured',
      paidAt: new Date()
    }
  });

  // 6. Email order status to the customer (registered user or guest) and admin.
  // Fire-and-forget — see the COD branch above for why this isn't awaited.
  notificationService
    .notifyOrderStatus(order.id, 'Payment Received / Paid')
    .catch((e) => console.error('Failed to dispatch payment-confirmation email:', e.message));

  return completedOrder;
};

/**
 * Get all orders for a user
 */
const getUserOrders = async (userId) => {
  return await Order.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: { payment: true, address: true, orderItems: { include: { options: true } } }
  });
};


/**
 * Rebuild the PayU form for an order whose payment never completed.
 *
 * A buyer who closes the tab mid-payment leaves the order in `pending` with no
 * way back: the checkout page is gone and the order is unreachable. This lets the
 * owner resume it.
 *
 * A **fresh txnid** is issued, because PayU treats a txnid as one attempt and the
 * previous attempt was never completed. The old txnid is replaced, so a late
 * postback for the abandoned attempt cannot be matched to this order and cannot
 * double-credit it.
 */
const retryPayment = async (userId, orderId) => {
  const order = await Order.findUnique({ where: { id: orderId } });
  if (!order) {
    const error = new Error('Order not found');
    error.statusCode = 404;
    throw error;
  }

  // Ownership is checked here, not in the controller, so no caller can skip it.
  if (order.userId !== userId) {
    const error = new Error('Order not found');
    error.statusCode = 404;
    throw error;
  }

  if (order.status !== 'pending') {
    const error = new Error(`This order is ${order.status}; there is nothing left to pay`);
    error.statusCode = 409;
    throw error;
  }

  const amountDue = Number(order.advanceAmount) > 0 ? Number(order.advanceAmount) : Number(order.total);
  if (!(amountDue > 0)) {
    const error = new Error('This order has no amount due');
    error.statusCode = 409;
    throw error;
  }

  const txnid = crypto.randomBytes(10).toString('hex');
  await Order.update({ where: { id: order.id }, data: { payuTxnId: txnid } });

  const payer = await User.findUnique({ where: { id: userId } });
  const firstname = (payer && payer.name) || order.guestName || 'Customer';
  const email = (payer && payer.email) || order.guestEmail;
  const phone = (payer && payer.phone) || order.guestPhone || '';

  const payuPayment = payuService.createPaymentRequest({
    txnid,
    amount: amountDue,
    productinfo: Number(order.advanceAmount) > 0
      ? `Order ${order.orderNumber} advance`
      : `Order ${order.orderNumber}`,
    firstname,
    email,
    phone
  });

  return { orderId: order.id, orderNumber: order.orderNumber, amountDue, payuPayment };
};

module.exports = {
  createOrder,
  verifyAndCompleteOrder,
  getUserOrders,
  retryPayment
};
