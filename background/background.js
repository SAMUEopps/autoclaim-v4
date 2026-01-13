//backroung.js
console.log("🔄 Background Auto-Refresh Running");

const REFRESH_INTERVAL_MIN = 4 * 60 * 1000; // 4 minutes
const REFRESH_INTERVAL_MAX = 7 * 60 * 1000; // 7 minutes

function randomInterval() {
  return Math.floor(Math.random() * (REFRESH_INTERVAL_MAX - REFRESH_INTERVAL_MIN)) + REFRESH_INTERVAL_MIN;
}

async function refreshDeputyTabs() {
  chrome.tabs.query({ url: "*://*.deputy.com/*" }, (tabs) => {
    tabs.forEach((tab) => {
      console.log("♻ Refreshing Deputy tab:", tab.id);
      try {
        chrome.tabs.reload(tab.id);
      } catch (e) {
        console.warn("♻ Refresh error for tab", tab.id, e);
      }
    });
  });
}

function scheduleRefresh() {
  const delay = randomInterval();
  console.log(`⏰ Next refresh in ${(delay / 1000).toFixed(0)} seconds`);

  setTimeout(async () => {
    await refreshDeputyTabs();
    scheduleRefresh();
  }, delay);
}

scheduleRefresh();
