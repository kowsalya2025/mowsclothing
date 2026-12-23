const crypto = require('crypto');
const express = require('express');
const Razorpay = require('razorpay');
const { getDb, nextId, getConfig } = require('../db');
const {
  cleanString,
  isValidEmail,
  isValidIndianPhone,
  requireFields,
  requireUser,
  sendError,
  sendSuccess,
} = require('../helpers/auth');
const { getSettingsMap, getCatalogRules, normSizeKey } = require('../helpers/productHelper');

const router = express.Router();

async function evaluateCoupon(db, code, subtotal) {
  const clean = cleanString(code, 50).toUpperCase();
  if (!clean) return null;

  const coupon = await db.collection('coupons').findOne({
    code: clean,
    is_active: 1,
    $or: [{ expires_at: null }, { expires_at: { $gt: new Date() } }],
  });
  if (!coupon) {
    const err = new Error('Coupon code is invalid or expired.');
    err.statusCode = 422;
    throw err;
  }

  const minAmt = Number(coupon.min_order_amount || 0);
  if (subtotal < minAmt) {
    const err = new Error(`Minimum order of ₹${Math.round(minAmt)} required for this coupon.`);
    err.statusCode = 422;
    throw err;
  }

  const val = Number(coupon.discount_value || 0);
  const discount =
    coupon.discount_type === 'percent'
      ? Math.round(subtotal * (val / 100) * 100) / 100
      : Math.min(subtotal, val);

  return {
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: val,
    discount_amount: discount,
  };
}

function getRazorpayClient(config) {
  const { keyId, keySecret } = config?.razorpay || {};
  if (!keyId || !keySecret) {
    const err = new Error('Razorpay API credentials are not configured.');
    err.statusCode = 401;
    throw err;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

async function createRazorpayOrder(config, totalAmountOrOpts, receiptArg) {
  const isOptsObject = typeof totalAmountOrOpts === 'object' && totalAmountOrOpts !== null;
  const amountPaise = isOptsObject
    ? Math.round(Number(totalAmountOrOpts.amountPaise))
    : Math.round(Number(totalAmountOrOpts) * 100);
  const currency = cleanString((isOptsObject ? totalAmountOrOpts.currency : 'INR') || 'INR', 10).toUpperCase();
  const receipt = cleanString((isOptsObject ? totalAmountOrOpts.receipt : receiptArg) || `rcpt_${Date.now()}`, 40);

  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    const err = new Error('Amount must be at least 100 paise (₹1.00).');
    err.statusCode = 400;
    throw err;
  }

  const rzp = getRazorpayClient(config);
  try {
    const order = await rzp.orders.create({ amount: amountPaise, currency, receipt });
    if (!order?.id) {
      const err = new Error('Unable to initiate Razorpay payment.');
      err.statusCode = 500;
      throw err;
    }
    return isOptsObject ? order : order.id;
  } catch (err) {
    if (err.statusCode === 400 || err.statusCode === 401) throw err;
    const upstreamStatus = Number(err?.statusCode || err?.error?.statusCode || 0);
    const wrapped = new Error(err?.error?.description || err?.message || 'Unable to initiate Razorpay payment.');
    wrapped.statusCode = upstreamStatus === 401 ? 401 : 500;
    throw wrapped;
  }
}

function isValidRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature, keySecret }) {
  if (!keySecret) {
    const err = new Error('Razorpay secret key is not configured.');
    err.statusCode = 401;
    throw err;
  }
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  const provided = String(razorpaySignature || '');
  return (
    expected.length === provided.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
  );
}

