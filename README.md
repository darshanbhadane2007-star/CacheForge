# ⚡ CacheForge

> **A beginner-friendly, in-memory LRU cache built for a college Data Structures course.**
> Frontend: HTML + CSS + JavaScript · Backend: C++ with cpp-httplib

---

## What CacheForge Does

CacheForge lets you interact with a **Least Recently Used (LRU) cache** through a web browser.
You can add, retrieve, update, and delete string key-value pairs. When the cache is full and you add a new entry, the entry that was used *least recently* is automatically removed to make room.

All data lives **in memory only** — it disappears when you stop the server. This is intentional; for a learning project there is no database, login system, or cloud service.

---

## How the LRU Algorithm Works

### A tiny example (capacity = 3)

```
Step 1: Add A        → [A]
Step 2: Add B        → [B, A]          (B is newest → front)
Step 3: Add C        → [C, B, A]       (full)
Step 4: Get A        → [A, C, B]       (A moved to front — recently used!)
Step 5: Add D        → [D, A, C]  ← B was evicted (it was at the back = LRU)
```

The key insight: **getting or updating an entry "refreshes" it**, so it won't be the next one evicted.

### Why use two data structures?

| Structure | Role | Why |
|---|---|---|
| `std::list<Entry>` (doubly linked list) | Keeps entries in MRU → LRU order | Moving a node to front is O(1) with an iterator |
| `std::unordered_map<key, iterator>` (hash table) | Maps each key to its list node | Finding the node by key is O(1) instead of O(n) |

Together: every operation (get, put, delete) runs in **O(1) average time**.

---

## Project File Map

```
CacheForge/
├── frontend/
│   ├── index.html   ← The single-page dashboard (open this in your browser)
│   ├── style.css    ← Glassmorphism dark theme, animations
│   └── app.js       ← All browser logic; talks to the C++ server via fetch()
│
├── backend/
│   ├── include/
│   │   └── httplib.h        ← cpp-httplib single-header HTTP library
│   ├── src/
│   │   ├── lru_cache.h      ← Core LRU cache class (data structures live here)
│   │   └── server.cpp       ← HTTP server; connects the cache to the frontend
│   └── tests/
│       └── test_cache.cpp   ← 32 unit tests for the cache logic
│
├── build_and_run.sh  ← One command: build + start server (Linux/macOS)
├── run_tests.sh      ← One command: build + run tests
└── README.md         ← This file
```

---

## How the Frontend Talks to the C++ Backend

```
Browser (index.html + app.js)
        |
        |  HTTP requests (fetch API)
        |  e.g. POST /api/cache  {"key":"name","value":"Alice"}
        v
C++ server (httplib.h on port 8080)
        |
        |  calls LRUCache methods
        v
LRUCache (lru_cache.h — list + unordered_map)
        |
        |  returns JSON response
        v
Browser updates the UI
```

The frontend polls `/api/health` every 4 seconds and shows an "offline" banner if the server is unreachable.

---

## API Routes

| Method | URL | What it does |
|---|---|---|
| `GET` | `/api/health` | Returns `{"status":"ok"}` — used to check if server is up |
| `GET` | `/api/cache` | Returns all entries (MRU→LRU), size, capacity |
| `POST` | `/api/cache` | Add or update an entry. Body: `{"key":"…","value":"…"}` |
| `GET` | `/api/cache/<key>` | Get one entry; marks it most recently used. Returns `hit:true/false` |
| `DELETE` | `/api/cache/<key>` | Remove one entry |
| `DELETE` | `/api/cache` | Clear all entries |

All responses are JSON. Errors include an `"error"` field and a matching HTTP status code (400, 404, etc.).

---

## Getting `httplib.h`

