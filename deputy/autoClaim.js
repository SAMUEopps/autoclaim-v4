// deputy/autoClaim.js
/* deputy/autoClaim.js
   - Observes the page for any DOM changes that may inject Claim/Decline buttons.
   - Works with Vue-comment placeholders (<!---->) by watching parent container(s).
   - Avoids double-clicking by marking handled elements with a data attribute.
   - Simulates realistic user click sequence.
   - NOW: Only active between 12:00 AM and 7:00 AM local time.
*/

console.log("🤖 Deputy AutoClaim Script Loaded (MutationObserver approach)");

(async function autoClaim() {

  // --- Time-based activation check ----------------------------------------
  function isWithinClaimingHours() {
    const now = new Date();
    const currentHour = now.getHours();
    // Only active between 12:00 AM (0) and 7:00 AM (7)
    return currentHour >= 0 && currentHour < 7;
  }

  function logClaimingStatus() {
    if (isWithinClaimingHours()) {
      console.log("✅ AutoClaim ACTIVE (12 AM - 7 AM window)");
    } else {
      console.log("⏸ AutoClaim PAUSED (Outside 12 AM - 7 AM window)");
    }
  }

  // Log initial status
  logClaimingStatus();

  // --- Helpers ------------------------------------------------------------

  function delay(ms = 300) {
    return new Promise(res => setTimeout(res, ms));
  }

  function randomDelay(min = 200, max = 600) {
    const ms = Math.floor(Math.random() * (max - min + 1)) + min;
    return delay(ms);
  }

  function isVisible(el) {
    if (!el) return false;
    if (!(el instanceof Element)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function simulateClick(el) {
    if (!el) return;
    try {
      el.focus?.();
      ["mousedown", "mouseup", "click"].forEach(type => {
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      });
    } catch (e) {
      console.warn("simulateClick error:", e);
    }
  }

  function markHandled(el) {
    try {
      el.setAttribute("data-autoclaim-handled", Date.now().toString());
    } catch (e) { /* ignore */ }
  }

  function wasHandled(el) {
    return el && el.getAttribute && el.getAttribute("data-autoclaim-handled");
  }

  // Checks nodes (and their descendants) for actionable "claim" or "decline" elements.
  function findActionButtonsWithin(node) {
    if (!node) return [];

    // If outside claiming hours, return empty array immediately
    if (!isWithinClaimingHours()) {
      return [];
    }

    // candidate selectors for clickable elements that might contain text
    const candidates = node.querySelectorAll
      ? node.querySelectorAll("button, a, [role='button'], input[type='button'], input[type='submit']")
      : [];

    const found = [];
    for (const el of candidates) {
      if (wasHandled(el)) continue; // skip already handled elements

      const text = (el.innerText || el.textContent || el.value || "").trim().toLowerCase();
      // exact match OR contains 'claim' OR 'decline' — tweak as needed
      if (text === "claim" || text.includes(" claim") || text.startsWith("claim") || text === "decline" || text.includes("decline")) {
        found.push(el);
      } else {
        // sometimes text sits inside child nodes, check direct child text
        const childText = [...el.children].map(c => (c.innerText || c.textContent || "").trim().toLowerCase()).join(" ").trim();
        if (childText === "claim" || childText.includes("claim") || childText.includes("decline")) {
          found.push(el);
        }
      }
    }

    return found;
  }

  // A safe click action which verifies visibility and marks the element
  async function safelyClick(el) {
    // Double-check time condition before clicking
    if (!isWithinClaimingHours()) {
      console.log("⏸ Outside claiming hours, skipping click");
      return false;
    }

    if (!el || wasHandled(el)) return false;

    // verify visible at time of click
    if (!isVisible(el)) {
      // try to scroll the nearest visible ancestor into view
      try {
        el.scrollIntoView({ behavior: "auto", block: "center" });
        await delay(120);
      } catch (e) {}
      if (!isVisible(el)) {
        console.log("⚠ Element not visible, skipping:", el);
        return false;
      }
    }

    console.log("🖱 AutoClaim clicking:", (el.innerText || el.textContent || el.value || el.href || el).toString().slice(0, 60));
    // small random wait to mimic human action
    await randomDelay(200, 700);
    simulateClick(el);
    markHandled(el);
    return true;
  }

  // --- Login fallback (improved) -----------------------------------------
  async function clickLogin() {
    // Skip login attempts outside claiming hours
    if (!isWithinClaimingHours()) {
      console.log("⏸ Outside claiming hours, skipping login attempt");
      return false;
    }

    let loginLink = null;
    for (let i = 0; i < 10; i++) { // up to ~5s wait
      loginLink = [...document.querySelectorAll("a")]
        .find(a => (a.innerText || a.textContent || "").toLowerCase().includes("login to deputy"));
      if (loginLink) break;
      await delay(500);
    }

    if (!loginLink) {
      console.log("⚠ Login link not found after waiting.");
      return false;
    }

    console.log("🖱 Clicking Login to Deputy <a> link directly...");
    try {
      loginLink.scrollIntoView({ behavior: "smooth", block: "center" });

      // If the <a> is inside a button, click the button for better effect
      const possibleButton = loginLink.closest("button, [role='button']");
      const target = possibleButton || loginLink;

      // dispatch real-like events
      ["mousedown", "mouseup", "click"].forEach(evtType => {
        target.dispatchEvent(new MouseEvent(evtType, {
          bubbles: true,
          cancelable: true,
          view: window
        }));
      });

      // fallback: follow href after a short delay if click didn't navigate
      setTimeout(() => {
        if (loginLink.href && location.href !== loginLink.href) {
          window.location.href = loginLink.href;
        }
      }, 600);

      return true;
    } catch (e) {
      console.warn("Login click failed:", e);
      return false;
    }
  }

  // --- MutationObserver logic -------------------------------------------

  // Throttle repeated processing: if we handled recently, skip
  let lastProcess = 0;
  const PROCESS_THROTTLE_MS = 600; // short throttle to avoid thrashing

  async function processNodeForActions(node) {
    // Check time condition first - exit early if outside hours
    if (!isWithinClaimingHours()) {
      // Only log status occasionally to avoid console spam
      const now = Date.now();
      if (!window.__lastStatusLog || now - window.__lastStatusLog > 60000) {
        window.__lastStatusLog = now;
        console.log("⏸ AutoClaim inactive (12 AM - 7 AM only)");
      }
      return;
    }

    const now = Date.now();
    if (now - lastProcess < PROCESS_THROTTLE_MS) return;
    lastProcess = now;

    // search within node for claim/decline buttons
    const found = findActionButtonsWithin(node);

    if (found.length) {
      for (const el of found) {
        await safelyClick(el);
      }
      return;
    }

    // nothing found: as fallback attempt to run a page-wide scan once every few seconds
    // (this is a low-cost scan)
    if (now - window.__autoClaimLastFullScanTime > 3000) {
      window.__autoClaimLastFullScanTime = now;
      const pageWide = findActionButtonsWithin(document);
      if (pageWide.length) {
        for (const el of pageWide) {
          await safelyClick(el);
        }
        return;
      }
    }
  }

  // Observe the document body for all changes (this will catch Vue replacing comments with nodes)
  const observer = new MutationObserver((mutations) => {
    // Check time condition early to avoid unnecessary processing
    if (!isWithinClaimingHours()) {
      return;
    }

    // For each mutation, check added nodes or subtree changes
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length) {
        for (const n of m.addedNodes) {
          // If an element node is added, process it
          if (n.nodeType === Node.ELEMENT_NODE) {
            processNodeForActions(n).catch(err => console.error("processNodeForActions error:", err));
          } else if (n.nodeType === Node.COMMENT_NODE) {
            // comment nodes are expected; skip
          } else {
            // try full document fallback occasionally
            processNodeForActions(document).catch(err => console.error(err));
          }
        }
      } else if (m.type === 'attributes' && m.target) {
        processNodeForActions(m.target).catch(err => console.error(err));
      }
    }
  });

  // Start observing
  try {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "aria-hidden"]
    });
    console.log("🔎 MutationObserver started on document.body");
  } catch (e) {
    console.error("Could not start observer:", e);
  }

  // --- Initial immediate scan (in case elements already rendered later than run_at) ---
  // Only run initial scans during claiming hours
  if (isWithinClaimingHours()) {
    await delay(300);
    await processNodeForActions(document);
    await delay(700);
    await processNodeForActions(document);
  } else {
    console.log("⏸ Initial scans skipped (outside 12 AM - 7 AM)");
  }

  // --- Periodic safety fallback scan (very low frequency) ----------------
  // This is a safety net if MutationObserver misses something (rare).
  // Check time condition inside interval
  setInterval(() => {
    if (isWithinClaimingHours()) {
      processNodeForActions(document).catch(err => console.error(err));
    }
  }, 5000);

  // --- Optional: Add a periodic time check to log status changes ---
  // This helps debug when the script becomes active/inactive
  setInterval(() => {
    logClaimingStatus();
  }, 300000); // Log every 5 minutes

})();