//! Small TTL cache of ready-to-send `/api/info` JSON, bounded by entries and bytes.
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use bytes::Bytes;

pub const INFO_CACHE_TTL: Duration = Duration::from_secs(180);
pub const INFO_CACHE_MAX_ENTRIES: usize = 256;
pub const INFO_CACHE_MAX_BYTES: usize = 4 * 1024 * 1024;

#[derive(Default)]
struct Inner {
    entries: HashMap<String, (Bytes, Instant)>,
    bytes: usize,
}

impl Inner {
    fn remove(&mut self, key: &str) {
        if let Some((value, _)) = self.entries.remove(key) {
            self.bytes -= key.len() + value.len();
        }
    }
}

#[derive(Default)]
pub struct InfoCache {
    inner: Mutex<Inner>,
}

impl InfoCache {
    pub fn new() -> Self {
        Self::default()
    }

    /// Cloning `Bytes` only bumps a reference count, so a hit never copies the JSON.
    pub fn get(&self, key: &str) -> Option<Bytes> {
        let mut inner = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        match inner.entries.get(key) {
            Some((value, expires)) if *expires > Instant::now() => Some(value.clone()),
            Some(_) => {
                inner.remove(key);
                None
            }
            None => None,
        }
    }

    pub fn insert(&self, key: String, value: Bytes) {
        let size = key.len() + value.len();
        if size > INFO_CACHE_MAX_BYTES {
            return;
        }
        let now = Instant::now();
        let mut inner = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        inner.remove(&key);
        let expired: Vec<String> = inner
            .entries
            .iter()
            .filter(|(_, (_, at))| *at <= now)
            .map(|(k, _)| k.clone())
            .collect();
        expired.iter().for_each(|k| inner.remove(k));
        while inner.entries.len() >= INFO_CACHE_MAX_ENTRIES
            || inner.bytes + size > INFO_CACHE_MAX_BYTES
        {
            let Some(oldest) = inner
                .entries
                .iter()
                .min_by_key(|(_, (_, at))| *at)
                .map(|(k, _)| k.clone())
            else {
                break;
            };
            inner.remove(&oldest);
        }
        inner.bytes += size;
        inner.entries.insert(key, (value, now + INFO_CACHE_TTL));
    }
}