`httplib.h` is a **single header file** from [cpp-httplib](https://github.com/yhirose/cpp-httplib).
It is already included in `backend/include/httplib.h` after setup.

If you ever need to re-download it (e.g., for a fresh clone):
```bash
curl -fsSL https://raw.githubusercontent.com/yhirose/cpp-httplib/master/httplib.h \
     -o backend/include/httplib.h
```

You do **not** need CMake. A single `g++` command is enough.

---

## Build & Run (Linux)

### Requirements
- `g++` with C++17 support: `g++ --version` → should show GCC 7+ or Clang 7+
- If not installed: `sudo apt install g++` (Ubuntu/Debian) or `sudo dnf install gcc-c++` (Fedora/RHEL)

### Option A — One script (recommended)

```bash
# From the CacheForge/ folder:
chmod +x build_and_run.sh    # only needed once
./build_and_run.sh           # capacity=5 (default), port=8080
./build_and_run.sh 10        # capacity=10, port=8080
./build_and_run.sh 10 9090   # capacity=10, port=9090
```

### Option B — Manual commands

```bash
# 1. Compile
cd backend/src
g++ -std=c++17 -O2 -I../include server.cpp -o server

# 2. Run (from backend/src/)
./server           # capacity=5, port=8080
./server 10        # capacity=10
./server 10 9090   # capacity=10, port=9090
```

### Open the frontend

After the server starts, **open `frontend/index.html` directly in your browser**:
- Double-click `index.html` in your file manager, **or**
- In a terminal: `xdg-open frontend/index.html`

> **Why no web server for the frontend?** The frontend is plain HTML/CSS/JS with no build step. It talks to the C++ backend directly via `fetch()`. The C++ server already handles CORS so this works fine.

---

## How to Test Each Operation

After opening `frontend/index.html`:

| Operation | How |
|---|---|
| **Add** | Fill in Key + Value → click "Save to Cache" |
| **Retrieve (hit/miss)** | Fill Key in Retrieve form → "Lookup" |
| **Update** | Add with the same key → value is overwritten, entry moves to MRU |
| **Delete one** | Click "Delete" in the table row, or use the Delete form |
| **Clear all** | Click "Clear All" |
| **LRU eviction** | Fill cache to capacity, then add a new key — watch the LRU entry disappear |

### Manual API test with curl

```bash
# Health
curl http://localhost:8080/api/health

# Add
curl -X POST http://localhost:8080/api/cache \
     -H "Content-Type: application/json" \
     -d '{"key":"name","value":"Alice"}'

# Get (marks as recently used)
curl http://localhost:8080/api/cache/name

# Delete
curl -X DELETE http://localhost:8080/api/cache/name

# Clear all
curl -X DELETE http://localhost:8080/api/cache
```

---

## Running the Tests

```bash
chmod +x run_tests.sh   # only needed once
./run_tests.sh
```

Or manually:
```bash
cd backend/tests
g++ -std=c++17 -O2 -I../src test_cache.cpp -o test_cache
./test_cache
```

**Actual results (verified):** 32 tests run, **32 passed, 0 failed**.

Tests cover:
- Insert and retrieve
- Cache hit and miss
- Updating an existing key (no extra eviction)
- LRU order changes after `get`
- Correct eviction at capacity (LRU entry, not MRU)
- LRU reordering before eviction
- Delete (found and not-found)
- Clear
- Empty key → throws exception
- Empty value → allowed
- Capacity of 1 (edge case)
- Capacity ≤ 0 → throws exception

---

## Key Data-Structure Concepts & Time Complexity

| Operation | Time Complexity | Why |
|---|---|---|
| `get(key)` | O(1) avg | Hash map finds iterator; list splice is O(1) |
| `put(key, value)` | O(1) avg | Hash map lookup + list front insert + possible back evict |
| `erase(key)` | O(1) avg | Hash map erase + list erase via iterator |
| `clear()` | O(n) | Must clear every node |
| Space | O(capacity) | We store at most `capacity` entries |

**Why not use just a `std::map` (sorted)?** It gives O(log n) operations and doesn't track access order.

**Why not use just a `std::vector`?** Finding by key is O(n) scan; removing/reordering is O(n) shift.

**The combination** of `unordered_map` + `list` gives O(1) for all core cache operations — this is the classic LRU implementation taught in systems and algorithms courses.

---

## What Is and Is Not Implemented

###  Implemented
- LRU eviction (hash table + doubly linked list)
- Full CRUD API (add, get, update, delete, clear)
- MRU→LRU ordering display
- Eviction indicator ("next to be evicted")
- Hit/miss reporting
- Input validation (empty key, bad capacity, etc.)
- 32 unit tests
- Activity log
- CORS support (open as a file:// page)

###  Future Work (not implemented — clearly out of scope for this project)
- **TTL / expiry:** Entries could auto-expire after a timeout
- **Thread safety:** Multiple users simultaneously would require mutex locks
- **Persistence:** Saving cache to disk so it survives server restart
- **Byte-based capacity:** Limit by memory size, not entry count
- **Distributed caching:** Sharing cache across multiple servers
- **Benchmarks / performance tests:** Measuring throughput under load
- **Authentication:** No login system exists; anyone with the port can use the cache

---

*CacheForge — VIT SEM 3 Data Structures Course Project*
