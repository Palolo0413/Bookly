class EndSessionService {
  constructor(websocket) {
    this.ws = websocket;
  }

  endSession(handoffData) {
    this.ws.send(
      JSON.stringify({
        type: "end",
        handoffData: JSON.stringify(handoffData),
      })
    );
  }
}

module.exports = { EndSessionService };
