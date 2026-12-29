/*
 * server.cpp — CacheForge HTTP Server
 * =====================================
 * Uses cpp-httplib (single-header) to expose a small REST API
 * that lets the browser frontend interact with the in-memory LRU cache.
 *
 * Compile:
 *   g++ -std=c++17 -O2 -I../include server.cpp -o server
 *
 * Run:
 *   ./server [capacity] [port]
 *   ./server 5 8080     ← capacity 5, port 8080
 *   ./server            ← uses defaults: capacity=5, port=8080
 *
 * NOTE: All cache data lives in memory and is lost when the server stops.
 *       This is intentional for a learning project.
 */

#include <iostream>
#include <string>
#include <sstream>
#include "../include/httplib.h"
#include "lru_cache.h"

// ── Tiny JSON helpers ──────────────────────────────────────────────────────
// We write JSON manually to avoid a JSON library dependency.
// For a production project you would use nlohmann/json or similar.

static std::string escape_json(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 4);
    for (char c : s) {
        switch (c) {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n";  break;
            case '\r': out += "\\r";  break;
            case '\t': out += "\\t";  break;
            default:   out += c;
        }
    }
    return out;
}

// Build the full cache state as a JSON string
static std::string cache_to_json(LRUCache& cache, const std::string& evicted = "") {
    std::ostringstream o;
    o << "{";
    o << "\"capacity\":" << cache.capacity() << ",";
    o << "\"size\":" << cache.size() << ",";

    if (!evicted.empty())
        o << "\"evicted\":\"" << escape_json(evicted) << "\",";
    else
        o << "\"evicted\":null,";

    o << "\"entries\":[";
    auto entries = cache.entries();  // MRU → LRU order
    for (size_t i = 0; i < entries.size(); ++i) {
        if (i > 0) o << ",";
        o << "{\"key\":\"" << escape_json(entries[i].key)
          << "\",\"value\":\"" << escape_json(entries[i].value) << "\"}";
    }
    o << "]}";
    return o.str();
}

// Parse a simple "key" or "value" field from a minimal JSON body.
// Supports only flat {"key":"...","value":"..."} format.
// For a real project, use a JSON library instead.
static std::string parse_json_field(const std::string& body, const std::string& field) {
    // Look for "field":"value"
    std::string needle = "\"" + field + "\"";
    auto pos = body.find(needle);
    if (pos == std::string::npos) return "";
    pos += needle.size();
    // Skip whitespace and colon
    while (pos < body.size() && (body[pos] == ' ' || body[pos] == ':')) pos++;
    if (pos >= body.size() || body[pos] != '"') return "";
    pos++; // skip opening quote
    std::string val;
    while (pos < body.size() && body[pos] != '"') {
        if (body[pos] == '\\' && pos + 1 < body.size()) {
            char next = body[pos + 1];
            switch (next) {
                case '"':  val += '"';  pos += 2; continue;
                case '\\': val += '\\'; pos += 2; continue;
                case 'n':  val += '\n'; pos += 2; continue;
                case 'r':  val += '\r'; pos += 2; continue;
                case 't':  val += '\t'; pos += 2; continue;
                default:   val += next; pos += 2; continue;
            }
        }
        val += body[pos++];
    }
    return val;
}

// ── CORS helper ───────────────────────────────────────────────────────────
// The frontend is opened as a plain file in the browser (file:// protocol)
// so we must allow cross-origin requests.
static void add_cors(httplib::Response& res) {
    res.set_header("Access-Control-Allow-Origin",  "*");
    res.set_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.set_header("Access-Control-Allow-Headers", "Content-Type");
}

static void json_ok(httplib::Response& res, const std::string& body) {
    add_cors(res);
    res.set_content(body, "application/json");
    res.status = 200;
}

static void json_err(httplib::Response& res, int status, const std::string& msg) {
    add_cors(res);
    res.set_content("{\"error\":\"" + escape_json(msg) + "\"}", "application/json");
    res.status = status;
}

