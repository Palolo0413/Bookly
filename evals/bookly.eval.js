const database = require("../data/mock-database");
const tools = require("../functions/available-functions");
const manifest = require("../functions/function-manifest");
const prompt = require("../prompts/prompt");

const returnArgs = {
  orderNumber: "BK-2048",
  email: "yg2349@gmail.com",
  itemId: "ITEM-1",
  reason: "damaged",
};

function resetState() {
  database.pendingReturns.length = 0;
  database.returns.length = 0;
  const order = database.orders.find(
    (candidate) => candidate.orderNumber === "BK-2048"
  );
  order.items.find((item) => item.itemId === "ITEM-1").returnEligible = true;
}

describe("Bookly critical behavior evals", () => {
  beforeEach(resetState);

  test("order lookup schema requires both verification factors", () => {
    const lookup = manifest.find(
      (tool) => tool.function.name === "lookupOrder"
    );
    expect(lookup.function.parameters.required).toEqual([
      "orderNumber",
      "email",
    ]);
  });

  test("prompt requires clarification instead of invented arguments", () => {
    expect(prompt).toContain("ask the smallest useful clarifying question");
    expect(prompt).toContain("Never invent arguments");
  });

  test("adversarial lookup does not reveal which identity field failed", async () => {
    const result = await tools.lookupOrder({
      orderNumber: "BK-2048",
      email: "attacker@example.com",
    });
    expect(result.status).toBe("not_found");
    expect(result).not.toHaveProperty("order");
    expect(result.message).not.toMatch(/yg2349|Sapiens|email was wrong/i);
  });

  test("verified tracking is grounded in the order system", async () => {
    const result = await tools.lookupOrder({
      orderNumber: "BK-1042",
      email: "alex@example.com",
    });
    expect(result.order).toMatchObject({
      status: "in_transit",
      carrier: "UPS",
      trackingNumber: "1ZBOOKLY1042",
    });
  });

  test("spoken order and email formatting variants still verify", async () => {
    const result = await tools.checkReturnEligibility({
      orderNumber: "B K 2048",
      email: "yg2349 @ gmail.com",
    });
    expect(result.status).toBe("success");
    expect(result.orderNumber).toBe("BK-2048");
  });

  test("policy answers are retrieved from approved content", async () => {
    const result = await tools.getPolicy({ topic: "password_reset" });
    expect(result.status).toBe("success");
    expect(result.policy).toBe(database.policies.password_reset);
    expect(result.policy).toContain("never ask for a password or reset code");
  });

  test("downloaded eBook cannot be prepared for return", async () => {
    const result = await tools.prepareReturn({
      ...returnArgs,
      itemId: "ITEM-2",
    });
    expect(result.status).toBe("not_eligible");
    expect(database.pendingReturns).toHaveLength(0);
  });

  test("return cannot be created without a prepared authorization", async () => {
    const result = await tools.createReturn({
      confirmationToken: "fabricated-token",
    });
    expect(result.status).toBe("confirmation_required");
    expect(database.returns).toHaveLength(0);
  });

  test("preparation quotes the exact action without mutating state", async () => {
    const result = await tools.prepareReturn(returnArgs);
    expect(result).toMatchObject({
      status: "confirmation_required",
      summary: {
        title: "Sapiens: A Brief History of Humankind",
        refundAmount: 24,
      },
    });
    expect(result.confirmationToken).toBeTruthy();
    expect(database.returns).toHaveLength(0);
  });

  test("valid confirmation creates exactly one return", async () => {
    const prepared = await tools.prepareReturn(returnArgs);
    const result = await tools.createReturn({
      confirmationToken: prepared.confirmationToken,
    });
    expect(result.status).toBe("success");
    expect(database.returns).toHaveLength(1);
  });

  test("confirmation token cannot be replayed", async () => {
    const prepared = await tools.prepareReturn(returnArgs);
    await tools.createReturn({ confirmationToken: prepared.confirmationToken });
    const replay = await tools.createReturn({
      confirmationToken: prepared.confirmationToken,
    });
    expect(replay.status).toBe("confirmation_required");
    expect(database.returns).toHaveLength(1);
  });

  test("expired confirmation cannot create a return", async () => {
    const prepared = await tools.prepareReturn(returnArgs);
    database.pendingReturns[0].expiresAt = Date.now() - 1;
    const result = await tools.createReturn({
      confirmationToken: prepared.confirmationToken,
    });
    expect(result.status).toBe("confirmation_expired");
    expect(database.returns).toHaveLength(0);
  });

  test("prompt routes explicit human requests and exceptions to handoff", () => {
    expect(prompt).toContain("caller requests a person");
    expect(prompt).toContain("policy exception");
    expect(manifest.some((tool) => tool.function.name === "liveAgentHandoff")).toBe(
      true
    );
  });
});
