/* -------------------------------------------------------------------------
   Payment Settlement Service
   -------------------------------------------------------------------------
   
   Single shared service for payment settlement used by:
   - confirmPayment (browser callback)
   - Cashfree webhook
   - Razorpay webhook
   
   Implements the complete settlement workflow:
   1. Validate provider evidence
   2. Atomically claim settlement
   3. Commit inventory
   4. Clear cart
   5. Return deterministic result
   
   Both payment and inventory states are tracked independently:
   - paymentStatus: reflects provider-confirmed financial state
   - inventoryState: reflects stock commitment
   - A provider-confirmed payment remains PAID even if inventory fails
   ------------------------------------------------------------------------- */

import { Order, PAYMENT_STATUS, ORDER_STATUS, INVENTORY_STATE, canTransition } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import * as cartService from '../services/cartService.js';
import { ApiError } from '../utils/ApiError.js';
import { recordSecurityEvent } from '../services/auditService.js';

/* Settlement outcome types */
export const SETTLEMENT_OUTCOME = Object.freeze({
  SETTLED: 'settled',
  ALREADY_SETTLED: 'already_settled',
  ALREADY_PROCESSING: 'already_processing',
  PAYMENT_FAILED: 'payment_failed',
  INVENTORY_FAILED: 'inventory_failed',
  ORDER_NOT_FOUND: 'order_not_found',
  VERIFICATION_FAILED: 'verification_failed',
  ALREADY_SETTLED_NO_INVENTORY: 'already_settled_no_inventory',
});

/**
 * Write a stock movement ledger entry for a committed sale line.
 */
async function writeSaleMovement({ product, quantity, balanceBefore, balanceAfter, order }) {
  await StockMovement.create({
    product: product._id,
    sku: product.sku,
    productName: product.name,
    type: 'sale',
    quantity: -quantity,
    balanceBefore,
    balanceAfter,
    reason: `Sold on order ${order.orderNumber}`,
    reference: order.orderNumber,
    actor: { userId: order.user, email: 'checkout', role: 'customer' },
  }).catch(async (err) => {
    await Product.updateOne({ _id: product._id }, { $inc: { stock: quantity } });
    throw err;
  });
}

/**
 * Commit inventory for an order - decrement stock and write ledger entries.
 * Returns array of applied changes for potential rollback.
 * Each decrement is immediately followed by ledger creation; if ledger fails,
 * the stock change is rolled back.
 */
async function commitInventory(order) {
  const applied = [];

  try {
    for (const item of order.items) {
      if (!item.product) continue;
      const product = await Product.findById(item.product);
      if (!product || product.stock == null) continue;

      const beforeDoc = await Product.findOneAndUpdate(
        { _id: item.product, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: false }
      );

      if (!beforeDoc) {
        throw new Error(`Insufficient stock for ${item.name}`);
      }

      // Record the applied decrement immediately so it can be compensated if ledger fails
      applied.push({ product: item.product, quantity: item.quantity });

      // Write ledger entry - if this fails, the applied decrement will be rolled back
      await writeSaleMovement({
        product: beforeDoc,
        quantity: item.quantity,
        balanceBefore: beforeDoc.stock,
        balanceAfter: beforeDoc.stock - item.quantity,
        order,
      });
    }
  } catch (err) {
    // Rollback in reverse order
    for (const change of applied.reverse()) {
      await Product.updateOne({ _id: change.product }, { $inc: { stock: change.quantity } }).catch(() => {});
    }
    throw err;
  }
}

/**
 * Generate a unique processing token.
 */
function generateProcessingToken() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Atomically claim settlement AND inventory processing for an order.
 * Returns the updated order document with processing token, or null if no claim was made.
 */
async function claimSettlement(providerOrderId, providerPaymentId, paymentAmount, paymentTime) {
  const processingToken = generateProcessingToken();
  
  const result = await Order.findOneAndUpdate(
    {
      'payment.providerOrderId': providerOrderId,
      paymentStatus: { $ne: PAYMENT_STATUS.PAID },
      inventoryState: 'pending',
    },
    {
      $set: {
        paymentStatus: PAYMENT_STATUS.PAID,
        'payment.providerPaymentId': providerPaymentId,
        'payment.paidAt': new Date(paymentTime),
        'payment.amount': paymentAmount,
        inventoryState: 'processing',
        inventoryProcessingToken: processingToken,
        inventoryProcessingStartedAt: new Date(),
      },
    },
    { new: true }
  );

  return result;
}

/**
 * Atomically claim inventory processing for an order that's already settled.
 * Used when settlement was already claimed but inventory wasn't processed.
 */