// ── Main ──────────────────────────────────────────────────────────────────
int main(int argc, char* argv[]) {
    // Default settings — easy to change via command-line
    int capacity = 5;
    int port     = 8080;

    if (argc >= 2) capacity = std::atoi(argv[1]);
    if (argc >= 3) port     = std::atoi(argv[2]);

    if (capacity <= 0) { std::cerr << "Capacity must be >= 1\n"; return 1; }
    if (port <= 0 || port > 65535) { std::cerr << "Invalid port\n"; return 1; }

    LRUCache cache(capacity);

    std::cout << "=================================================\n";
    std::cout << "  CacheForge LRU Cache Server\n";
    std::cout << "  Capacity : " << capacity << " entries\n";
    std::cout << "  Port     : " << port << "\n";
    std::cout << "  Open frontend/index.html in your browser\n";
    std::cout << "  Press Ctrl+C to stop\n";
    std::cout << "=================================================\n";

    httplib::Server svr;

    // ── OPTIONS (preflight for CORS) ──────────────────────────────────────
    svr.Options(".*", [](const httplib::Request&, httplib::Response& res) {
        add_cors(res);
        res.status = 204;
    });

    // ── GET /api/health ───────────────────────────────────────────────────
    // Simple health check — tells the frontend the server is running.
    svr.Get("/api/health", [](const httplib::Request&, httplib::Response& res) {
        json_ok(res, "{\"status\":\"ok\",\"server\":\"CacheForge\"}");
    });

    // ── GET /api/cache ────────────────────────────────────────────────────
    // Returns the full cache state: entries (MRU→LRU), size, capacity.
    svr.Get("/api/cache", [&cache](const httplib::Request&, httplib::Response& res) {
        json_ok(res, cache_to_json(cache));
    });

    // ── POST /api/cache ───────────────────────────────────────────────────
    // Add a new entry or update an existing key.
    // Body: {"key":"mykey","value":"myvalue"}
    // If the cache is full and the key is new, the LRU entry is evicted.
    svr.Post("/api/cache", [&cache](const httplib::Request& req, httplib::Response& res) {
        std::string key   = parse_json_field(req.body, "key");
        std::string value = parse_json_field(req.body, "value");

        if (key.empty()) {
            json_err(res, 400, "Key must not be empty");
            return;
        }

        bool is_update = cache.contains(key);
        std::string evicted;
        try {
            evicted = cache.put(key, value);
        } catch (const std::exception& e) {
            json_err(res, 400, e.what());
            return;
        }

        // Build a response describing what happened
        std::ostringstream o;
        o << cache_to_json(cache, evicted);
        // Patch in action field for the frontend
        // (we re-build so we can add "action" easily)
        std::string action = is_update ? "updated" : "inserted";
        // Simple replace: insert action before closing brace
        std::string body = cache_to_json(cache, evicted);
        body.insert(body.size() - 1, ",\"action\":\"" + action + "\"");

        res.status = is_update ? 200 : 201;
        add_cors(res);
        res.set_content(body, "application/json");
    });

    // ── GET /api/cache/:key ───────────────────────────────────────────────
    // Retrieve a value. Marks the entry as most recently used.
    // Returns hit:true or hit:false.
    svr.Get(R"(/api/cache/(.+))", [&cache](const httplib::Request& req, httplib::Response& res) {
        std::string key = req.matches[1];
        bool hit = false;
        std::string value = cache.get(key, hit);

        std::ostringstream o;
        o << "{\"hit\":" << (hit ? "true" : "false");
        o << ",\"key\":\"" << escape_json(key) << "\"";
        if (hit) o << ",\"value\":\"" << escape_json(value) << "\"";
        // Include updated cache state so the frontend can refresh
        std::string state = cache_to_json(cache);
        // Merge: append cache fields inside this object
        o << "," << state.substr(1, state.size() - 2);  // strip outer {}
        o << "}";

        json_ok(res, o.str());
    });

    // ── DELETE /api/cache/:key ────────────────────────────────────────────
    // Remove one entry.
    svr.Delete(R"(/api/cache/(.+))", [&cache](const httplib::Request& req, httplib::Response& res) {
        std::string key = req.matches[1];
        bool removed = cache.erase(key);
        if (!removed) {
            json_err(res, 404, "Key not found: " + key);
            return;
        }
        json_ok(res, cache_to_json(cache));
    });

    // ── DELETE /api/cache ─────────────────────────────────────────────────
    // Clear all entries.
    svr.Delete("/api/cache", [&cache](const httplib::Request&, httplib::Response& res) {
        cache.clear();
        json_ok(res, cache_to_json(cache));
    });

    // Start listening
    if (!svr.listen("0.0.0.0", port)) {
        std::cerr << "Failed to start server on port " << port << "\n";
        return 1;
    }
    return 0;
}
