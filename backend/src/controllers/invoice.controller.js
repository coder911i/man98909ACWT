const { Order } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { buildInvoicePdf } = require('../services/invoice.service');

// Everything the invoice renders, in one query: items, the delivery address and
// the customer's name/email (a guest order has neither user row).
const INVOICE_INCLUDE = {
  address: true,
  orderItems: { orderBy: { createdAt: 'asc' } },
  user: { select: { id: true, name: true, email: true } }
};

/**
 * GET /orders/:orderId/invoice
 *
 * Only the order's owner or an admin may download it. Guests have no user row,
 * so their orders are deliberately not downloadable here — those invoices go
 * out by email at order time.
 */
const downloadInvoice = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findUnique({ where: { id: orderId }, include: INVOICE_INCLUDE });
    if (!order) return errorResponse(res, 'Order not found', 404);

    const isOwner = order.userId && req.user && order.userId === req.user.id;
    const isAdmin = req.user && req.user.role === 'ADMIN';
    if (!isOwner && !isAdmin) {
      return errorResponse(res, 'You do not have access to this invoice', 403);
    }

    const pdf = await buildInvoicePdf(order);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdf.length);
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${order.orderNumber}.pdf"`);
    // Invoices are per-customer documents: never let a shared cache keep a copy.
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(pdf);
  } catch (error) {
    return next(error);
  }
};

/** GET /orders/:orderId/invoice/meta — small JSON preview for the account page. */
const invoiceMeta = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findUnique({
      where: { id: orderId },
      select: { id: true, orderNumber: true, userId: true, total: true, createdAt: true }
    });
    if (!order) return errorResponse(res, 'Order not found', 404);

    const isOwner = order.userId && req.user && order.userId === req.user.id;
    const isAdmin = req.user && req.user.role === 'ADMIN';
    if (!isOwner && !isAdmin) {
      return errorResponse(res, 'You do not have access to this invoice', 403);
    }

    return successResponse(res, 'Invoice available', {
      orderNumber: order.orderNumber,
      total: order.total,
      date: order.createdAt,
      downloadUrl: `/orders/${order.id}/invoice`
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { downloadInvoice, invoiceMeta };
