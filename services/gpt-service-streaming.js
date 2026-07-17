const EventEmitter = require("events");
const { randomUUID } = require("crypto");
const OpenAI = require("openai");

const availableFunctions = require("../functions/available-functions");
const tools = require("../functions/function-manifest");
const promptTemplate = require("../prompts/prompt");
const { emitTelemetry } = require("./telemetry");

const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const currentDate = new Date().toLocaleDateString("en-US", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});
const systemPrompt = promptTemplate.replace("{{currentDate}}", currentDate);

class GptService extends EventEmitter {
  constructor() {
    super();
    this.openai = new OpenAI();
    this.userContext = [{ role: "system", content: systemPrompt }];
    this.traceId = randomUUID();
    this.turnCount = 0;
    emitTelemetry("session_started", { traceId: this.traceId });
  }

  setUserProfile(userProfile) {
    const { firstName, email } = userProfile.profile;
    const history = userProfile.conversationHistory
      .map((entry) => `${entry.date}: ${entry.summary}`)
      .join(" ");

    this.updateUserContext(
      "system",
      `Known caller profile: first name ${firstName}, purchase email ${email}. ` +
        `Profile data alone is not order verification. Previous support history: ${history}`
    );
  }

  updateUserContext(role, content) {
    this.userContext.push({ role, content });
  }

  async summarizeConversation() {
    const response = await this.openai.chat.completions.create({
      model,
      messages: [
        ...this.userContext,
        {
          role: "system",
          content:
            "Summarize the caller's request, verification status, actions taken, and unresolved need in two concise sentences for a human support agent.",
        },
      ],
    });
    return response.choices[0]?.message?.content || "No summary available.";
  }

  async streamCompletion(messages, interactionCount, options = {}) {
    const startedAt = Date.now();
    const stream = await this.openai.chat.completions.create({
      model,
      messages,
      stream: true,
      ...options,
    });
    const toolCalls = new Map();
    let content = "";

    for await (const chunk of stream) {
      const choice = chunk.choices[0];
      if (!choice) continue;

      if (choice.delta.content) {
        content += choice.delta.content;
        this.emit("gptreply", choice.delta.content, false, interactionCount);
      }

      for (const delta of choice.delta.tool_calls || []) {
        const existing = toolCalls.get(delta.index) || {
          id: "",
          type: "function",
          function: { name: "", arguments: "" },
        };
        if (delta.id) existing.id = delta.id;
        if (delta.function?.name) existing.function.name += delta.function.name;
        if (delta.function?.arguments) {
          existing.function.arguments += delta.function.arguments;
        }
        toolCalls.set(delta.index, existing);
      }
    }

    emitTelemetry("llm_completed", {
      traceId: this.traceId,
      turn: interactionCount,
      durationMs: Date.now() - startedAt,
      toolCallCount: toolCalls.size,
    });
    return { content: content.trim(), toolCalls: [...toolCalls.values()] };
  }

  async executeToolCalls(toolCalls) {
    const results = [];
    let handoff = null;

    for (const toolCall of toolCalls) {
      const functionName = toolCall.function.name;
      const handler = availableFunctions[functionName];
      if (!handler) {
        throw new Error(`Unknown tool requested: ${functionName}`);
      }

      const args = JSON.parse(toolCall.function.arguments || "{}");
      const startedAt = Date.now();
      emitTelemetry("tool_started", {
        traceId: this.traceId,
        tool: functionName,
      });
      const result = await handler(args);
      emitTelemetry("tool_completed", {
        traceId: this.traceId,
        tool: functionName,
        status: result.status || "unknown",
        durationMs: Date.now() - startedAt,
      });
      results.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });

      if (functionName === "liveAgentHandoff") {
        handoff = result;
      }
    }

    return { results, handoff };
  }

  async completion(text, interactionCount) {
    if (typeof text !== "string" || !text.trim()) return;
    this.turnCount += 1;
    emitTelemetry("turn_started", {
      traceId: this.traceId,
      turn: this.turnCount,
    });
    this.updateUserContext("user", text.trim());

    try {
      const initial = await this.streamCompletion(
        this.userContext,
        interactionCount,
        { tools }
      );

      if (initial.toolCalls.length === 0) {
        this.updateUserContext("assistant", initial.content);
        this.emit("gptreply", "", true, interactionCount);
        emitTelemetry("turn_completed", {
          traceId: this.traceId,
          turn: this.turnCount,
          outcome: "answered",
        });
        return;
      }

      const assistantToolMessage = {
        role: "assistant",
        content: initial.content || null,
        tool_calls: initial.toolCalls,
      };
      const { results, handoff } = await this.executeToolCalls(initial.toolCalls);
      this.userContext.push(assistantToolMessage, ...results);

      const final = await this.streamCompletion(
        this.userContext,
        interactionCount
      );
      this.updateUserContext("assistant", final.content);
      this.emit("gptreply", "", true, interactionCount);
      emitTelemetry("turn_completed", {
        traceId: this.traceId,
        turn: this.turnCount,
        outcome: handoff ? "escalated" : "tool_resolved",
      });

      if (handoff) {
        const conversationSummary = await this.summarizeConversation();
        this.emit("endSession", {
          reasonCode: handoff.reason,
          conversationSummary,
        });
        emitTelemetry("session_escalated", {
          traceId: this.traceId,
          reason: handoff.reason,
        });
      }
    } catch (error) {
      console.error("OpenAI completion failed:", error.message);
      emitTelemetry("turn_failed", {
        traceId: this.traceId,
        turn: this.turnCount,
        errorType: error.name,
      });
      const fallback =
        "I'm sorry, I couldn't complete that request. Let me connect you with a support specialist.";
      this.updateUserContext("assistant", fallback);
      this.emit("gptreply", fallback, true, interactionCount);
    }
  }
}

module.exports = { GptService };
