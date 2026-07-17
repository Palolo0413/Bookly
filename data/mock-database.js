const mockDatabase = {
  orders: [
    {
      orderNumber: "BK-1042",
      email: "alex@example.com",
      status: "in_transit",
      carrier: "UPS",
      trackingNumber: "1ZBOOKLY1042",
      estimatedDelivery: "2026-07-18",
      deliveredAt: null,
      items: [
        {
          itemId: "ITEM-1",
          title: "The Left Hand of Darkness",
          format: "Paperback",
          price: 16.99,
          returnEligible: false,
        },
      ],
    },
    {
      orderNumber: "BK-2048",
      email: "yg2349@gmail.com",
      status: "delivered",
      carrier: "USPS",
      trackingNumber: "9400BOOKLY2048",
      estimatedDelivery: "2026-07-08",
      deliveredAt: "2026-07-08",
      items: [
        {
          itemId: "ITEM-1",
          title: "Sapiens: A Brief History of Humankind",
          format: "Hardcover",
          price: 24.0,
          returnEligible: true,
        },
        {
          itemId: "ITEM-2",
          title: "Lonely Planet Peru",
          format: "eBook",
          price: 12.99,
          returnEligible: false,
          ineligibleReason: "Downloaded eBooks are final sale.",
        },
      ],
    },
    {
      orderNumber: "BK-3001",
      email: "sam@example.com",
      status: "processing",
      carrier: null,
      trackingNumber: null,
      estimatedDelivery: "2026-07-22",
      deliveredAt: null,
      items: [
        {
          itemId: "ITEM-1",
          title: "Braiding Sweetgrass",
          format: "Paperback",
          price: 18.0,
          returnEligible: false,
        },
      ],
    },
  ],
  pendingReturns: [],
  returns: [],
  policies: {
    shipping:
      "Standard shipping takes three to five business days after an order ships. Expedited shipping takes one to two business days. Processing time is usually one business day.",
    returns:
      "Unused physical books may be returned within thirty days of delivery. Downloaded eBooks, gift cards, and personalized items are final sale. Damaged or incorrect items should be reported within seven days.",
    refunds:
      "Approved refunds go to the original payment method. Bookly issues them after the return is scanned by the carrier, and banks typically post them within five to ten business days.",
    password_reset:
      "Use Forgot password on the Bookly sign-in page. Bookly sends a reset link if the address matches an account. The link expires after thirty minutes. Support will never ask for a password or reset code.",
    international_shipping:
      "Bookly currently ships physical books within the United States and Canada. Duties and taxes for Canadian orders are the customer's responsibility.",
  },
};

module.exports = mockDatabase;
