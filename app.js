require("dotenv").config();

const nodeBuffer = require("buffer");
if (!nodeBuffer.SlowBuffer) {
  nodeBuffer.SlowBuffer = nodeBuffer.Buffer;
}

const express = require("express");
const expressWs = require("express-ws");
const twilio = require("twilio");

const customerProfiles = require("./data/personalization");
const welcomePrompt = require("./prompts/welcomePrompt");
const { EndSessionService } = require("./services/end-session-service");
const { GptService } = require("./services/gpt-service-streaming");
const { TextService } = require("./services/text-service");
const {
  emitDashboardEvent,
  subscribeTelemetry,
} = require("./services/telemetry");

const app = express();
expressWs(app);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

app.get("/events", (req, res) => {
  res.set({
    "Cache-Control": "no-cache",
    "Content-Type": "text/event-stream",
    Connection: "keep-alive",
  });
  res.flushHeaders();

  const unsubscribe = subscribeTelemetry((event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  });
  req.on("close", unsubscribe);
});

function getServerHostname() {
  if (!process.env.SERVER) {
    throw new Error("SERVER is required");
  }
  return process.env.SERVER.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

app.post("/incoming", (req, res) => {
  try {
    const server = getServerHostname();
    const ttsProvider =
      process.env.CONVERSATION_RELAY_TTS_PROVIDER || "ElevenLabs";
    const voice =
      process.env.CONVERSATION_RELAY_VOICE || "UgBBYS2sOqTuMpoF3BR0";
    const transcriptionProvider =
      process.env.CONVERSATION_RELAY_TRANSCRIPTION_PROVIDER || "deepgram";
    const speechModel =
      process.env.CONVERSATION_RELAY_SPEECH_MODEL || "flux";
    const twiml = `<Response>
      <Connect action="https://${server}/agentHandOff">
        <ConversationRelay url="wss://${server}/sockets" ttsProvider="${ttsProvider}" voice="${voice}" interruptible="true" transcriptionProvider="${transcriptionProvider}" speechModel="${speechModel}" />
      </Connect>
    </Response>`;

    res.type("text/xml").send(twiml);
  } catch (error) {
    console.error("Failed to create ConversationRelay session:", error.message);
    res.status(500).send("Unable to start the support session.");
  }
});

app.post("/dialOut", async (req, res) => {
  const { to } = req.body;
  if (!to || !process.env.FROM_NUMBER) {
    return res.status(400).json({
      success: false,
      error: "A destination number and FROM_NUMBER are required.",
    });
  }

  try {
    const server = getServerHostname();
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
    const call = await client.calls.create({
      to,
      from: process.env.FROM_NUMBER,
      url: `https://${server}/incoming`,
    });

    res.json({ success: true, sid: call.sid });
  } catch (error) {
    console.error("Failed to place outbound call:", error.message);
    res.status(500).json({ success: false, error: "Unable to place call." });
  }
});

app.post("/agentHandOff", (req, res) => {
  const voiceResponse = new twilio.twiml.VoiceResponse();
  const { HandoffData: handoffData } = req.body;

  if (!handoffData) {
    voiceResponse.hangup();
  } else if (process.env.TWILIO_WORKFLOW_SID) {
    voiceResponse
      .enqueue({ workflowSid: process.env.TWILIO_WORKFLOW_SID })
      .task(handoffData);
  } else {
    console.error("TWILIO_WORKFLOW_SID is required for human handoff");
    voiceResponse.say("I'm sorry, a support specialist is unavailable right now.");
    voiceResponse.hangup();
  }

  res.type("text/xml").send(voiceResponse.toString());
});

app.ws("/sockets", (ws) => {
  const gptService = new GptService();
  const textService = new TextService(ws);
  const endSessionService = new EndSessionService(ws);
  let interactionCount = 0;
  let awaitingResponse = false;
  let assistantTranscript = "";

  ws.on("error", (error) => console.error("ConversationRelay error:", error));

  ws.on("message", async (data) => {
    try {
      const message = JSON.parse(data);

      if (message.type === "setup") {
        const profile = customerProfiles[message.from];
        if (profile) {
          gptService.setUserProfile(profile);
        }

        const greeting = profile
          ? `Hi ${profile.profile.firstName}, you've reached Bookly support. I'm Mark. How can I help today?`
          : welcomePrompt;
        gptService.updateUserContext("assistant", greeting);
        textService.sendText(greeting, true);
        emitDashboardEvent("transcript", {
          speaker: "assistant",
          text: greeting,
        });
        interactionCount += 1;
        return;
      }

      const isSpokenInput =
        message.type === "prompt" ||
        (message.type === "interrupt" && message.voicePrompt);
      if (!isSpokenInput || awaitingResponse) {
        return;
      }

      const userInput = message.voicePrompt?.trim();
      if (!userInput) {
        return;
      }

      awaitingResponse = true;
      emitDashboardEvent("transcript", {
        speaker: "caller",
        text: userInput,
      });
      await gptService.completion(userInput, interactionCount);
      interactionCount += 1;
    } catch (error) {
      awaitingResponse = false;
      console.error("Failed to process ConversationRelay message:", error.message);
      textService.sendText(
        "I'm sorry, I had trouble with that. Could you try again?",
        true
      );
    }
  });

  gptService.on("gptreply", (reply, final) => {
    textService.sendText(reply, final);
    assistantTranscript += reply;
    if (final) {
      if (assistantTranscript.trim()) {
        emitDashboardEvent("transcript", {
          speaker: "assistant",
          text: assistantTranscript.trim(),
        });
      }
      assistantTranscript = "";
      awaitingResponse = false;
    }
  });

  gptService.on("endSession", (handoffData) => {
    endSessionService.endSession(handoffData);
  });
});

const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => console.log(`Bookly support listening on port ${port}`));
}

module.exports = app;
