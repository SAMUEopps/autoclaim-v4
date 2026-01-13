//keepAlive.js
console.log("💓 Deputy KeepAlive Loaded");

function sendHeartbeat() {
  // lightweight user-like events
  window.dispatchEvent(new Event("mousemove"));
  window.dispatchEvent(new Event("scroll"));
  // Also try document visibility toggle is not dispatched here (too invasive)
  console.log("💓 Heartbeat sent");
}

// human-like interval (random inside a range)
setInterval(() => {
  sendHeartbeat();
}, 25000 + Math.floor(Math.random() * 5000)); // ~25-30s
