use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::Value;

pub const INFO_CACHE_TTL: Duration = Duration::from_secs(180);
pub const INFO_CACHE_MAX_ENTRIES: usize = 512;

#[derive(Clone)]
struct CachedInfo {
    value: Value,
    expires_at: Instant,
}

#[derive(Default)]
pub struct InfoCache {
    entries: Mutex<HashMap<String, CachedInfo>>,
}

impl InfoCache {
    pub fn new() -> Self {
        Self {
            entries: Mutex::new(HashMap::new()),
        }
    }

    pub fn get(&self, key: &str) -> Option<Value> {
        let now = Instant::now();
        let mut map = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        match map.get(key) {
            Some(entry) if entry.expires_at > now => Some(entry.value.clone()),
            Some(_) => {
                map.remove(key);
                None
            }
            None => None,
        }
    }

    pub fn insert(&self, key: String, value: Value) {
        let now = Instant::now();
        let mut map = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        if map.len() >= INFO_CACHE_MAX_ENTRIES {
            map.retain(|_, entry| entry.expires_at > now);
            if map.len() >= INFO_CACHE_MAX_ENTRIES {
                if let Some(oldest_key) = map
                    .iter()
                    .min_by_key(|(_, entry)| entry.expires_at)
                    .map(|(k, _)| k.clone())
                {
                    map.remove(&oldest_key);
                }
            }
        }
        map.insert(
            key,
            CachedInfo {
                value,
                expires_at: now + INFO_CACHE_TTL,
            },
        );
    }
}
