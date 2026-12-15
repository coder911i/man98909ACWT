const transporter = require('../config/mailer');
const config = require('../config/env');
const { Order, EmailLog } = require('../models');
const messaging = require('./messaging.service');

const formatMoney = (value) => `₹${Number(value).toFixed(2)}`;

// The storefront page where a COD customer confirms with one click.
const siteOrigin = () => String(config.FRONTEND_URL || '').split(',')[0].trim().replace(/\/$/, '');
const codConfirmLink = (order) => (order.codConfirmToken ? `${siteOrigin()}/confirm-order/${order.codConfirmToken}` : null);

const formatDay = (date) => new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
const deliveryByText = (order) => {
  if (!order.estimatedDeliveryFrom || !order.estimatedDeliveryTo) return null;
  const from = formatDay(order.estimatedDeliveryFrom);
  const to = formatDay(order.estimatedDeliveryTo);
  return from === to ? `Delivery by ${to}` : `Delivery by ${from} - ${to}`;
};

// Shipping, COD fee, prepaid discount and the split between advance and cash on delivery.
const chargeLines = (order) => {
  const rows = [];
  if (Number(order.shippingFee) > 0) rows.push(['Shipping', formatMoney(order.shippingFee)]);
  if (Number(order.codFee) > 0) rows.push(['COD fee', formatMoney(order.codFee)]);
  if (Number(order.discountAmount) > 0) rows.push(['Discount', `- ${formatMoney(order.discountAmount)}`]);
  if (Number(order.prepaidDiscount) > 0) rows.push(['Prepaid discount', `- ${formatMoney(order.prepaidDiscount)}`]);
  if (Number(order.advanceAmount) > 0) {
    rows.push(['Paid online now', formatMoney(order.advanceAmount)]);
    rows.push(['To pay on delivery', formatMoney(Number(order.total) - Number(order.advanceAmount))]);
  }
  if (!rows.length) return '';
  return `<table style="border-collapse:collapse;width:100%;margin:0 0 8px;font-size:14px;">${rows
    .map(([label, value]) => `<tr><td style="padding:3px 0;">${label}</td><td style="padding:3px 0;text-align:right;">${value}</td></tr>`)
    .join('')}</table>`;
};

// A COD order waits for the customer's one-click confirmation.
const confirmButton = (order) => {
  const link = order.paymentMethod === 'cod' && !order.codConfirmedAt && !['cancelled', 'delivered'].includes(order.status) ? codConfirmLink(order) : null;
  return link
    ? `<p style="margin:20px 0;"><a href="${link}" style="background:#007f9e;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold;">Confirm your order</a></p>
       <p style="color:#666;font-size:13px;">Please confirm so we can dispatch it. If you did not place this order, ignore this email or cancel it from My Orders.</p>`
    : '';
};

