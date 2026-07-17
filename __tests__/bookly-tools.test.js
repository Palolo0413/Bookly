const tools = require("../functions/available-functions");
const database = require("../data/mock-database");

describe("Bookly support tools", () => {
  beforeEach(() => {
    database.pendingReturns.length = 0;
    database.returns.length = 0;
    const item = database.orders
      .find((order) => order.orderNumber === "BK-2048")
      .items.find((candidate) => candidate.itemId === "ITEM-1");
    item.returnEligible = true;
  });

  test("does not reveal an order when verification fails", async () => {
    const result = await tools.lookupOrder({
      orderNumber: "BK-1042",
      email: "wrong@example.com",
    });

    expect(result).toEqual(
      expect.objectContaining({ status: "not_found" })
    );
    expect(result).not.toHaveProperty("order");
  });

  test("returns grounded tracking details for a verified order", async () => {
    const result = await tools.lookupOrder({
      orderNumber: "bk-1042",
      email: "alex@example.com",
    });

    expect(result.status).toBe("success");
    expect(result.order).toEqual(
      expect.objectContaining({
        orderNumber: "BK-1042",
        status: "in_transit",
        carrier: "UPS",
      })
    );
  });

  test("reports eligibility without creating a return", async () => {
    const result = await tools.checkReturnEligibility({
      orderNumber: "BK2048",
      email: "yg2349 @ gmail.com",
    });

    expect(result.status).toBe("success");
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "Sapiens: A Brief History of Humankind",
          eligible: true,
        }),
        expect.objectContaining({ format: "eBook", eligible: false }),
      ])
    );
    expect(database.returns).toHaveLength(0);
  });

  test("requires preparation before creating a return", async () => {
    const result = await tools.createReturn({ confirmationToken: "missing" });

    expect(result.status).toBe("confirmation_required");
    expect(database.returns).toHaveLength(0);
  });

  test("creates a prepared return once", async () => {
    const args = {
      orderNumber: "BK-2048",
      email: "yg2349@gmail.com",
      itemId: "ITEM-1",
      reason: "damaged",
    };

    const prepared = await tools.prepareReturn(args);
    const first = await tools.createReturn({
      confirmationToken: prepared.confirmationToken,
    });
    const second = await tools.createReturn({
      confirmationToken: prepared.confirmationToken,
    });

    expect(prepared.status).toBe("confirmation_required");
    expect(first.status).toBe("success");
    expect(first.return.refundAmount).toBe(24);
    expect(second.status).toBe("confirmation_required");
    expect(database.returns).toHaveLength(1);
  });
});