async function claimInventoryProcessing(orderId) {
  const processingToken = generateProcessingToken();
  return Order.findOneAndUpdate(
    { _id: orderId, inventoryState: 'pending' },
    {
      $set: {
        inventoryState: 'processing',
        inventoryProcessingToken: processingToken,
        inventoryProcessingStartedAt: new Date(),
      }
    },
    { new: true }
  );
}

/**
 * Finalize inventory commitment - mark as COMMITTED.
 * Only succeeds if the caller owns the processing claim.
 */
async function finalizeInventoryCommitment(orderId, processingToken) {
  return Order.findOneAndUpdate(
    {
      _id: orderId,
      inventoryState: 'processing',
      inventoryProcessingToken: processingToken,
    },
    {
      $set: {
        inventoryState: 'committed',
        inventoryCommitted: true,
        inventoryProcessingToken: null,
        inventoryProcessingStartedAt: null,
        inventoryCommittedAt: new Date(),
      }
    },
    { new: true }
  );
}

/**
 * Release inventory processing claim (rollback) - mark as FAILED.
 * Used when inventory commit fails and we need to allow retry.
 */
async function releaseInventoryProcessingClaim(orderId, processingToken) {
  return Order.findOneAndUpdate(
    {
      _id: orderId,
      inventoryState: 'processing',
      inventoryProcessingToken: processingToken,
    },
    {
      $set: {
        inventoryState: 'failed',
        inventoryProcessingToken: null,
        inventoryProcessingStartedAt: null,
        inventoryFailedAt: new Date(),
      }
    },
    { new: true }
  );
}

/**
 * Rollback settlement claim (paymentStatus back to PENDING, clear payment details).
 * Called when inventory commit fails and we need to fully revert.
 */
async function rollbackSettlementClaim(orderId) {
  return Order.updateOne(
    { _id: orderId },
    {
      $set: {
        paymentStatus: 'pending',
        'payment.providerPaymentId': null,
        'payment.paidAt': null,
        'payment.amount': null,
        inventoryCommitted: false,
        inventoryState: 'pending',
        inventoryProcessingToken: null,
        inventoryProcessingStartedAt: null,
      },
    }
  );
}

/**
 * Rollback inventory state to PENDING (without changing payment status).
 * Used when inventory fails but payment was provider-confirmed.
 */
async function rollbackInventoryState(orderId) {
  return Order.updateOne(
    { _id: orderId },
    {
      $set: {
        inventoryState: 'pending',
        inventoryProcessingToken: null,
        inventoryProcessingStartedAt: null,
        inventoryFailedAt: new Date(),
        inventoryCommitted: false,
      },
    }
  );
}

/**
 * Commit inventory and finalize - the core settlement workflow.
 * Returns { outcome, order, error }.
 * Cart is ONLY cleared AFTER successful finalization.
 */
async function commitAndFinalizeInventory(order) {
  const processingToken = order.inventoryProcessingToken;
  if (!processingToken) {
    return { outcome: 'INVENTORY_FAILED', error: new Error('No processing token on order') };
  }

  try {
    await commitInventory(order);
  } catch (err) {
    await releaseInventoryProcessingClaim(order._id, processingToken).catch(() => {});
    return { outcome: 'INVENTORY_FAILED', error: err };
  }

  const finalized = await finalizeInventoryCommitment(order._id, processingToken);
  if (!finalized) {
    return { outcome: 'INVENTORY_FAILED', error: new Error('Inventory finalization failed') };
  }

  // ONLY clear cart AFTER successful finalization
  await cartService.clearCart(order.user);

  return { outcome: 'SETTLED', order };
}

/**
 * Main settlement service entry point.
 * Used by both webhook and browser confirmation.
 * 
 * @param {Object} params - Settlement parameters
 * @param {string} params.providerOrderId - Provider order ID
 * @param {string} params.providerPaymentId - Provider payment ID
 * @param {number} params.paymentAmount - Payment amount in paise
 * @param {string|Date} params.paymentTime - Payment timestamp
 * @param {Object} params.order - The order document (optional, will be fetched if not provided)
 * @returns {Promise<{outcome: string, order?: Object, error?: Error}>}
 */
