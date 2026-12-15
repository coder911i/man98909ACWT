const shiprocket = require('../config/shiprocket');
const notificationService = require('../services/notification.service');
const { Order, OrderTracking } = require('../models');

// Shiprocket's "Current Status" values, mapped to our OrderStatus enum.
// Anything not listed here (e.g. intermediate courier scans) is still
// logged to OrderTracking but doesn't move the parent Order.status.
const STATUS_MAP = {
  'PICKED UP': 'shipped',
  SHIPPED: 'shipped',
  'IN TRANSIT': 'shipped',
  'OUT FOR DELIVERY': 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  RTO: 'cancelled'
};

/**
 * Receives shipment status pushes from Shiprocket (configured under
 * Settings > Additional Settings > Webhooks). This is a server-to-server
 * POST from Shiprocket's infrastructure, not a browser request, so it's
 * outside the CORS allowlist in server.js by design — authenticity is
 * verified via the shared secret below instead.
 */
const handleWebhook = async (req, res) => {
  try {
    const { order_id: shiprocketOrderId, awb, current_status: currentStatus, courier_name: courierName } = req.body || {};

    // Shiprocket's dashboard fires a bare connectivity probe (no real
    // payload) when you click Save on the webhook config screen, before it
    // will accept the URL. A non-2xx response there makes it reject the
    // whole setup, so a missing order_id is treated as that probe rather
    // than an error — real events always carry one.
    if (!shiprocketOrderId) {
      return res.status(200).json({ success: true, message: 'No order_id — treated as a connectivity check' });
    }

    if (shiprocket.WEBHOOK_SECRET) {
      const providedSecret = req.headers['x-api-key'];
      if (providedSecret !== shiprocket.WEBHOOK_SECRET) {
        return res.status(401).json({ success: false, message: 'Invalid webhook secret' });
      }
    }

    const order = await Order.findUnique({ where: { shiprocketOrderId: String(shiprocketOrderId) } });

    // Shiprocket may retry/replay webhooks, or send test pings for orders
    // that don't exist on our side (e.g. from their dashboard test-fire) —
    // acknowledge with 200 either way so it stops retrying, but do nothing.
    if (!order) {
      return res.status(200).json({ success: true, message: 'Order not found, ignored' });
    }

    const statusLabel = currentStatus || 'Shipment Update';
    const mappedStatus = STATUS_MAP[String(currentStatus).toUpperCase()];

    await OrderTracking.create({
      data: {
        orderId: order.id,
        statusLabel,
        courierName: courierName || null,
        awbNumber: awb || null
      }
    });

    const updateData = {};
    if (awb && awb !== order.awbCode) updateData.awbCode = String(awb);
    if (mappedStatus && mappedStatus !== order.status) updateData.status = mappedStatus;

    if (Object.keys(updateData).length > 0) {
      await Order.update({ where: { id: order.id }, data: updateData });
    }

    notificationService
      .notifyOrderStatus(order.id, statusLabel)
      .catch((e) => console.error('Failed to dispatch Shiprocket status email:', e.message));

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('[Shiprocket Webhook] Error processing webhook:', error.message);
    // Still 200 — a 4xx/5xx here just makes Shiprocket retry a payload that
    // will fail the same way again; the error is already logged above.
    return res.status(200).json({ success: false, message: 'Webhook processing failed' });
  }
};

module.exports = { handleWebhook };
