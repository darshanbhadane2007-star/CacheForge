/*
 * app.js — CacheForge Frontend Logic
 * =====================================
 * Plain JavaScript (no frameworks). Talks to the C++ backend via fetch().
 * All DOM updates go through render() which re-draws the cache state
 * returned by each API call.
 */

const API = "http://localhost:8080/api";
const POLL_INTERVAL_MS = 4000;  // health-check polling interval

// ── DOM references ─────────────────────────────────────────────────────────
const statSize      = document.getElementById("stat-size");
const statCap       = document.getElementById("stat-cap");
const statPill      = document.getElementById("stat-pill");
const serverBadge   = document.getElementById("server-badge");
const offlineBanner = document.getElementById("offline-banner");
const activityLog   = document.getElementById("activity-log");
const cacheTableBody= document.getElementById("cache-tbody");
const tableEmpty    = document.getElementById("table-empty");
const getResult     = document.getElementById("get-result");
const lruSequence   = document.getElementById("lru-sequence");
const evictNext     = document.getElementById("evict-next");
const evictKey      = document.getElementById("evict-key");
const cacheEmptyMsg = document.getElementById("cache-empty-msg");
const dustbin       = document.getElementById("dustbin");

// ── State ──────────────────────────────────────────────────────────────────
let currentEntries  = [];   // current cache state (MRU→LRU)
let serverOnline    = false;

// ── Logging ────────────────────────────────────────────────────────────────
function log(message, type = "info") {
    // type: "info" | "success" | "warn" | "error"
    const li = document.createElement("li");
    li.className = `log-${type}`;
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    li.innerHTML = `<span class="log-time">${time}</span>${message}`;
    activityLog.prepend(li);

    // Keep log to 20 entries
    while (activityLog.children.length > 20) {
        activityLog.removeChild(activityLog.lastChild);
    }
}

// ── Server health ──────────────────────────────────────────────────────────
async function checkHealth() {
    try {
        const res = await fetch(`${API}/health`, { signal: AbortSignal.timeout(2000) });
        if (res.ok) {
            if (!serverOnline) {
                serverOnline = true;
                serverBadge.textContent = "● Server online";
                serverBadge.className   = "badge badge-online";
                offlineBanner.classList.add("hidden");
                log("Connected to CacheForge server", "success");
                fetchCache();   // load initial state
            }
        } else {
            setOffline();
        }
    } catch {
        setOffline();
    }
}

function setOffline() {
    if (serverOnline) {
        serverOnline = false;
        log("Lost connection to server", "error");
    }
    serverBadge.textContent = "● Server offline";
    serverBadge.className   = "badge badge-offline";
    offlineBanner.classList.remove("hidden");
}

// ── Fetch full cache state ─────────────────────────────────────────────────
async function fetchCache() {
    try {
        const res  = await fetch(`${API}/cache`);
        const data = await res.json();
        render(data);
    } catch {
        setOffline();
    }
}

// ── Render cache state ─────────────────────────────────────────────────────
// Called after every API response. `data` must have:
//   { capacity, size, entries: [{key,value},...], evicted }
function render(data, options = {}) {
    const { highlightKey, animateNewKey, animateDeleteKey } = options;

    // Update stats
    statSize.textContent = data.size;
    statCap.textContent  = data.capacity;

    // Bump animation on size change
    if (data.size !== currentEntries.length) {
        statPill.classList.remove("bump");
        void statPill.offsetWidth;   // force reflow to restart animation
        statPill.classList.add("bump");
    }

    // Track old keys for detecting enter/exit
    const oldKeys = new Set(currentEntries.map(e => e.key));
    const newKeys = new Set((data.entries || []).map(e => e.key));
    currentEntries = data.entries || [];

    // ── LRU sequence visual ──────────────────────────────────────────────
    renderLRUSequence(currentEntries, data.capacity);

    // ── Cache table ──────────────────────────────────────────────────────
    if (currentEntries.length === 0) {
        cacheTableBody.innerHTML = "";
        tableEmpty.classList.remove("hidden");
        cacheEmptyMsg.classList.remove("hidden");
        return;
    }

    tableEmpty.classList.add("hidden");
    cacheEmptyMsg.classList.add("hidden");

    // Build new rows
    const newRows = new Map();   // key → <tr>
    currentEntries.forEach((entry, i) => {
        const tr = document.createElement("tr");
        tr.dataset.key = entry.key;

        const position = i === 0 ? "MRU" : i === currentEntries.length - 1 ? "LRU (evicted next)" : `#${i + 1}`;
        tr.innerHTML = `
            <td>${i + 1}</td>
            <td><strong>${esc(entry.key)}</strong></td>
            <td>${esc(entry.value)}</td>
            <td class="td-pos">${position}</td>
            <td><button class="btn-row-del" data-key="${esc(entry.key)}">Delete</button></td>
        `;

        // Animate: new entry arrival
        if (!oldKeys.has(entry.key) || entry.key === animateNewKey) {
            tr.classList.add("row-enter");
            tr.addEventListener("animationend", () => tr.classList.remove("row-enter"), { once: true });
        }
        // Animate: updated/accessed row highlight
        if (entry.key === highlightKey) {
            tr.classList.add("row-update");
            tr.addEventListener("animationend", () => tr.classList.remove("row-update"), { once: true });
        }

        newRows.set(entry.key, tr);
    });

    // Handle deleted rows with exit animation before removing
    const existingRows = [...cacheTableBody.querySelectorAll("tr")];
    const toRemove = existingRows.filter(tr => !newKeys.has(tr.dataset.key));

    // Show dustbin when something is deleted/evicted
    if (toRemove.length > 0 || animateDeleteKey) {
        showDustbin();
    }

    toRemove.forEach(tr => {
        tr.classList.add("row-exit");
        tr.addEventListener("animationend", () => tr.remove(), { once: true });
    });

    // Replace tbody with new rows (preserve order)
    // Remove rows not in exit animation
    existingRows.filter(tr => newKeys.has(tr.dataset.key)).forEach(tr => tr.remove());
    newRows.forEach(tr => cacheTableBody.appendChild(tr));

    // Attach delete buttons
    cacheTableBody.querySelectorAll(".btn-row-del").forEach(btn => {
        btn.addEventListener("click", () => deleteEntry(btn.dataset.key));
    });
}

