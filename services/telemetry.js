const EventEmitter = require("events");

const telemetryBus = new EventEmitter();
const recentEvents = [];

function publish(record) {
  recentEvents.push(record);
  if (recentEvents.length > 100) recentEvents.shift();
  telemetryBus.emit("event", record);
}

function emitTelemetry(event, fields = {}) {
  const record = {
    timestamp: new Date().toISOString(),
    service: "bookly-support",
    event,
    ...fields,
  };
  console.log(JSON.stringify(record));
  publish(record);
}

function emitDashboardEvent(event, fields = {}) {
  publish({ timestamp: new Date().toISOString(), event, ...fields });
}

function subscribeTelemetry(listener) {
  for (const event of recentEvents) listener(event);
  telemetryBus.on("event", listener);
  return () => telemetryBus.off("event", listener);
}

module.exports = { emitDashboardEvent, emitTelemetry, subscribeTelemetry };
