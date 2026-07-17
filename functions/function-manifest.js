const tools = [
  {
    type: "function",
    function: {
      name: "lookupOrder",
      description:
        "Look up a Bookly order after the caller provides both the order number and the email address used for the purchase.",
      parameters: {
        type: "object",
        properties: {
          orderNumber: {
            type: "string",
            description: "Bookly order number, for example BK-1042.",
          },
          email: {
            type: "string",
            description: "Email address used to place the order.",
          },
        },
        required: ["orderNumber", "email"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "checkReturnEligibility",
      description:
        "Check which items in an order are eligible for return and the refund method. This does not create a return.",
      parameters: {
        type: "object",
        properties: {
          orderNumber: { type: "string" },
          email: { type: "string" },
        },
        required: ["orderNumber", "email"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepareReturn",
      description:
        "Prepare a return authorization after eligibility is known and the caller has selected an item and reason. This does not create the return. Use its result to recap the exact title and refund, then ask for explicit confirmation.",
      parameters: {
        type: "object",
        properties: {
          orderNumber: { type: "string" },
          email: { type: "string" },
          itemId: {
            type: "string",
            description: "Exact item ID returned by checkReturnEligibility.",
          },
          reason: {
            type: "string",
            enum: [
              "damaged",
              "wrong_item",
              "changed_mind",
              "not_as_described",
              "other",
            ],
          },
        },
        required: ["orderNumber", "email", "itemId", "reason"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "createReturn",
      description:
        "Create a prepared return. Call only in the turn immediately after the caller explicitly confirms the prepared title and refund.",
      parameters: {
        type: "object",
        properties: {
          confirmationToken: {
            type: "string",
            description:
              "Internal token returned by prepareReturn. Never ask the caller for it or read it aloud.",
          },
        },
        required: ["confirmationToken"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getPolicy",
      description:
        "Retrieve an approved Bookly policy answer. Use this rather than answering policy questions from memory.",
      parameters: {
        type: "object",
        properties: {
          topic: {
            type: "string",
            enum: [
              "shipping",
              "returns",
              "refunds",
              "password_reset",
              "international_shipping",
            ],
          },
        },
        required: ["topic"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "liveAgentHandoff",
      description:
        "Hand off to a human for an explicit request, an unsupported action, repeated verification failure, fraud, threats, or a policy exception.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            enum: [
              "user_requested",
              "verification_failed",
              "policy_exception",
              "fraud_or_safety",
              "unsupported_request",
            ],
          },
          context: {
            type: "string",
            description: "A concise, privacy-conscious summary for the human agent.",
          },
        },
        required: ["reason", "context"],
        additionalProperties: false,
      },
    },
  },
];

module.exports = tools;