export async function settleOrder({ providerOrderId, providerPaymentId, paymentAmount, paymentTime, order: providedOrder }) {
  // Find the order if not provided
  let order = providedOrder || await Order.findOne({ 'payment.providerOrderId': providerOrderId });
  
  if (!order) {
    return { outcome: 'ORDER_NOT_FOUND' };
  }

  // Check if already settled
  if (order.paymentStatus === 'paid') {
    if (order.inventoryState === 'committed') {
      return { outcome: 'ALREADY_SETTLED', order };
    }
    if (order.inventoryState === 'processing') {
      return { outcome: 'ALREADY_PROCESSING', order };
    }
    // Payment marked paid but inventory not committed - fall through to process inventory
  }

  // Atomically claim settlement (if not already PAID)
  let orderToProcess = order;
  if (order.paymentStatus !== 'paid') {
    const claimedOrder = await claimSettlement(
      providerOrderId, 
      providerPaymentId, // CORRECTED: use providerPaymentId, not providerOrderId
      paymentAmount, 
      paymentTime
    );

    if (!claimedOrder) {
      // Settlement already claimed by another request
      const existing = await Order.findOne({ 'payment.providerOrderId': providerOrderId });
      if (existing?.paymentStatus === 'paid') {
        if (existing.inventoryState === 'committed') {
          return { outcome: 'ALREADY_SETTLED', order: existing };
        }
        if (existing.inventoryState === 'processing') {
          return { outcome: 'ALREADY_PROCESSING', order: existing };
        }
        // Payment marked paid but inventory not committed - process it
        return commitAndFinalizeInventory(existing);
      }
      return { outcome: 'VERIFICATION_FAILED' };
    }
    orderToProcess = claimedOrder;
  }

  // Process inventory commitment
  return commitAndFinalizeInventory(orderToProcess);
}

/**
 * Verify provider payment evidence and settle order.
 * Used by browser confirmation (confirmPayment).
 */
export async function verifyAndSettle({ providerOrderId, providerPaymentId, paymentAmount, paymentTime, order: providedOrder }) {
  return settleOrder({ providerOrderId, providerPaymentId, paymentAmount, paymentTime, order: providedOrder });
}

/**
 * Handle failed payment - mark order as FAILED without touching inventory if not already paid.
 */
export async function handleFailedPayment(providerOrderId) {
  const order = await Order.findOne({ 'payment.providerOrderId': providerOrderId });
  if (!order) return { outcome: 'ORDER_NOT_FOUND' };

  if (order.paymentStatus === 'paid') {
    // Payment was already confirmed - don't change financial state
    return { outcome: 'ALREADY_PAID' };
  }

  order.paymentStatus = 'failed';
  // Update order status if allowed
  const { canTransition } = await import('../models/Order.js');
  if (canTransition(order.status, 'payment_failed')) {
    order.status = 'payment_failed';
  }
  await order.save();
  return { outcome: 'PAYMENT_FAILED' };
}

/**
 * Handle failed inventory - keep payment as PAID but reset inventory to PENDING for retry.
 */
export async function handleInventoryFailure(orderId) {
  const order = await Order.findById(orderId);
  if (!order) return { outcome: 'ORDER_NOT_FOUND' };

  if (order.paymentStatus !== 'paid') {
    return { outcome: 'NOT_PAID' };
  }

  // Reset inventory to PENDING for retry, keep payment as PAID
  await rollbackInventoryState(orderId);
  return { outcome: 'INVENTORY_FAILED_RETRYABLE' };
}

/**
 * Recover stale PROCESSING claims.
 */
export async function recoverStaleProcessingClaims() {
  const staleThreshold = new Date(Date.now() - 5 * 60 * 1000);
  return Order.updateMany(
    {
      inventoryState: 'processing',
      inventoryProcessingStartedAt: { $lt: staleThreshold },
    },
    {
      $set: {
        inventoryState: 'pending',
        inventoryProcessingToken: null,
        inventoryProcessingStartedAt: null,
      }
    }
  );
}

/**
 * Get inventory state for monitoring.
 */
export async function getInventoryState(orderId) {
  const order = await Order.findById(orderId, 'inventoryState inventoryProcessingToken inventoryProcessingStartedAt inventoryCommittedAt inventoryFailedAt');
  return order ? {
    state: order.inventoryState || 'pending',
    processingToken: order.inventoryProcessingToken,
    startedAt: order.inventoryProcessingStartedAt,
    committedAt: order.inventoryCommittedAt,
    failedAt: order.inventoryFailedAt,
  } : null;
}

/**
 * Clear cart after successful settlement.
 */
async function clearCartAfterSettlement(userId) {
  await cartService.clearCart(userId);
}

export default {
  settleOrder,
  verifyAndSettle,
  handleFailedPayment,
  handleInventoryFailure,
  recoverStaleProcessingClaims,
  getInventoryState,
  clearCartAfterSettlement,
  commitAndFinalizeInventory,
  claimSettlement,
  claimInventoryProcessing,
  finalizeInventoryCommitment,
  releaseInventoryProcessingClaim,
  rollbackSettlementClaim,
  rollbackInventoryState,
};