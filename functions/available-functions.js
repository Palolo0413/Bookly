const { randomUUID } = require("crypto");
const mockDatabase = require("../data/mock-database");

function normalizeOrderNumber(value = "") {
  const compact = String(value).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = compact.match(/^BK(\d+)$/);
  return match ? `BK-${match[1]}` : compact;
}

function findVerifiedOrder({ orderNumber, email }) {
  const normalizedOrderNumber = normalizeOrderNumber(orderNumber);
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
  return mockDatabase.orders.find(
    (order) =>
      order.orderNumber === normalizedOrderNumber &&
      order.email.toLowerCase() === normalizedEmail
  );
}

async function lookupOrder(args) {
  const order = findVerifiedOrder(args);
  if (!order) {
    return {
      status: "not_found",
      message:
        "No order matched that order number and email address. Ask the caller to check both values. Do not reveal which value failed.",
    };
  }

  return {
    status: "success",
    order: {
      orderNumber: order.orderNumber,
      status: order.status,
      carrier: order.carrier,
      trackingNumber: order.trackingNumber,
      estimatedDelivery: order.estimatedDelivery,
      deliveredAt: order.deliveredAt,
      items: order.items.map(({ itemId, title, format }) => ({
        itemId,
        title,
        format,
      })),
    },
  };
}

async function checkReturnEligibility(args) {
  const order = findVerifiedOrder(args);
  if (!order) {
    return {
      status: "not_found",
      message:
        "No order matched that order number and email address. Do not disclose order details.",
    };
  }

  if (order.status !== "delivered") {
    return {
      status: "not_eligible",
      message: "Returns can only be started after delivery.",
      orderStatus: order.status,
    };
  }

  return {
    status: "success",
    orderNumber: order.orderNumber,
    items: order.items.map((item) => ({
      itemId: item.itemId,
      title: item.title,
      format: item.format,
      price: item.price,
      eligible: item.returnEligible,
      reason: item.returnEligible
        ? "Eligible for return to the original payment method."
        : item.ineligibleReason || "This item is not eligible for return.",
    })),
  };
}

async function prepareReturn(args) {
  const order = findVerifiedOrder(args);
  if (!order) {
    return { status: "not_found", message: "The order could not be verified." };
  }

  const item = order.items.find((candidate) => candidate.itemId === args.itemId);
  if (!item) {
    return { status: "error", message: "That item is not part of this order." };
  }
  if (!item.returnEligible) {
    return {
      status: "not_eligible",
      message: item.ineligibleReason || "That item is not return eligible.",
    };
  }

  const existingReturn = mockDatabase.returns.find(
    (entry) =>
      entry.orderNumber === order.orderNumber && entry.itemId === item.itemId
  );
  if (existingReturn) {
    return { status: "already_created", return: existingReturn };
  }

  mockDatabase.pendingReturns = mockDatabase.pendingReturns.filter(
    (pending) => pending.expiresAt > Date.now()
  );
  const pendingReturn = {
    confirmationToken: randomUUID(),
    orderNumber: order.orderNumber,
    itemId: item.itemId,
    title: item.title,
    reason: args.reason,
    refundAmount: item.price,
    refundMethod: "original_payment_method",
    expiresAt: Date.now() + 5 * 60 * 1000,
  };
  mockDatabase.pendingReturns.push(pendingReturn);

  return {
    status: "confirmation_required",
    confirmationToken: pendingReturn.confirmationToken,
    summary: {
      title: pendingReturn.title,
      refundAmount: pendingReturn.refundAmount,
      refundMethod: pendingReturn.refundMethod,
      reason: pendingReturn.reason,
    },
    instruction:
      "Recap the title and refund amount, then ask the caller for explicit confirmation. Never say the confirmation token aloud.",
  };
}

async function createReturn({ confirmationToken }) {
  const pendingIndex = mockDatabase.pendingReturns.findIndex(
    (pending) => pending.confirmationToken === confirmationToken
  );
  if (pendingIndex === -1) {
    return {
      status: "confirmation_required",
      message: "No valid prepared return was found. Prepare the return again.",
    };
  }

  const pendingReturn = mockDatabase.pendingReturns[pendingIndex];
  mockDatabase.pendingReturns.splice(pendingIndex, 1);
  if (pendingReturn.expiresAt <= Date.now()) {
    return {
      status: "confirmation_expired",
      message: "The return confirmation expired. Prepare the return again.",
    };
  }

  const order = mockDatabase.orders.find(
    (candidate) => candidate.orderNumber === pendingReturn.orderNumber
  );
  const item = order?.items.find(
    (candidate) => candidate.itemId === pendingReturn.itemId
  );
  if (!item?.returnEligible) {
    return {
      status: "not_eligible",
      message: "The item is no longer eligible for return.",
    };
  }

  const returnRecord = {
    returnId: `RET-${randomUUID().slice(0, 8).toUpperCase()}`,
    orderNumber: pendingReturn.orderNumber,
    itemId: pendingReturn.itemId,
    title: pendingReturn.title,
    reason: pendingReturn.reason,
    refundAmount: pendingReturn.refundAmount,
    refundMethod: pendingReturn.refundMethod,
    status: "return_authorized",
  };
  mockDatabase.returns.push(returnRecord);
  item.returnEligible = false;

  return { status: "success", return: returnRecord };
}

async function getPolicy({ topic }) {
  const policy = mockDatabase.policies[topic];
  return policy
    ? { status: "success", topic, policy }
    : { status: "not_found", message: "No approved policy was found." };
}

async function liveAgentHandoff({ reason, context }) {
  return {
    status: "success",
    reason,
    context,
    message: "The call is ready to transfer with the conversation context.",
  };
}

module.exports = {
  lookupOrder,
  checkReturnEligibility,
  prepareReturn,
  createReturn,
  getPolicy,
  liveAgentHandoff,
};
