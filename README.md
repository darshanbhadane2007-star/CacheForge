# CacheForge

**An interactive LRU cache visualizer powered by a C++17 backend and a browser-based dashboard.**

[![C++17](https://img.shields.io/badge/C%2B%2B-17-00599C.svg?logo=c%2B%2B)](https://en.cppreference.com/w/cpp/17)
[![Frontend](https://img.shields.io/badge/Frontend-Vanilla%20JS-F7DF1E.svg?logo=javascript&logoColor=222)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

CacheForge demonstrates how a **Least Recently Used (LRU) cache** works by pairing a doubly linked list with a hash map. A C++ REST API exposes the cache operations, while a live dashboard makes cache order, hits, misses, and evictions easy to observe.

---

## Contents

- [Overview](#overview)
- [Features](#features)
- [How the LRU cache works](#how-the-lru-cache-works)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Running the unit tests](#running-the-unit-tests)
- [REST API reference](#rest-api-reference)
- [Complexity analysis](#complexity-analysis)
- [Design notes and limitations](#design-notes-and-limitations)
- [License](#license)

## Overview

An LRU cache has a fixed capacity. When it is full and a new key is inserted, the cache removes the entry that has not been accessed for the longest time.

CacheForge lets you work with that policy through a browser dashboard. You can insert or update key-value pairs, retrieve values, delete entries, clear the cache, and watch the most-recently-used (MRU) to least-recently-used (LRU) order change after each operation.

The cache is **in-memory only**. Its contents are cleared when the backend process stops.

## Features

- **Interactive LRU sequence** — view entries in MRU-to-LRU order.
- **Insert and update** — add a key or update an existing value.
- **Lookup with hit/miss feedback** — a successful lookup promotes the entry to MRU.
- **Automatic eviction** — inserting into a full cache removes the LRU entry.
- **Delete and clear** — remove an individual key or empty the cache.
- **Live cache metrics** — view current size, configured capacity, and the next eviction candidate when the cache is full.
- **Activity stream** — follow successful operations, misses, and evictions in the dashboard.
- **HTTP API** — interact with the same cache independently of the dashboard.
- **Unit tests** — 32 assertions across 13 test functions cover core operations and edge cases.

## How the LRU cache works

CacheForge maintains two structures:

| Data structure | Responsibility |
|---|---|
| <code>std::list&lt;Entry&gt;</code> | Stores entries from MRU at the front to LRU at the back. |
| <code>std::unordered_map&lt;std::string, iterator&gt;</code> | Maps each key to its corresponding list node for average constant-time lookup. |

The hash map finds an entry; the list maintains its recency. The list iterator lets the implementation move an accessed node to the front with <code>std::list::splice</code>, without searching the list again.

### Example: capacity of 3

| Operation | Cache order (MRU → LRU) | Result |
|---|---|---|
| Insert A | A | A is most recently used. |
| Insert B | B → A | B becomes MRU. |
| Insert C | C → B → A | Cache reaches capacity. |
| Get A | A → C → B | A moves to MRU. |
| Insert D | D → A → C | B is evicted because it is now LRU. |

An update to an existing key also moves that entry to MRU, but does not cause an eviction.

## Architecture

The frontend sends HTTP requests to the C++ server. The server invokes the <code>LRUCache</code> class and returns the updated cache state as JSON.

~~~mermaid
flowchart LR
    U[Browser user] --> UI[Dashboard<br/>HTML · CSS · JavaScript]
    UI -->|HTTP / JSON| API[C++ HTTP server<br/>cpp-httplib]
    API --> CACHE[LRUCache]
    CACHE --> LIST[Doubly linked list<br/>MRU → LRU]
    CACHE --> MAP[Hash map<br/>key → list iterator]
    API -->|JSON response| UI
~~~

The dashboard checks the backend health endpoint every four seconds and displays the connection state.

## Technology stack

| Layer | Technologies |
|---|---|
| Cache engine | C++17, <code>std::list</code>, <code>std::unordered_map</code> |
| HTTP server | [cpp-httplib](https://github.com/yhirose/cpp-httplib), vendored at <code>backend/include/httplib.h</code> |
| Frontend | HTML5, CSS3, vanilla JavaScript, Fetch API |
| Testing | Standalone C++ test executable; no test framework required |
| Build | <code>g++</code> and Bash script (<code>run.sh</code>) |

## Repository structure

~~~text
CacheForge/
├── backend/
│   ├── include/
│   │   └── httplib.h           # HTTP server library
│   ├── src/
│   │   ├── lru_cache.h         # LRU cache implementation
│   │   └── server.cpp          # REST API and server entry point
│   └── tests/
│       └── test_cache.cpp      # Unit tests
├── frontend/
│   ├── index.html              # Dashboard structure
│   ├── style.css               # Dashboard styling and animations
│   └── app.js                  # API integration and UI behaviour
├── run.sh                      # Build and start the backend
├── README.md
└── LICENSE
~~~

## Getting started

### Prerequisites

- A C++17-compatible compiler (<code>g++</code> recommended).
- A modern web browser.
- A terminal. Bash is required to use <code>run.sh</code>.
- On Windows, use MinGW-w64/MSYS2 or another environment that provides <code>g++</code>.

Check that the compiler is available:

~~~bash
g++ --version
~~~

### Linux and macOS

Run these commands from the repository root.

1. Build and start the backend:

~~~bash
chmod +x run.sh
./run.sh 4 8080
~~~

The arguments are cache capacity and server port. The command above starts a cache with a capacity of four entries on port <code>8080</code>.

2. Open the frontend in your browser. In a second terminal, from the repository root, run:

~~~bash
# Linux
xdg-open frontend/index.html

# macOS
open frontend/index.html
~~~

You can also open <code>frontend/index.html</code> directly from your file manager.

### Windows

Open PowerShell in the repository root. The following commands compile the backend and start it with a capacity of four entries on port <code>8080</code>:

~~~powershell
g++ -std=c++17 -O2 -Ibackend/include backend/src/server.cpp -o backend/src/server.exe
.\backend\src\server.exe 4 8080
~~~

Keep the server terminal running. Open a second PowerShell window in the repository root and launch the dashboard:

~~~powershell
Start-Process (Resolve-Path ".\frontend\index.html").Path
~~~

### Configuration

The server accepts two optional command-line arguments:

~~~text
server [capacity] [port]
~~~

For example, <code>server 10 9090</code> starts a cache with capacity 10 on port 9090.

The dashboard currently calls <code>http://localhost:8080/api</code>. If you start the backend on a different port, update the <code>API</code> constant near the top of <code>frontend/app.js</code> to use the same port.

## Running the unit tests

The test suite is a standalone C++ program and does not require an external testing framework.

**Linux and macOS** — from the repository root:

~~~bash
g++ -std=c++17 -O2 backend/tests/test_cache.cpp -o /tmp/cacheforge-tests
/tmp/cacheforge-tests
~~~

**Windows PowerShell** — from the repository root:

~~~powershell
g++ -std=c++17 -O2 backend/tests/test_cache.cpp -o backend/tests/test_cache.exe
.\backend\tests\test_cache.exe
~~~

The suite contains 32 checks in 13 test functions. It covers insertion, retrieval, hits and misses, updates, recency changes, capacity-based eviction, deletion, clearing, empty keys and values, and capacity edge cases. A successful run ends with:

~~~text
=== Results: 32 passed, 0 failed ===
~~~

## REST API reference

**Base URL:** <code>http://localhost:8080/api</code>

All request and response bodies use JSON. The API accepts string keys and values.

| Method | Endpoint | Description |
|---|---|---|
| <code>GET</code> | <code>/health</code> | Check whether the server is running. |
| <code>GET</code> | <code>/cache</code> | Retrieve the full cache state in MRU-to-LRU order. |
| <code>POST</code> | <code>/cache</code> | Insert a new entry or update an existing entry. |
| <code>GET</code> | <code>/cache/{key}</code> | Retrieve one key and promote it to MRU when found. |
| <code>DELETE</code> | <code>/cache/{key}</code> | Delete one entry. |
| <code>DELETE</code> | <code>/cache</code> | Clear all entries. |

### Health check

~~~http
GET /api/health
~~~

Example response:

~~~json
{
  "status": "ok",
  "server": "CacheForge"
}
~~~

### Read the cache

~~~http
GET /api/cache
~~~

Example response:

~~~json
{
  "capacity": 4,
  "size": 2,
  "evicted": null,
  "entries": [
    { "key": "user:2", "value": "Grace" },
    { "key": "user:1", "value": "Ada" }
  ]
}
~~~

The <code>entries</code> array is ordered from MRU to LRU.

### Insert or update an entry

~~~http
POST /api/cache
Content-Type: application/json

{
  "key": "user:3",
  "value": "Linus"
}
~~~

A new entry returns HTTP <code>201 Created</code>; updating an existing key returns HTTP <code>200 OK</code>. The JSON response includes the cache state and an <code>action</code> field (<code>inserted</code> or <code>updated</code>). When insertion causes an eviction, <code>evicted</code> contains the removed key.

### Retrieve an entry

~~~http
GET /api/cache/user%3A3
~~~

The response includes <code>hit</code> and <code>key</code>; it includes <code>value</code> when the key exists. A hit also updates the entry's recency. A missing key returns <code>hit: false</code>.

### Delete an entry or clear the cache

~~~http
DELETE /api/cache/user%3A3
DELETE /api/cache
~~~

Deleting a key that does not exist returns HTTP <code>404</code>. Clearing the cache returns the empty cache state.

### Quick API checks with curl

~~~bash
curl http://localhost:8080/api/health

curl -X POST http://localhost:8080/api/cache \
  -H "Content-Type: application/json" \
  -d '{"key":"language","value":"C++"}'

curl http://localhost:8080/api/cache

curl http://localhost:8080/api/cache/language

curl -X DELETE http://localhost:8080/api/cache/language

curl -X DELETE http://localhost:8080/api/cache
~~~

## Complexity analysis

The core operations use the hash map for lookup and the doubly linked list for recency management.

| Operation | Average time complexity | Reason |
|---|---:|---|
| <code>get(key)</code> | <code>O(1)</code> | Hash-map lookup followed by list splice. |
| <code>put(key, value)</code> | <code>O(1)</code> | Hash-map lookup, list insertion/update, and optional removal at the tail. |
| <code>erase(key)</code> | <code>O(1)</code> | Hash-map lookup followed by list-node removal. |
| <code>contains(key)</code> | <code>O(1)</code> | Hash-map lookup. |
| <code>clear()</code> | <code>O(n)</code> | Removes all stored entries. |
| Space | <code>O(n)</code> | Stores at most <code>n</code> entries, where <code>n</code> is the configured capacity. |

Hash-table operations are average-case <code>O(1)</code>; their worst-case behaviour can be higher if many keys collide.

## Design notes and limitations

CacheForge is an educational demonstration of an in-memory data structure and a small HTTP integration layer. It is not intended to be deployed as a production cache service.

- **Volatile storage:** all entries are lost when the server stops.
- **No authentication or TLS:** the API does not implement user authentication or encrypted transport.
- **Network binding:** the server listens on <code>0.0.0.0</code>; run it only in a trusted environment and do not expose it directly to the public internet.
- **CORS:** the backend allows cross-origin requests to support opening the frontend directly as a local file. This is not a production security policy.
- **Concurrency:** the cache implementation does not add its own locking around shared state. It is not designed for concurrent production workloads.
- **JSON scope:** the backend uses a small hand-written parser for the flat string fields used by this project, not a general-purpose JSON parser.
- **Fixed frontend API URL:** the browser client is configured for <code>localhost:8080</code> unless its <code>API</code> constant is changed.

Potential extensions include persistence, expiry/TTL, synchronization for concurrent access, configurable frontend API settings, and load/performance benchmarks.

## License

This project is distributed under the MIT License. See [LICENSE](LICENSE) for details.
