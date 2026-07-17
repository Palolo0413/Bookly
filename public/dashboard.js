const transcript = document.querySelector("#transcript");
const activity = document.querySelector("#activity");
const connectionDot = document.querySelector("#connection-dot");
const connectionLabel = document.querySelector("#connection-label");
const verification = document.querySelector("#verification");
const confirmation = document.querySelector("#confirmation");
const resolution = document.querySelector("#resolution");
const turnCount = document.querySelector("#turn-count");
const slidesTab = document.querySelector("#slides-tab");
const consoleTab = document.querySelector("#console-tab");
const slidesView = document.querySelector("#slides-view");
const consoleView = document.querySelector("#console-view");

let turns = 0;
let transcriptStarted = false;
let activityStarted = false;

function selectView(view) {
  const showSlides = view === "slides";
  slidesView.classList.toggle("hidden", !showSlides);
  consoleView.classList.toggle("hidden", showSlides);
  slidesTab.classList.toggle("active", showSlides);
  consoleTab.classList.toggle("active", !showSlides);
  slidesTab.setAttribute("aria-selected", String(showSlides));
  consoleTab.setAttribute("aria-selected", String(!showSlides));
}

slidesTab.addEventListener("click", () => selectView("slides"));
consoleTab.addEventListener("click", () => selectView("console"));

function addTranscript(event) {
  if (!transcriptStarted) {
    transcript.replaceChildren();
    transcriptStarted = true;
  }
  const item = document.createElement("article");
  item.className = `utterance ${event.speaker}`;
  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = event.speaker === "caller" ? "Caller" : "Mark";
  const text = document.createElement("p");
  text.textContent = event.text;
  item.append(speaker, text);
  transcript.append(item);
  transcript.scrollTop = transcript.scrollHeight;
}

function addActivity(event) {
  if (!activityStarted) {
    activity.replaceChildren();
    activityStarted = true;
  }
  const item = document.createElement("article");
  item.className = "activity-item";
  const row = document.createElement("div");
  row.className = "activity-row";
  const name = document.createElement("span");
  name.textContent = event.tool || "OpenAI";
  const value = document.createElement("span");
  value.textContent = event.durationMs == null ? "Running" : `${event.durationMs} ms`;
  row.append(name, value);
  const meta = document.createElement("p");
  meta.className = "activity-meta";
  meta.textContent = event.status || `${event.toolCallCount || 0} tool calls selected`;
  item.append(row, meta);
  activity.prepend(item);
}

function updateToolState(event) {
  if (event.tool === "lookupOrder" || event.tool === "checkReturnEligibility") {
    verification.textContent =
      event.status === "success" ? "Verified" : "Verification failed";
  }
  if (event.tool === "prepareReturn") {
    confirmation.textContent =
      event.status === "confirmation_required" ? "Awaiting caller" : "Not prepared";
  }
  if (event.tool === "createReturn") {
    confirmation.textContent =
      event.status === "success" ? "Confirmed" : "Confirmation blocked";
  }
}

const source = new EventSource("/events");
source.onopen = () => {
  connectionDot.classList.add("connected");
  connectionLabel.textContent = "Live";
};
source.onerror = () => {
  connectionDot.classList.remove("connected");
  connectionLabel.textContent = "Reconnecting";
};
source.onmessage = ({ data }) => {
  const event = JSON.parse(data);
  if (event.event === "transcript") addTranscript(event);
  if (event.event === "turn_started") {
    turns += 1;
    turnCount.textContent = `${turns} ${turns === 1 ? "turn" : "turns"}`;
    resolution.textContent = "In progress";
  }
  if (event.event === "llm_completed" || event.event === "tool_completed") {
    addActivity(event);
  }
  if (event.event === "tool_completed") updateToolState(event);
  if (event.event === "turn_completed") {
    resolution.textContent =
      event.outcome === "escalated"
        ? "Escalated"
        : event.outcome === "tool_resolved"
          ? "Resolved with tool"
          : "Answered";
  }
  if (event.event === "session_escalated") resolution.textContent = "Escalated";
};