// ── LRU sequence visual ────────────────────────────────────────────────────
function renderLRUSequence(entries, capacity) {
    lruSequence.innerHTML = "";

    if (entries.length === 0) {
        cacheEmptyMsg.classList.remove("hidden");
        evictNext.classList.add("hidden");
        return;
    }
    cacheEmptyMsg.classList.add("hidden");

    entries.forEach((entry, i) => {
        // Arrow between nodes (not before first)
        if (i > 0) {
            const arrow = document.createElement("span");
            arrow.className = "lru-arrow";
            arrow.textContent = "→";
            lruSequence.appendChild(arrow);
        }

        const nodeClass = i === 0 ? "mru-node" : i === entries.length - 1 ? "lru-node" : "mid-node";
        const labelText = i === 0 ? "MRU" : i === entries.length - 1 ? "LRU" : "";

        const wrap = document.createElement("div");
        wrap.className = "lru-node";
        wrap.innerHTML = `
            <div class="lru-node-box ${nodeClass}">${esc(entry.key)}</div>
            ${labelText ? `<span class="lru-node-label">${labelText}</span>` : ""}
        `;
        lruSequence.appendChild(wrap);
    });

    // Show eviction warning only when cache is full
    if (entries.length >= capacity) {
        evictKey.textContent = entries[entries.length - 1].key;
        evictNext.classList.remove("hidden");
    } else {
        evictNext.classList.add("hidden");
    }
}

// ── Dustbin animation ──────────────────────────────────────────────────────
function showDustbin() {
    dustbin.classList.add("show");
    setTimeout(() => dustbin.classList.remove("show"), 1200);
}

// ── API calls ──────────────────────────────────────────────────────────────

// PUT: add or update
document.getElementById("form-put").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key   = document.getElementById("put-key").value.trim();
    const value = document.getElementById("put-val").value;

    if (!key) { log("Key cannot be empty", "error"); return; }

    try {
        const res  = await fetch(`${API}/cache`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key, value }),
        });
        const data = await res.json();

        if (!res.ok) {
            log(`Error: ${data.error}`, "error");
            return;
        }

        const action = data.action === "updated" ? "Updated" : "Added";
        log(`${action} → <strong>${esc(key)}</strong> = "${esc(value)}"`, "success");

        if (data.evicted) {
            log(`♻️ Evicted LRU entry: <strong>${esc(data.evicted)}</strong>`, "warn");
        }

        render(data, { animateNewKey: key, highlightKey: data.action === "updated" ? key : null });
        e.target.reset();

    } catch {
        setOffline();
    }
});

// GET: retrieve
document.getElementById("form-get").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = document.getElementById("get-key").value.trim();
    if (!key) return;

    try {
        const res  = await fetch(`${API}/cache/${encodeURIComponent(key)}`);
        const data = await res.json();

        getResult.classList.remove("hidden", "hit", "miss");

        if (data.hit) {
            getResult.className = "get-result hit";
            getResult.innerHTML = `✅ <strong>Cache HIT</strong> — <code>${esc(key)}</code> = "${esc(data.value)}"`;
            log(`Cache HIT → <strong>${esc(key)}</strong> = "${esc(data.value)}"`, "success");
            render(data, { highlightKey: key });
        } else {
            getResult.className = "get-result miss";
            getResult.innerHTML = `❌ <strong>Cache MISS</strong> — key "<code>${esc(key)}</code>" not found`;
            log(`Cache MISS → "${esc(key)}" not in cache`, "warn");
            // No render update needed — state unchanged
        }

    } catch {
        setOffline();
    }
});

// DELETE one entry
async function deleteEntry(key) {
    try {
        const res  = await fetch(`${API}/cache/${encodeURIComponent(key)}`, { method: "DELETE" });
        const data = await res.json();

        if (!res.ok) {
            log(`Delete failed: ${data.error}`, "error");
            return;
        }

        log(`Deleted entry: <strong>${esc(key)}</strong>`, "info");
        render(data, { animateDeleteKey: key });

    } catch {
        setOffline();
    }
}

// DELETE one entry via form
document.getElementById("form-delete").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = document.getElementById("del-key").value.trim();
    if (!key) return;
    await deleteEntry(key);
    e.target.reset();
});

// CLEAR all
document.getElementById("btn-clear").addEventListener("click", async () => {
    if (!confirm("Clear all cache entries?")) return;
    try {
        const res  = await fetch(`${API}/cache`, { method: "DELETE" });
        const data = await res.json();
        log("Cache cleared", "warn");
        showDustbin();
        render(data);
    } catch {
        setOffline();
    }
});

// ── HTML escaping ──────────────────────────────────────────────────────────
// Prevent XSS when inserting user-supplied strings into innerHTML
function esc(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// ── Startup ────────────────────────────────────────────────────────────────
checkHealth();
setInterval(checkHealth, POLL_INTERVAL_MS);