use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use bytes::Bytes;

pub const MEDIA_CACHE_TTL: Duration = Duration::from_secs(120);
pub const MAX_CACHED_OBJECT_BYTES: usize = 16 * 1024 * 1024; // 16 MiB per media asset
pub const MAX_TOTAL_CACHE_BYTES: usize = 64 * 1024 * 1024; // 64 MiB total cap

#[derive(Clone)]
pub struct CachedMedia {
    pub bytes: Bytes,
    pub content_type: String,
    pub ext: String,
    pub is_safe_inline: bool,
    pub expires_at: Instant,
}

#[derive(Default)]
struct CacheInner {
    entries: HashMap<String, CachedMedia>,
    in_flight: HashSet<String>,
    total_bytes: usize,
}

#[derive(Default)]
pub struct MediaCache {
    inner: Mutex<CacheInner>,
}

impl MediaCache {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(CacheInner::default()),
        }
    }

    pub fn get(&self, url: &str) -> Option<CachedMedia> {
        let now = Instant::now();
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        match guard.entries.get(url) {
            Some(entry) if entry.expires_at > now => Some(entry.clone()),
            Some(_) => {
                if let Some(removed) = guard.entries.remove(url) {
                    guard.total_bytes = guard.total_bytes.saturating_sub(removed.bytes.len());
                }
                None
            }
            None => None,
        }
    }

    pub fn try_begin_prefetch(&self, url: &str) -> bool {
        let now = Instant::now();
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(entry) = guard.entries.get(url) {
            if entry.expires_at > now {
                return false;
            }
        }
        if guard.in_flight.len() >= 12 || guard.in_flight.contains(url) {
            return false;
        }
        guard.in_flight.insert(url.to_string());
        true
    }

    pub fn finish_prefetch(&self, url: &str) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.in_flight.remove(url);
    }

    pub fn insert(
        &self,
        url: String,
        bytes: Bytes,
        content_type: String,
        ext: String,
        is_safe_inline: bool,
    ) {
        let len = bytes.len();
        if len == 0 || len > MAX_CACHED_OBJECT_BYTES {
            return;
        }

        let now = Instant::now();
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());

        if let Some(prev) = guard.entries.remove(&url) {
            guard.total_bytes = guard.total_bytes.saturating_sub(prev.bytes.len());
        }

        // Purge expired entries first
        let expired: Vec<String> = guard
            .entries
            .iter()
            .filter(|(_, v)| v.expires_at <= now)
            .map(|(k, _)| k.clone())
            .collect();
        for key in expired {
            if let Some(removed) = guard.entries.remove(&key) {
                guard.total_bytes = guard.total_bytes.saturating_sub(removed.bytes.len());
            }
        }

        // Evict soonest-expiring entries until within total memory budget
        while guard.total_bytes.saturating_add(len) > MAX_TOTAL_CACHE_BYTES {
            let oldest_key = guard
                .entries
                .iter()
                .min_by_key(|(_, entry)| entry.expires_at)
                .map(|(k, _)| k.clone());
            let Some(key) = oldest_key else {
                break;
            };
            if let Some(removed) = guard.entries.remove(&key) {
                guard.total_bytes = guard.total_bytes.saturating_sub(removed.bytes.len());
            }
        }

        if guard.total_bytes.saturating_add(len) > MAX_TOTAL_CACHE_BYTES {
            return;
        }

        guard.total_bytes = guard.total_bytes.saturating_add(len);
        guard.entries.insert(
            url,
            CachedMedia {
                bytes,
                content_type,
                ext,
                is_safe_inline,
                expires_at: now + MEDIA_CACHE_TTL,
            },
        );
    }
}

/// Parses a single RFC 9110 `bytes=...` Range header against `total_len`.
/// Returns inclusive `(start, end)` bounds, or `Err(())` if unsatisfiable.
pub fn parse_byte_range(header: &str, total_len: usize) -> Result<(usize, usize), ()> {
    if total_len == 0 {
        return Err(());
    }
    let spec = header.trim().strip_prefix("bytes=").ok_or(())?;
    let (start_str, end_str) = spec.split_once('-').ok_or(())?;

    if start_str.is_empty() {
        // Suffix range: bytes=-N
        let suffix: usize = end_str.parse().map_err(|_| ())?;
        if suffix == 0 {
            return Err(());
        }
        let start = total_len.saturating_sub(suffix);
        return Ok((start, total_len - 1));
    }

    let start: usize = start_str.parse().map_err(|_| ())?;
    if start >= total_len {
        return Err(());
    }

    if end_str.is_empty() {
        return Ok((start, total_len - 1));
    }

    let end: usize = end_str.parse().map_err(|_| ())?;
    if end < start {
        return Err(());
    }

    Ok((start, end.min(total_len - 1)))
}