async function handleVerifyPayment(req, res) {
  try {
    const config = getConfig();
    const razorpayOrderId = cleanString(req.body?.razorpay_order_id || '', 100);
    const razorpayPaymentId = cleanString(req.body?.razorpay_payment_id || '', 100);
    const razorpaySignature = cleanString(req.body?.razorpay_signature || '', 200);
    const orderNumber = cleanString(req.body?.order_number || '', 60);

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return sendError(
        res,
        'Missing required payment verification fields (razorpay_order_id, razorpay_payment_id, razorpay_signature).',
        400
      );
    }

    const valid = isValidRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      keySecret: config.razorpay.keySecret,
    });
    if (!valid) {
      return sendError(res, 'Payment signature verification failed.', 400);
    }

    const db = await getDb();
    const query = orderNumber
      ? { order_number: orderNumber, razorpay_order_id: razorpayOrderId }
      : { razorpay_order_id: razorpayOrderId };
    await db.collection('orders').updateOne(query, {
      $set: {
        payment_status: 'paid',
        order_status: 'confirmed',
        razorpay_payment_id: razorpayPaymentId,
      },
    });

    return res.status(200).json({
      ok: true,
      verified: true,
      order_number: orderNumber || null,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      data: {
        verified: true,
        order_number: orderNumber || null,
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
      },
    });
  } catch (err) {
    return sendError(res, err.message || 'Payment verification failed.', err.statusCode || 500);
  }
}

router.post('/create-order', async (req, res) => {
  try {
    const config = getConfig();
    const amountPaise = Math.round(Number(req.body?.amount));
    if (req.body?.amount === undefined || !Number.isFinite(amountPaise) || amountPaise < 100) {
      return sendError(res, 'Amount must be at least 100 paise (₹1.00).', 400);
    }

    const currency = cleanString(req.body?.currency || 'INR', 10).toUpperCase();
    const receipt = cleanString(req.body?.receipt || `rcpt_${Date.now()}`, 40);
    const rzpOrder = await createRazorpayOrder(config, { amountPaise, currency, receipt });

    return res.status(200).json({
      ok: true,
      order_id: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      data: {
        order_id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
      },
    });
  } catch (err) {
    return sendError(res, err.message || 'Unable to initiate Razorpay payment.', err.statusCode || 500);
  }
});

router.post('/verify-payment', handleVerifyPayment);

router.post('/coupons/validate', async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['code', 'subtotal']);
    const subtotal = Math.max(0, Number(req.body.subtotal || 0));
    const result = await evaluateCoupon(db, req.body.code, subtotal);
    return sendSuccess(res, result);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 422);
  }
});

