class TextService {
  constructor(websocket) {
    this.ws = websocket;
  }

  sendText(text, last) {
    this.ws.send(
      JSON.stringify({
        type: "text",
        token: text,
        last,
      })
    );
  }
}

module.exports = { TextService };