const buildOrderStatusHtml = (order, statusLabel) => {
  const itemRows = (order.orderItems || [])
    .map(
      (item) => `
        <tr>
          <td style="padding:8px;border:1px solid #e5e5e5;">${item.productName}</td>
          <td style="padding:8px;border:1px solid #e5e5e5;text-align:center;">${item.quantity}</td>
          <td style="padding:8px;border:1px solid #e5e5e5;text-align:right;">${formatMoney(item.lineTotal)}</td>
        </tr>`
    )
    .join('');

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#222;">
      <h2 style="margin-bottom:4px;">Order ${order.orderNumber}</h2>
      <p style="margin-top:0;">Status: <strong>${statusLabel}</strong></p>
      <table style="border-collapse:collapse;width:100%;margin:16px 0;">
        <thead>
          <tr>
            <th style="padding:8px;border:1px solid #e5e5e5;text-align:left;">Item</th>
            <th style="padding:8px;border:1px solid #e5e5e5;">Qty</th>
            <th style="padding:8px;border:1px solid #e5e5e5;text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      ${chargeLines(order)}
      <p><strong>Order Total: ${formatMoney(order.total)}</strong></p>
      <p style="color:#666;font-size:13px;">Payment method: ${order.paymentMethod.toUpperCase()}</p>
      ${deliveryByText(order) ? `<p style="font-size:14px;"><strong>${deliveryByText(order)}</strong></p>` : ''}
      ${confirmButton(order)}
    </div>
  `;
};

const logEmailAttempt = async ({ orderId, recipient, recipientType, subject, statusLabel, status, errorMessage }) => {
  try {
    await EmailLog.create({
      data: {
        orderId: orderId || null,
        recipient,
        recipientType,
        subject,
        statusLabel: statusLabel || null,
        status,
        errorMessage: errorMessage || null
      }
    });
  } catch (error) {
    console.error('[Notification Service]: Failed to persist email log:', error.message);
  }
};

const sendMail = async ({ to, subject, html, orderId, recipientType, statusLabel }) => {
  if (!transporter) {
    await logEmailAttempt({
      orderId,
      recipient: to,
      recipientType,
      subject,
      statusLabel,
      status: 'skipped',
      errorMessage: 'SMTP not configured'
    });
    return { success: false, error: 'SMTP not configured' };
  }

  try {
    await transporter.sendMail({ from: config.SMTP_FROM, to, subject, html });
    await logEmailAttempt({ orderId, recipient: to, recipientType, subject, statusLabel, status: 'sent' });
    return { success: true };
  } catch (error) {
    console.error(`[Notification Service]: Failed to email ${to}:`, error.message);
    await logEmailAttempt({
      orderId,
      recipient: to,
      recipientType,
      subject,
      statusLabel,
      status: 'failed',
      errorMessage: error.message
    });
    return { success: false, error: error.message };
  }
};

/**
 * Emails an order's current status to the customer (registered user or
 * guest, whichever has an address on the order) and to the store admin
 * inbox. Every attempt — sent, failed, or skipped — is logged to EmailLog.
 * Never throws: callers fire this after the DB write they care about, and a
 * broken mail server must not roll back or fail the underlying request.
 */
const sendOrderStatusEmail = async (orderId, statusLabel) => {
  const order = await Order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { email: true } },
      orderItems: true,
      address: true
    }
  });

  if (!order) {
    console.error(`[Notification Service]: Order ${orderId} not found for status email`);
    return { success: false, error: 'Order not found' };
  }

  const customerEmail = order.user?.email || order.guestEmail;
  const html = buildOrderStatusHtml(order, statusLabel);

  const results = {};

  if (customerEmail) {
    results.customer = await sendMail({
      to: customerEmail,
      subject: `Order ${order.orderNumber} - ${statusLabel}`,
      html,
      orderId: order.id,
      recipientType: 'customer',
      statusLabel
    });
  }

  results.admin = await sendMail({
    to: config.ADMIN_EMAIL,
    subject: `[New Order Activity] ${order.orderNumber} - ${statusLabel}`,
    html,
    orderId: order.id,
    recipientType: 'admin',
    statusLabel
  });

  return results;
};

// Status texts that must not be messaged: the order is not real to the customer yet (an online payment is
// still pending), so the "confirmed" message waits for the payment.
const SILENT_LABELS = new Set(['Order Placed', 'Order Placed (COD - advance payment pending)']);

/**
 * The phone message that goes with a status change (see messaging.service). Never throws.
 *  - a plain COD order that is waiting for the customer gets the one-click "confirm" link;
 *  - a paid / confirmed order gets "your order has been confirmed";
 *  - everything else (packed, shipped, out for delivery, delivered, cancelled ...) is a status update.
 */
const sendOrderStatusMessage = async (orderId, statusLabel) => {
  try {
    if (SILENT_LABELS.has(statusLabel)) return { sent: false, skipped: 'not confirmed yet' };

    const order = await Order.findUnique({
      where: { id: orderId },
      include: { user: { select: { name: true, phone: true } }, address: true }
    });
    if (!order) return { sent: false, skipped: 'order not found' };

    if (statusLabel === 'Order Placed (COD)') {
      const link = codConfirmLink(order);
      return link && !order.codConfirmedAt ? await messaging.sendCodConfirmRequest(order, link) : await messaging.sendOrderConfirmed(order);
    }
    if (['Payment Received / Paid', 'COD Order Confirmed by Customer'].includes(statusLabel)) {
      return await messaging.sendOrderConfirmed(order);
    }
    return await messaging.sendOrderStatus(order, statusLabel);
  } catch (error) {
    console.error('[Notification Service]: status message failed:', error.message);
    return { sent: false, error: error.message };
  }
};

/** Tells the customer about a status change: the email (and the admin copy) plus the phone message. Never throws. */
const notifyOrderStatus = async (orderId, statusLabel) => {
  const [email, message] = await Promise.all([sendOrderStatusEmail(orderId, statusLabel), sendOrderStatusMessage(orderId, statusLabel)]);
  return { email, message };
};

module.exports = {
  sendOrderStatusEmail,
  sendOrderStatusMessage,
  notifyOrderStatus,
  codConfirmLink,
  deliveryByText
};
