const orderService = require('../services/order.service');
const selfService = require('../services/orderSelfService');
const notificationService = require('../services/notification.service');
const shiprocketService = require('../services/shiprocket.service');
const { successResponse, errorResponse } = require('../utils/response');
const { recordAudit } = require('../services/audit.service');
const { csvRow } = require('../utils/csv');
const codConfirmation = require('../services/codConfirmation.service');
const { prisma, Order, OrderTracking, EmailLog } = require('../models');

/**
 * Create a new order (initiates payment checkout)
 */
const createOrder = async (req, res, next) => {
  try {
    const {
      items,
      guestName,
      guestEmail,
      guestPhone,
      addressId,
      couponCode,
      currency = 'INR',
      paymentMethod = 'payu',
      idempotencyKey
    } = req.body;

    // Check if logged in
    const userId = req.user ? req.user.id : null;

    // Validate required fields
    if (!addressId) {
      return errorResponse(res, 'addressId is required for order creation', 400);
    }

    if (!Array.isArray(items) || items.length === 0) {
      return errorResponse(res, 'items is required and must be a non-empty array of { productId, quantity }', 400);
    }

    for (const item of items) {
      if (!item?.productId || !Number.isInteger(item?.quantity) || item.quantity <= 0) {
        return errorResponse(res, 'Each item requires a valid productId and a positive integer quantity', 400);
      }
      if (item.selectedChoiceIds !== undefined && !Array.isArray(item.selectedChoiceIds)) {
        return errorResponse(res, 'selectedChoiceIds must be an array of choice IDs', 400);
      }
    }

    if (!['payu', 'cod'].includes(paymentMethod)) {
      return errorResponse(res, "paymentMethod must be 'payu' or 'cod'", 400);
    }

    // Guest validations
    if (!userId) {
      if (!guestName || !guestEmail || !guestPhone) {
        return errorResponse(res, 'Guest name, email, and phone number are required for guest checkouts', 400);
      }
    }

    // Prepare order data (subtotal, and the coupon discount if any, are
    // computed server-side — never trusted from the client)
    const orderData = {
      items,
      guestName: userId ? null : guestName,
      guestEmail: userId ? null : guestEmail,
      guestPhone: userId ? null : guestPhone,
      addressId,
      couponCode: couponCode ? String(couponCode).trim() : undefined,
      deliveryPreferredDate: req.body.deliveryPreferredDate,
      currency,
      paymentMethod
    };

    const order = await orderService.createOrder(userId, orderData);
    return successResponse(res, 'Order initiated successfully', selfService.publicOrder(order), 201);
  } catch (error) {
    // PRD Phase G: a double-click sends the same idempotency key twice. The second
    // insert loses at the unique index, which is exactly the outcome we want — so
    // it is answered with the order that already exists, not with an error. The
    // customer pressed the button once; they should not see a failure.
    if (error?.code === 'P2002' && String(error?.meta?.target || '').includes('idempotency')) {
      try {
        const existing = await Order.findFirst({
          where: { idempotencyKey: String(req.body?.idempotencyKey || '') },
          include: { orderItems: true }
        });
        if (existing) {
          return successResponse(res, 'Order already placed', existing, 200);
        }
      } catch {
        // Fall through to the generic handling below.
      }
    }

    if (error.statusCode) {
      return errorResponse(res, error.message, error.statusCode);
    }
    next(error);
  }
};

/**
 * Get all orders for the authenticated user
 */
const getMyOrders = async (req, res, next) => {
  try {
    if (!req.user) {
      return errorResponse(res, 'Authentication required to view orders', 401);
    }
    const userId = req.user.id;
    const orders = await orderService.getUserOrders(userId);
    return successResponse(res, 'Orders retrieved successfully', orders.map(selfService.withActions));
  } catch (error) {
    next(error);
  }
};

/**
 * Get all orders, with search/status filter and pagination, plus a total
 * paid-revenue figure (Admin Only)
 */
const getAllOrders = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;

    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const where = {};

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { guestName: { contains: search } },
        { guestEmail: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } }
      ];
    }

    const [orders, total, revenueAgg] = await Promise.all([
      Order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parsedLimit,
        include: {
          user: { select: { id: true, name: true, email: true } },
          payment: true,
          emailLogs: { orderBy: { createdAt: 'desc' } }
        }
      }),
      Order.count({ where }),
      prisma.order.aggregate({
        where: { status: 'paid' },
        _sum: { total: true }
      })
    ]);

    return successResponse(res, 'Orders retrieved successfully', {
      orders,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        pages: Math.ceil(total / parsedLimit)
      },
      totalRevenue: Number(revenueAgg._sum.total || 0)
    });
  } catch (error) {
    next(error);
  }
};

