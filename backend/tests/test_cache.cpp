/*
 * test_cache.cpp — Unit Tests for the LRU Cache
 * ================================================
 * Run:
 *   g++ -std=c++17 -I../src test_cache.cpp -o test_cache
 *   ./test_cache
 *
 * Tests are written as plain functions — no test framework needed.
 * Each test prints PASS or FAIL so a student can read the output easily.
 */

#include <iostream>
#include <cassert>
#include <string>
#include "../src/lru_cache.h"

// ── Simple test runner ─────────────────────────────────────────────────────
int passed = 0, failed = 0;

void check(const std::string& test_name, bool condition) {
    if (condition) {
        std::cout << "[PASS] " << test_name << "\n";
        passed++;
    } else {
        std::cout << "[FAIL] " << test_name << " <--- FAILED\n";
        failed++;
    }
}

// ── Tests ──────────────────────────────────────────────────────────────────

void test_insert_and_retrieve() {
    LRUCache c(3);
    c.put("a", "apple");
    c.put("b", "banana");

    bool hit;
    check("retrieve existing key 'a'",    c.get("a", hit) == "apple"  && hit == true);
    check("retrieve existing key 'b'",    c.get("b", hit) == "banana" && hit == true);
    check("retrieve missing key returns miss", (c.get("z", hit), hit == false));
}

void test_cache_hit_and_miss() {
    LRUCache c(2);
    c.put("x", "10");

    bool hit;
    c.get("x", hit);
    check("hit for key 'x'", hit == true);

    c.get("y", hit);
    check("miss for key 'y'", hit == false);
}

void test_update_existing_key() {
    LRUCache c(3);
    c.put("name", "Alice");
    c.put("name", "Bob");   // update — no eviction expected

    bool hit;
    std::string val = c.get("name", hit);
    check("updated value is 'Bob'",   val == "Bob" && hit);
    check("size stays at 1 after update", c.size() == 1);
}

void test_lru_order_after_access() {
    // Capacity 3, insert a, b, c → order MRU→LRU: c, b, a
    // Access 'a' → order: a, c, b
    LRUCache c(3);
    c.put("a", "1");
    c.put("b", "2");
    c.put("c", "3");

    bool hit;
    c.get("a", hit);  // moves 'a' to front

    auto entries = c.entries();
    check("after access 'a', front is 'a'", entries[0].key == "a");
    check("after access 'a', second is 'c'", entries[1].key == "c");
    check("after access 'a', back is 'b'",   entries[2].key == "b");
}

void test_eviction_at_capacity() {
    // Capacity 2: insert a, b, then c → 'a' (LRU) should be evicted
    LRUCache c(2);
    c.put("a", "1");
    c.put("b", "2");
    std::string evicted = c.put("c", "3");  // 'a' is LRU

    check("evicted key is 'a'",   evicted == "a");
    check("size stays at capacity", c.size() == 2);

    bool hit;
    c.get("a", hit);
    check("'a' no longer in cache", hit == false);

    c.get("c", hit);
    check("'c' is in cache", hit == true);
}

void test_eviction_with_access_reordering() {
    // Capacity 2: insert a, b, then access 'a' (now MRU), then insert c
    // 'b' should be evicted (now LRU after a was accessed)
    LRUCache c(2);
    c.put("a", "1");
    c.put("b", "2");
    bool hit;
    c.get("a", hit);              // 'a' moves to MRU; 'b' is now LRU
    std::string evicted = c.put("c", "3");

    check("evicted key is 'b' (not 'a')", evicted == "b");
    c.get("a", hit);
    check("'a' still in cache after reorder", hit == true);
}

void test_delete_entry() {
    LRUCache c(3);
    c.put("k1", "v1");
    c.put("k2", "v2");

    bool removed = c.erase("k1");
    check("erase existing key returns true",  removed == true);
    check("size decreases after erase",       c.size() == 1);

    bool hit;
    c.get("k1", hit);
    check("erased key is a miss", hit == false);

    bool removed2 = c.erase("missing");
    check("erase missing key returns false", removed2 == false);
}

void test_clear() {
    LRUCache c(3);
    c.put("a", "1");
    c.put("b", "2");
    c.clear();

    check("size is 0 after clear", c.size() == 0);
    bool hit;
    c.get("a", hit);
    check("'a' is a miss after clear", hit == false);
}

void test_empty_key_throws() {
    LRUCache c(3);
    bool threw = false;
    try {
        c.put("", "value");
    } catch (const std::invalid_argument&) {
        threw = true;
    }
    check("empty key throws invalid_argument", threw);
}

void test_empty_value_allowed() {
    // An empty value is valid — only the key must be non-empty
    LRUCache c(3);
    c.put("emptyval", "");
    bool hit;
    std::string val = c.get("emptyval", hit);
    check("empty value is stored and retrieved", hit == true && val == "");
}

void test_capacity_one() {
    // Edge case: cache of size 1
    LRUCache c(1);
    c.put("a", "1");
    std::string evicted = c.put("b", "2");
    check("capacity-1: 'a' evicted by 'b'", evicted == "a");

    bool hit;
    c.get("b", hit);
    check("capacity-1: 'b' is in cache", hit == true);
    c.get("a", hit);
    check("capacity-1: 'a' is gone", hit == false);
}

void test_invalid_capacity_throws() {
    bool threw = false;
    try {
        LRUCache bad(0);
    } catch (const std::invalid_argument&) {
        threw = true;
    }
    check("capacity 0 throws invalid_argument", threw);

    threw = false;
    try {
        LRUCache bad(-1);
    } catch (const std::invalid_argument&) {
        threw = true;
    }
    check("negative capacity throws invalid_argument", threw);
}

void test_no_eviction_on_update() {
    LRUCache c(2);
    c.put("a", "1");
    c.put("b", "2");
    // Update 'a' — should NOT evict 'b'
    std::string evicted = c.put("a", "updated");
    check("update does not trigger eviction", evicted.empty());
    check("size is still 2",                 c.size() == 2);

    bool hit;
    c.get("b", hit);
    check("'b' survives after 'a' update", hit == true);
}

// ── Entry point ────────────────────────────────────────────────────────────
int main() {
    std::cout << "=== CacheForge LRU Cache Tests ===\n\n";

    test_insert_and_retrieve();
    test_cache_hit_and_miss();
    test_update_existing_key();
    test_lru_order_after_access();
    test_eviction_at_capacity();
    test_eviction_with_access_reordering();
    test_delete_entry();
    test_clear();
    test_empty_key_throws();
    test_empty_value_allowed();
    test_capacity_one();
    test_invalid_capacity_throws();
    test_no_eviction_on_update();

    std::cout << "\n=== Results: " << passed << " passed, "
              << failed << " failed ===\n";
    return failed > 0 ? 1 : 0;
}
