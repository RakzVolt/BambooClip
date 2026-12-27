use std::net::IpAddr;
use std::sync::LazyLock;

use regex::Regex;
use url::{Host, Url};

const PAGE_HOSTS: &[&str] = &["tiktok.com"];

const MEDIA_HOSTS: &[&str] = &[
    "tiktok.com",
    "tiktokcdn.com",
    "tiktokcdn-us.com",
    "tiktokcdn-eu.com",
    "tiktokcdn-ap.com",
    "tiktokcdn-in.com",
    "tiktokcdn-sg.com",
    "tiktokv.com",
    "tiktokv.us",
    "tiktokv.eu",
    "tiktokw.us",
    "tiktokw.eu",
    "ttwstatic.com",
    "byteoversea.com",
    "ibytedtos.com",
    "ibyteimg.com",
    "muscdn.com",
    "tikwm.com",
];

static AKAMAIZED_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)^v\d+[a-z0-9-]*\.akamaized\.net$").expect("valid akamaized regex"));

static VALID_RANGE_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^bytes=(?:\d+-\d*|-\d+)(?:,\s*(?:\d+-\d*|-\d+))*$")
        .expect("valid range regex")
});

static FILENAME_CLEAN_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"[^\w.-]+").expect("valid filename regex"));

fn suffix_ok(host: &str, suffix: &str) -> bool {
    let normalized = host.trim().to_ascii_lowercase();
    if normalized.is_empty() {
        return false;
    }
    if normalized == suffix {
        return true;
    }
    normalized.ends_with(&format!(".{suffix}"))
}

fn is_disallowed_ip_or_local(host: &str) -> bool {
    let lower = host.trim().to_ascii_lowercase();
    if lower.is_empty()
        || lower == "localhost"
        || lower.ends_with(".localhost")
        || lower.ends_with(".local")
    {
        return true;
    }
    let stripped = lower.trim_start_matches('[').trim_end_matches(']');
    stripped.parse::<IpAddr>().is_ok()
}

pub fn is_page_host(host: &str) -> bool {
    if is_disallowed_ip_or_local(host) {
        return false;
    }
    PAGE_HOSTS.iter().any(|suffix| suffix_ok(host, suffix))
}

pub fn is_media_host(host: &str) -> bool {
    if is_disallowed_ip_or_local(host) {
        return false;
    }
    MEDIA_HOSTS.iter().any(|suffix| suffix_ok(host, suffix)) || AKAMAIZED_RE.is_match(host.trim())
}

/// Validates and normalizes an upstream media URL:
/// - Upgrades http:// to https://
/// - Rejects embedded credentials and non-443 ports
/// - Requires the hostname to match the media allowlist (blocking IPs/loopback/private hosts)
pub fn to_safe_media_url(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }

    let upgraded = if trimmed.get(..7).is_some_and(|p| p.eq_ignore_ascii_case("http://")) {
        format!("https://{}", &trimmed[7..])
    } else {
        trimmed.to_string()
    };

    if !upgraded.get(..8).is_some_and(|p| p.eq_ignore_ascii_case("https://")) {
        return None;
    }

    let parsed = Url::parse(&upgraded).ok()?;
    if parsed.scheme() != "https" {
        return None;
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return None;
    }
    if let Some(port) = parsed.port() {
        if port != 443 {
            return None;
        }
    }

    match parsed.host()? {
        Host::Domain(domain) if is_media_host(domain) => Some(parsed.to_string()),
        _ => None,
    }
}

pub fn sanitize_filename_base(raw: Option<&str>) -> String {
    let candidate = raw.filter(|s| !s.is_empty()).unwrap_or("tiktok");
    let replaced = FILENAME_CLEAN_RE.replace_all(candidate, "_");
    let mut no_dots = replaced.into_owned();
    while no_dots.contains("..") {
        no_dots = no_dots.replace("..", "_");
    }
    let trimmed = no_dots.trim_start_matches(['.', '-', '_']);
    let truncated: String = trimmed.chars().take(100).collect();
    if truncated.is_empty() {
        "tiktok".to_string()
    } else {
        truncated
    }
}

pub fn sanitize_cookie_header(raw: &str) -> String {
    if raw.is_empty() {
        return String::new();
    }
    let filtered: String = raw
        .chars()
        .filter(|&ch| ('\x20'..='\x7E').contains(&ch))
        .take(2000)
        .collect();
    filtered.trim().to_string()
}

pub fn is_valid_range_header(value: &str) -> bool {
    VALID_RANGE_RE.is_match(value.trim())
}

pub fn map_safe_media_ext(content_type: &str) -> Option<&'static str> {
    match content_type {
        "image/jpeg" | "image/jpg" => Some("jpg"),
        "image/png" => Some("png"),
        "image/webp" => Some("webp"),
        "image/gif" => Some("gif"),
        "image/heic" => Some("heic"),
        "image/avif" => Some("avif"),
        "video/mp4" => Some("mp4"),
        "video/quicktime" => Some("mov"),
        "video/webm" => Some("webm"),
        "audio/mpeg" | "audio/mp3" => Some("mp3"),
        "audio/mp4" | "audio/x-m4a" => Some("m4a"),
        "audio/aac" => Some("aac"),
        "audio/ogg" => Some("ogg"),
        "audio/webm" => Some("webm"),
        _ => None,
    }
}
