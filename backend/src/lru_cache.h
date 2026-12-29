#pragma once
/*
 * lru_cache.h — Core LRU Cache Implementation
 * ============================================
 * Data Structures Used:
 *   1. std::list<pair<string,string>>  — a doubly linked list that keeps
 *      entries ordered from Most Recently Used (front) to Least Recently
 *      Used (back).  Moving a node to the front is O(1) with iterators.
 *
 *   2. std::unordered_map<string, list::iterator> — a hash table that maps
 *      each key to its iterator in the list.  This gives O(1) average
 *      lookup so we can find the node and move it instantly.
 *
 * Together they give O(1) average time for get, put, and erase.
 *
 * Why both?
 *   The list alone can't do fast lookup (O(n) scan).
 *   The map alone can't track insertion/access order efficiently.
 *   Combined: map finds the node in O(1), list moves it in O(1).
 */

#include <list>
#include <unordered_map>
#include <string>
#include <vector>
#include <stdexcept>

class LRUCache {
public:
    // ── Types ──────────────────────────────────────────────────────────────
    struct Entry {
        std::string key;
        std::string value;
    };

    // ── Constructor ────────────────────────────────────────────────────────
    explicit LRUCache(int capacity) {
        if (capacity <= 0)
            throw std::invalid_argument("Capacity must be at least 1");
        capacity_ = capacity;
    }

    // ── get ───────────────────────────────────────────────────────────────
    // Returns the value for the key and moves it to MRU position (front).
    // Returns "" and sets hit=false when the key is not found.
    // Time complexity: O(1) average
    std::string get(const std::string& key, bool& hit) {
        auto it = map_.find(key);
        if (it == map_.end()) {
            hit = false;
            return "";
        }
        // Move this node to the front (most recently used)
        list_.splice(list_.begin(), list_, it->second);
        hit = true;
        return it->second->value;
    }

    // ── put ───────────────────────────────────────────────────────────────
    // Adds a new key-value pair, or updates the value if the key exists.
    // If adding and the cache is full, the least recently used entry
    // (back of list) is evicted first.
    // Returns the evicted key (empty string if no eviction happened).
    // Time complexity: O(1) average
    std::string put(const std::string& key, const std::string& value) {
        // Validate inputs
        if (key.empty())
            throw std::invalid_argument("Key must not be empty");

        // If key already exists → update value and move to MRU
        auto it = map_.find(key);
        if (it != map_.end()) {
            it->second->value = value;
            list_.splice(list_.begin(), list_, it->second);
            return "";  // No eviction on update
        }

        // Key is new — evict LRU if at capacity
        std::string evicted_key;
        if ((int)list_.size() >= capacity_) {
            // The back of the list is the least recently used entry
            evicted_key = list_.back().key;
            map_.erase(evicted_key);
            list_.pop_back();
        }

        // Insert new entry at the front (most recently used)
        list_.emplace_front(Entry{key, value});
        map_[key] = list_.begin();

        return evicted_key;
    }

    // ── erase ─────────────────────────────────────────────────────────────
    // Removes a single key. Returns true if found and removed.
    // Time complexity: O(1) average
    bool erase(const std::string& key) {
        auto it = map_.find(key);
        if (it == map_.end()) return false;
        list_.erase(it->second);
        map_.erase(it);
        return true;
    }

    // ── clear ─────────────────────────────────────────────────────────────
    // Removes all entries.
    void clear() {
        list_.clear();
        map_.clear();
    }

    // ── entries ───────────────────────────────────────────────────────────
    // Returns all entries in MRU→LRU order (front to back of list).
    std::vector<Entry> entries() const {
        std::vector<Entry> result;
        result.reserve(list_.size());
        for (const auto& e : list_)
            result.push_back(e);
        return result;
    }

    // ── Accessors ─────────────────────────────────────────────────────────
    int size()     const { return (int)list_.size(); }
    int capacity() const { return capacity_; }
    bool contains(const std::string& key) const { return map_.count(key) > 0; }

private:
    int capacity_;

    // Doubly linked list: front = MRU, back = LRU
    std::list<Entry> list_;

    // Hash map: key → iterator in list_ for O(1) access
    std::unordered_map<std::string, std::list<Entry>::iterator> map_;
};