router.post('/orders', requireUser, async (req, res) => {
  const db = await getDb();
  const config = getConfig();
  const deductedVariants = [];

  try {
    requireFields(req.body, [
      'customer_name',
      'customer_email',
      'customer_phone',
      'shipping_address',
      'city',
      'state',
      'pincode',
      'items',
    ]);

    const email = cleanString(req.body.customer_email, 180).toLowerCase();
    const phone = cleanString(req.body.customer_phone, 20);
    if (!isValidEmail(email)) return sendError(res, 'Please provide a valid customer email.', 422);
    if (!isValidIndianPhone(phone)) return sendError(res, 'Please provide a valid 10-digit Indian phone number.', 422);

    const itemsInput = req.body.items;
    if (!Array.isArray(itemsInput) || itemsInput.length === 0) {
      return sendError(res, 'Your cart is empty.', 422);
    }

    const requestedMethod = req.body.payment_method || 'cod';
    const isLocal = config.env === 'local';
    if (requestedMethod === 'test' && !isLocal) {
      return sendError(res, 'Test checkout is disabled in production.', 403);
    }
    const paymentMethod = ['razorpay', 'cod', 'test'].includes(requestedMethod) ? requestedMethod : 'cod';
    const paymentChannel = cleanString(req.body.payment_channel || '', 40);

    const settings = await getSettingsMap(db);
    const activeAll = await db.collection('products').find({ status: 'active' }).toArray();
    const catalogRules = getCatalogRules(settings, activeAll);
    const freeThreshold = Number(settings.free_shipping_threshold ?? 999);
    const flatShipping = Number(settings.shipping_flat_rate ?? 79);
    const configuredCodFee = Object.prototype.hasOwnProperty.call(settings, 'cod_fee')
      ? String(settings.cod_fee ?? '').trim() === ''
        ? 0
        : Math.max(0, Number(settings.cod_fee) || 0)
      : 100;
    const configuredUpiDiscount = Math.max(0, Number(settings.upi_discount ?? 0));

    let subtotal = 0;
    const preparedItems = [];

    for (const line of itemsInput) {
      const variantId = Number(line.variant_id || 0);
      const lineSku = cleanString(line.sku || '', 80).toUpperCase();
      const qty = Math.max(1, Number(line.quantity || 1));

      let prodDoc = null;
      if (variantId > 0) {
        prodDoc = await db.collection('products').findOne({ status: 'active', 'variants.id': variantId });
      }
      if (!prodDoc && lineSku) {
        prodDoc = await db.collection('products').findOne({ status: 'active', 'variants.sku': lineSku });
      }
      if (!prodDoc) {
        throw new Error('One of the selected items is no longer available.');
      }

      const matchedVar =
        (variantId > 0 && prodDoc.variants.find((v) => Number(v.id) === variantId)) ||
        (lineSku && prodDoc.variants.find((v) => String(v.sku).toUpperCase() === lineSku));

      if (!matchedVar) {
        throw new Error('One of the selected items is no longer available.');
      }
      if (catalogRules.blockedGendersSet.has(String(prodDoc.gender || 'Boys').toLowerCase())) {
        throw new Error(`${prodDoc.name} is currently unavailable.`);
      }
      if (matchedVar.is_blocked || catalogRules.blockedSizesSet.has(normSizeKey(matchedVar.size || ''))) {
        throw new Error(`${prodDoc.name} (${matchedVar.size}) is currently blocked or unavailable.`);
      }

      // Atomic stock decrement guarded by $gte: qty
      const upd = await db.collection('products').updateOne(
        {
          id: prodDoc.id,
          variants: { $elemMatch: { id: matchedVar.id, stock_qty: { $gte: qty } } },
        },
        { $inc: { 'variants.$.stock_qty': -qty } }
      );
      if (upd.modifiedCount === 0) {
        throw new Error(`Insufficient stock for ${prodDoc.name} (${matchedVar.size}).`);
      }
      deductedVariants.push({ productId: prodDoc.id, variantId: matchedVar.id, qty });

      const unitPrice =
        matchedVar.price_override !== null && matchedVar.price_override !== undefined
          ? Number(matchedVar.price_override)
          : Number(prodDoc.price);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      preparedItems.push({
        product_id: Number(prodDoc.id),
        variant_id: Number(matchedVar.id),
        product_name: prodDoc.name,
        sku: matchedVar.sku || prodDoc.sku,
        color_name: matchedVar.color_name,
        size: matchedVar.size,
        unit_price: unitPrice,
        quantity: qty,
        line_total: lineTotal,
      });
    }

    let discountAmount = 0;
    let couponCode = null;
    if (req.body.coupon_code) {
      const couponResult = await evaluateCoupon(db, req.body.coupon_code, subtotal);
      if (couponResult) {
        discountAmount = couponResult.discount_amount;
        couponCode = couponResult.code;
      }
    }

    const netSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingAmount = netSubtotal >= freeThreshold ? 0 : flatShipping;
    const codFee = paymentMethod === 'cod' ? configuredCodFee : 0;
    const prepaidDiscount =
      paymentMethod === 'razorpay' && configuredUpiDiscount > 0 ? Math.min(netSubtotal, configuredUpiDiscount) : 0;
    discountAmount = Math.round((discountAmount + prepaidDiscount) * 100) / 100;
    const totalAmount = Math.round((Math.max(0, subtotal - discountAmount) + shippingAmount + codFee) * 100) / 100;

    const orderNumber = 'MOWS-' + new Date().getFullYear() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const paymentStatus = paymentMethod === 'test' ? 'paid' : paymentMethod === 'cod' ? 'cod_pending' : 'pending';
    const orderStatus = paymentMethod === 'test' ? 'confirmed' : 'placed';

    let razorpayOrderId = null;
    if (paymentMethod === 'razorpay') {
      if (!config.razorpay.enabled || !config.razorpay.keyId) {
        throw new Error('Online payment gateway is not configured yet. Please select Cash on Delivery.');
      }
      razorpayOrderId = await createRazorpayOrder(config, totalAmount, orderNumber);
    }

    const orderId = await nextId(db, 'orders');
    const noteParts = [
      req.body.notes || '',
      codFee > 0 ? `COD Fee: ₹${Math.round(codFee)}` : '',
      paymentChannel ? `Channel: ${paymentChannel}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    await db.collection('orders').insertOne({
      id: orderId,
      order_number: orderNumber,
      user_id: Number(req.authUser.sub),
      customer_name: cleanString(req.body.customer_name, 120),
      customer_email: email,
      customer_phone: phone,
      shipping_address: cleanString(req.body.shipping_address, 500),
      city: cleanString(req.body.city, 100),
      state: cleanString(req.body.state, 100),
      pincode: cleanString(req.body.pincode, 15),
      subtotal,
      discount_amount: discountAmount,
      shipping_amount: shippingAmount,
      total_amount: totalAmount,
      coupon_code: couponCode,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: null,
      order_status: orderStatus,
      courier_name: null,
      tracking_number: null,
      notes: cleanString(noteParts, 400) || null,
      items: preparedItems,
      created_at: new Date().toISOString(),
    });

    return sendSuccess(
      res,
      {
        order_id: orderId,
        order_number: orderNumber,
        subtotal,
        discount_amount: discountAmount,
        shipping_amount: shippingAmount,
        cod_fee: codFee,
        total_amount: totalAmount,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        order_status: orderStatus,
        razorpay: razorpayOrderId
          ? {
              key_id: config.razorpay.keyId,
              order_id: razorpayOrderId,
              amount_paise: Math.round(totalAmount * 100),
            }
          : null,
      },
      201
    );
  } catch (err) {
    // Compensating rollback for any already-deducted inventory
    for (const d of deductedVariants) {
      await db.collection('products').updateOne(
        { id: d.productId, 'variants.id': d.variantId },
        { $inc: { 'variants.$.stock_qty': d.qty } }
      );
    }
    return sendError(res, err.message, err.statusCode || 422);
  }
});

router.post('/orders/verify-payment', requireUser, handleVerifyPayment);

router.post('/orders/webhook', async (req, res) => {
  try {
    const db = await getDb();
    const config = getConfig();
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const secret = config.razorpay.webhookSecret || '';
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body);

    if (!secret || !signature) {
      return sendError(res, 'Webhook signature missing or secret unconfigured.', 400);
    }

    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (
      expected.length !== signature.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
    ) {
      return sendError(res, 'Invalid webhook signature.', 401);
    }

    const event = typeof req.body === 'object' ? req.body : JSON.parse(rawBody);
    const eventName = event?.event || '';

    if (eventName === 'payment.captured' || eventName === 'order.paid') {
      const paymentEntity = event?.payload?.payment?.entity || {};
      const rzpOrderId = paymentEntity.order_id || event?.payload?.order?.entity?.id || '';
      const rzpPaymentId = paymentEntity.id || '';
      if (rzpOrderId) {
        const order = await db.collection('orders').findOne({ razorpay_order_id: rzpOrderId });
        if (order) {
          await db.collection('orders').updateOne(
            { _id: order._id },
            {
              $set: {
                payment_status: 'paid',
                order_status: order.order_status === 'placed' ? 'confirmed' : order.order_status,
                razorpay_payment_id: rzpPaymentId || order.razorpay_payment_id,
              },
            }
          );
        }
      }
    } else if (eventName === 'refund.processed' || eventName === 'order.refunded') {
      const refundEntity = event?.payload?.refund?.entity || {};
      const paymentId = refundEntity.payment_id || event?.payload?.payment?.entity?.id || '';
      if (paymentId) {
        await db.collection('orders').updateOne(
          { razorpay_payment_id: paymentId },
          { $set: { payment_status: 'refunded', order_status: 'cancelled' } }
        );
      }
    }

    return sendSuccess(res, { received: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/orders/track', async (req, res) => {
  try {
    const db = await getDb();
    const orderNumber = cleanString(req.query.order_number || '', 40).toUpperCase();
    const contact = cleanString(req.query.contact || '', 180).toLowerCase();

    if (!orderNumber || !contact) {
      return sendError(res, 'Order number and email/phone are required to track an order.', 422);
    }

    const emailRegex = new RegExp(`^${contact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const order = await db.collection('orders').findOne({
      order_number: orderNumber,
      $or: [{ customer_email: emailRegex }, { customer_phone: contact }],
    });

    if (!order) {
      return sendError(res, 'No matching order found. Please check your order number and email/phone.', 404);
    }

    return sendSuccess(res, { ...order, _id: undefined, id: Number(order.id) });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

module.exports = router;