// ---- Delete orders (Admin Only) ------------------------------------------
//
// Deleting an order removes only the order itself. Its line items (and their
// chosen options), payment record, tracking timeline and email log are
// removed with it by the database (ON DELETE CASCADE). Nothing else is
// touched - users, addresses, coupons and products all stay. That cascade is
// also what frees a product: `order_items.product_id` is a RESTRICT foreign
// key, so a product with any order line against it cannot be deleted until
// those orders are gone.
//
// This is a hard delete, not a cancellation: stock and coupon usage are NOT
// handed back (the customer cancel flow in orderSelfService does that).

const MAX_BULK_DELETE = 200;

/**
 * Permanently delete a single order (Admin Only)
 */
const deleteOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findUnique({
      where: { id: orderId },
      select: { id: true, orderNumber: true }
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    await Order.delete({ where: { id: orderId } });

    return successResponse(res, 'Order deleted successfully', {
      id: order.id,
      orderNumber: order.orderNumber
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Permanently delete several orders in one go (Admin Only). Body:
 * `{ orderIds: [...] }`. Ids that no longer exist are simply skipped, so the
 * result reports how many orders were actually removed.
 */
const deleteOrders = async (req, res, next) => {
  try {
    const { orderIds } = req.body || {};

    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return errorResponse(res, 'orderIds is required and must be a non-empty array of order IDs', 400);
    }

    if (orderIds.some((id) => typeof id !== 'string' || id.trim() === '')) {
      return errorResponse(res, 'Every entry in orderIds must be a non-empty order ID string', 400);
    }

    const ids = [...new Set(orderIds)];

    if (ids.length > MAX_BULK_DELETE) {
      return errorResponse(res, `You can delete at most ${MAX_BULK_DELETE} orders at a time`, 400);
    }

    // One statement, so it is all-or-nothing.
    const { count } = await Order.deleteMany({ where: { id: { in: ids } } });

    return successResponse(res, `${count} order${count === 1 ? '' : 's'} deleted successfully`, {
      deletedCount: count
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add a tracking timeline event to an order (Admin Only)
 */
const addTrackingUpdate = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { statusLabel, courierName, awbNumber, status } = req.body;

    if (!statusLabel) {
      return errorResponse(res, 'Please provide statusLabel', 400);
    }

    const order = await Order.findUnique({
      where: { id: orderId }
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Optionally update parent order status
    if (status) {
      const validStatuses = ['pending', 'paid', 'packed', 'shipped', 'delivered', 'cancelled'];
      if (!validStatuses.includes(status)) {
        return errorResponse(res, `Invalid order status value. Allowed values: ${validStatuses.join(', ')}`, 400);
      }
      await Order.update({
        where: { id: orderId },
        data: { status }
      });
    }

    const tracking = await OrderTracking.create({
      data: {
        orderId,
        statusLabel,
        courierName: courierName || null,
        awbNumber: awbNumber || null
      }
    });

    // Fire-and-forget — the admin shouldn't wait on an SMTP round-trip to
    // see their tracking update saved.
    notificationService
      .notifyOrderStatus(orderId, statusLabel)
      .catch((e) => console.error('Failed to dispatch order-status email:', e.message));

    return successResponse(res, 'Order tracking status updated successfully', tracking, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Push an order to Shiprocket to create the shipment (Admin Only). Meant to
 * be called once an order is 'paid' (or is COD and ready to ship) — pickup,
 * AWB assignment, and delivery tracking are then handled by Shiprocket and
 * reported back via the webhook in shiprocketWebhook.controller.js.
 */
const createShipment = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findUnique({
      where: { id: orderId },
      include: { address: true, orderItems: true, user: { select: { email: true } } }
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    if (order.shiprocketShipmentId) {
      return errorResponse(res, 'A Shiprocket shipment already exists for this order', 409);
    }

    if (Number(order.advanceAmount) > 0 && order.status !== 'paid') {
      return errorResponse(res, 'The advance payment for this COD order has not been received yet', 409);
    }

    const customerEmail = order.user?.email || order.guestEmail;
    const { shiprocketOrderId, shiprocketShipmentId } = await shiprocketService.createShipmentOrder(
      order,
      customerEmail
    );

    const updatedOrder = await Order.update({
      where: { id: orderId },
      data: { shiprocketOrderId, shiprocketShipmentId, status: 'packed' }
    });

    const tracking = await OrderTracking.create({
      data: {
        orderId,
        statusLabel: 'Shipment Created',
        courierName: null,
        awbNumber: null
      }
    });

    notificationService
      .notifyOrderStatus(orderId, 'Shipment Created')
      .catch((e) => console.error('Failed to dispatch shipment-created email:', e.message));

    return successResponse(res, 'Shipment created in Shiprocket', { order: updatedOrder, tracking }, 201);
  } catch (error) {
    if (error.statusCode) {
      return errorResponse(res, error.message, error.statusCode);
    }
    next(error);
  }
};

/**
 * Get the order-status email delivery history for an order — which emails
 * were sent to the customer vs admin, and whether each attempt succeeded,
 * failed, or was skipped (Admin Only)
 */
const getOrderEmailLogs = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findUnique({ where: { id: orderId } });
    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const emailLogs = await EmailLog.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' }
    });

    return successResponse(res, 'Order email logs retrieved successfully', {
      orderNumber: order.orderNumber,
      emailLogs
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get tracking timeline history for an order (Public / Authenticated / Guest)
 */
const getOrderTrackingTimeline = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findUnique({
      where: { id: orderId }
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const trackings = await OrderTracking.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' }
    });

    return successResponse(res, 'Order tracking timeline retrieved successfully', {
      orderNumber: order.orderNumber,
      currentStatus: order.status,
      paymentMethod: order.paymentMethod,
      total: Number(order.total),
      advanceAmount: Number(order.advanceAmount),
      prepaidDiscount: Number(order.prepaidDiscount),
      estimatedDeliveryFrom: order.estimatedDeliveryFrom,
      estimatedDeliveryTo: order.estimatedDeliveryTo,
      codConfirmed: Boolean(order.codConfirmedAt),
      timeline: trackings
    });
  } catch (error) {
    next(error);
  }
};

// ---- One-click COD confirmation (public: the link itself is the credential) --------

const confirmationHandler = (action) => async (req, res, next) => {
  try {
    return successResponse(res, 'OK', await action(req.params.token));
  } catch (error) {
    if (error instanceof selfService.SelfServiceError) return errorResponse(res, error.message, error.statusCode);
    return next(error);
  }
};

const getCodConfirmation = confirmationHandler(codConfirmation.getConfirmation);
const confirmCodOrder = confirmationHandler(codConfirmation.confirmCodOrder);

// ---- Customer self-service (logged-in owner only) -------------------------

const selfServiceHandler = (action) => async (req, res, next) => {
  try {
    const order = await action(req.user.id, req.params.orderId, req.body || {});
    return successResponse(res, 'Order updated successfully', order);
  } catch (error) {
    if (error instanceof selfService.SelfServiceError) {
      return errorResponse(res, error.message, error.statusCode);
    }
    return next(error);
  }
};

const cancelMyOrder = selfServiceHandler((userId, orderId, body) => selfService.cancelOrder(userId, orderId, body.reason));
const updateMyOrderAddress = selfServiceHandler(selfService.updateOrderAddress);
const rescheduleMyOrderDelivery = selfServiceHandler(selfService.rescheduleDelivery);


/* ------------------------------------------------------- sales report */

const EXPORT_MAX_ROWS = 5000;

// A CSV cell that contains a comma, quote or newline must be quoted, and any
// internal quote doubled. Without this a product name like `5 Mukhi, "Nepal"`
// silently shifts every later column.
// One CSV implementation for every report — see src/utils/csv.js.

/**
 * GET /orders/admin/export?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * A CSV of orders for the selected window, newest first. Defaults to the last
 * 30 days; `to` is inclusive of the whole day. Capped at 5000 rows so a wide
 * range cannot exhaust memory on shared hosting.
 */
const exportOrdersCsv = async (req, res, next) => {
  try {
    const to = req.query.to ? new Date(req.query.to) : new Date();
    const from = req.query.from
      ? new Date(req.query.from)
      : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return errorResponse(res, 'from and to must be valid dates', 400);
    }
    if (from > to) {
      return errorResponse(res, 'from must be before to', 400);
    }

    // `to` is inclusive: a report for a single day must include that day.
    const end = new Date(to);
    // setUTCHours, not setHours: `from` is parsed as UTC midnight, so a local
    // setHours() would shift the window by the server's offset (5h30m on IST).
    end.setUTCHours(23, 59, 59, 999);

    const orders = await Order.findMany({
      where: { createdAt: { gte: from, lte: end } },
      // id as the tiebreaker: two orders written in the same millisecond would
      // otherwise come back in an arbitrary order between runs.
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: EXPORT_MAX_ROWS,
      include: {
        user: { select: { name: true, email: true } },
        _count: { select: { orderItems: true } }
      }
    });

    const header = csvRow([
      'Order number', 'Date', 'Customer', 'Email', 'Items',
      'Subtotal', 'Discount', 'Shipping', 'Total', 'Status', 'Payment method'
    ]);

    const lines = orders.map((order) =>
      csvRow([
        order.orderNumber,
        new Date(order.createdAt).toISOString(),
        (order.user && order.user.name) || order.guestName || '',
        (order.user && order.user.email) || order.guestEmail || '',
        order._count ? order._count.orderItems : '',
        order.subtotal,
        order.discountAmount,
        order.shippingFee,
        order.total,
        order.status,
        order.paymentMethod
      ])
    );

    const csv = [header, ...lines].join('\n');

    // Record who exported which window and how many rows — never the rows
    // themselves, so the audit table holds no customer data.
    await recordAudit({
      actor: req.user,
      action: 'orders.export',
      entityType: 'order',
      metadata: {
        from: from.toISOString(),
        to: to.toISOString(),
        rowCount: orders.length,
        truncated: orders.length === EXPORT_MAX_ROWS
      },
      req
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="orders-${from.toISOString().slice(0, 10)}-to-${to.toISOString().slice(0, 10)}.csv"`);
    // Reports contain customer data: never let a shared cache keep a copy.
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(csv);
  } catch (error) {
    return next(error);
  }
};


/* ------------------------------------------------------- refund queue */

/**
 * GET /orders/admin/refunds
 *
 * Orders whose money still has to go back to the buyer. The flag is set by
 * cancellation and by return approval; until this endpoint existed nothing ever
 * read it, so refunds were invisible to the admin.
 *
 * This queue is a to-do list, not a payment action: the repository has no PayU
 * refund API, so the money moves outside the system and an admin records that it
 * did. Nothing here claims a refund happened on its own.
 */
const getRefundQueue = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

    const where = { refundRequired: true };

    const [orders, total] = await Promise.all([
      Order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          paymentMethod: true,
          cancelledAt: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
          guestName: true,
          guestEmail: true
        }
      }),
      Order.count({ where })
    ]);

    return successResponse(res, 'Refund queue retrieved successfully', { orders, total, page, limit });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /orders/admin/refunds/:id
 *
 * Records that the money was actually returned. Clears the flag so the order
 * leaves the queue; the audit row is what makes the claim attributable.
 */
const markRefunded = async (req, res, next) => {
  try {
    const order = await Order.findUnique({ where: { id: req.params.id }, select: { id: true, refundRequired: true } });
    if (!order) return errorResponse(res, 'Order not found', 404);
    if (!order.refundRequired) return errorResponse(res, 'This order is not awaiting a refund', 409);

    const updated = await Order.update({
      where: { id: order.id },
      data: { refundRequired: false }
    });

    await recordAudit({
      actor: req.user,
      action: 'order.refund_recorded',
      entityType: 'order',
      entityId: order.id,
      metadata: { note: String((req.body && req.body.note) || '').slice(0, 300) },
      req
    });

    return successResponse(res, 'Refund recorded', { order: { id: updated.id, refundRequired: updated.refundRequired } });
  } catch (error) {
    return next(error);
  }
};


/** POST /orders/:orderId/retry-payment (owner only) — resume an abandoned payment. */
const retryMyOrderPayment = async (req, res, next) => {
  try {
    const data = await orderService.retryPayment(req.user.id, req.params.orderId);
    return successResponse(res, 'Payment retry ready', data);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.message, error.statusCode);
    return next(error);
  }
};

module.exports = {
  getCodConfirmation,
  confirmCodOrder,
  cancelMyOrder,
  updateMyOrderAddress,
  rescheduleMyOrderDelivery,
  retryMyOrderPayment,
  createOrder,
  getMyOrders,
  getAllOrders,
  exportOrdersCsv,
  getRefundQueue,
  markRefunded,
  deleteOrder,
  deleteOrders,
  addTrackingUpdate,
  createShipment,
  getOrderEmailLogs,
  getOrderTrackingTimeline
};
