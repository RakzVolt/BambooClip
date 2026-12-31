use std::collections::BTreeMap;
use std::sync::{Arc, LazyLock};
use std::time::{Duration, Instant};

use axum::http::StatusCode;
use bytes::Bytes;
use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use regex::Regex;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, COOKIE, LOCATION, SET_COOKIE, USER_AGENT};
use serde_json::{json, Map, Value};
use tokio::sync::Notify;
use url::{Host, Url};

pub use crate::cache::InfoCache;
use crate::error::ApiError;
pub use crate::models::{FollowResult, SsrDetail, VideoQualityRaw};
use crate::models::MediaToken;
use crate::security::{is_page_host, to_safe_media_url};
use crate::token::encode_token;

pub const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0";

const MAX_HTML_BYTES: usize = 5 * 1024 * 1024; // 5 MiB guard
const MAX_URL_LENGTH: usize = 2048;
const MAX_REDIRECT_HOPS: usize = 8;
const TIKWM_RATE_LIMIT_DELAY_MS: u64 = 1_150;

static UNIVERSAL_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r#"(?s)<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>"#)
        .expect("valid universal regex")
});

static SIGI_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r#"(?s)<script id="SIGI_STATE"[^>]*>(.*?)</script>"#).expect("valid sigi regex")
});

static SCHEME_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)^[a-z][a-z0-9+.-]*://").expect("valid scheme regex"));

static BARE_TIKTOK_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^(?:[a-z0-9-]+\.)*tiktok\.com(?:/|$)").expect("valid bare tiktok regex")
});

static POST_PATH_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)/(?:video|photo|v)/\d+|/t/[A-Za-z0-9]+").expect("valid post path regex")
});

static SLUG_CLEAN_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"[^\w.-]+").expect("valid slug regex"));

static LIVE_KEY_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)video|live|motion|animat").expect("valid live key regex"));

static HEVC_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)265|hevc|bytevc").expect("valid hevc regex"));

static JPEG_URL_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)\.jpe?g(\?|$)").expect("valid jpeg regex"));

static PNG_URL_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)\.png(\?|$)").expect("valid png regex"));

static TIKWM_RATE_LIMIT_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)limit|frequent|too many|second|rate").expect("valid rate limit regex")
});

fn encode_query_component(input: &str) -> String {
    utf8_percent_encode(input, NON_ALPHANUMERIC).to_string()
}

fn read_cookies(headers: &HeaderMap) -> Vec<(String, String)> {
    let mut out = Vec::new();
    for value in headers.get_all(SET_COOKIE) {
        if let Ok(raw) = value.to_str() {
            if let Some(pair) = raw.split(';').next() {
                let trimmed = pair.trim();
                if let Some(idx) = trimmed.find('=') {
                    if idx > 0 {
                        out.push((trimmed[..idx].to_string(), trimmed[idx + 1..].to_string()));
                    }
                }
            }
        }
    }
    out
}

/// Follow HTTP redirects manually while validating every hop against the provided host allowlist.
pub async fn fetch_follow<F>(
    client: &reqwest::Client,
    initial_url: &str,
    base_headers: &HeaderMap,
    host_ok: F,
) -> Result<FollowResult, ApiError>
where
    F: Fn(&str) -> bool,
{
    let mut current_url = Url::parse(initial_url)
        .map_err(|_| ApiError::new(StatusCode::BAD_REQUEST, "invalid_url", "Invalid URL."))?;

    let mut jar: BTreeMap<String, String> = BTreeMap::new();

    for hop in 0..=MAX_REDIRECT_HOPS {
        let host_domain = match current_url.host() {
            Some(Host::Domain(d)) => d.to_string(),
            _ => String::new(),
        };

        if current_url.scheme() == "http" && host_ok(&host_domain) {
            let _ = current_url.set_scheme("https");
            if current_url.port() == Some(80) {
                let _ = current_url.set_port(None);
            }
        }

        let bad_target = current_url.scheme() != "https"
            || !current_url.username().is_empty()
            || current_url.password().is_some()
            || matches!(current_url.port(), Some(p) if p != 443)
            || !host_ok(&host_domain);

        if bad_target {
            if hop == 0 {
                return Err(ApiError::new(
                    StatusCode::BAD_REQUEST,
                    "invalid_url",
                    "Host is not allowed.",
                ));
            }
            return Err(ApiError::new(
                StatusCode::BAD_GATEWAY,
                "bad_redirect",
                "Upstream redirected to a disallowed host.",
            ));
        }

        let mut req_headers = base_headers.clone();
        if !jar.is_empty() {
            let jar_cookie = jar
                .iter()
                .map(|(k, v)| format!("{k}={v}"))
                .collect::<Vec<_>>()
                .join("; ");

            let merged = match base_headers.get(COOKIE).and_then(|v| v.to_str().ok()) {
                Some(existing) if !existing.is_empty() => format!("{existing}; {jar_cookie}"),
                _ => jar_cookie,
            };

            if let Ok(val) = HeaderValue::from_str(&merged) {
                req_headers.insert(COOKIE, val);
            }
        }

        let response = client
            .get(current_url.clone())
            .headers(req_headers)
            .send()
            .await
            .map_err(|err| {
                if err.is_timeout() {
                    ApiError::new(
                        StatusCode::GATEWAY_TIMEOUT,
                        "upstream_timeout",
                        "Upstream server did not respond in time.",
                    )
                } else {
                    ApiError::new(
                        StatusCode::BAD_GATEWAY,
                        "upstream_failed",
                        "Could not reach upstream server right now.",
                    )
                }
            })?;

        for (k, v) in read_cookies(response.headers()) {
            jar.insert(k, v);
        }

        let status = response.status();
        if status.is_redirection() {
            if let Some(location) = response
                .headers()
                .get(LOCATION)
                .and_then(|v| v.to_str().ok())
            {
                let next_url = current_url.join(location).map_err(|_| {
                    ApiError::new(
                        StatusCode::BAD_GATEWAY,
                        "bad_redirect",
                        "Upstream returned an invalid redirect.",
                    )
                })?;
                drop(response);
                current_url = next_url;
                continue;
            }
        }

        return Ok(FollowResult {
            response,
            url: current_url,
            cookies: jar,
        });
    }

    Err(ApiError::new(
        StatusCode::BAD_GATEWAY,
        "too_many_redirects",
        "Too many redirects.",
    ))
}

async fn read_text_with_limit(
    mut response: reqwest::Response,
    max_bytes: usize,
) -> Result<String, ApiError> {
    if let Some(declared) = response.content_length() {
        if declared > max_bytes as u64 {
            return Err(ApiError::new(
                StatusCode::BAD_GATEWAY,
                "upstream_too_large",
                "TikTok page response was too large.",
            ));
        }
    }

    let mut buffer = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|err| {
        if err.is_timeout() {
            ApiError::new(
                StatusCode::GATEWAY_TIMEOUT,
                "upstream_timeout",
                "TikTok did not respond in time.",
            )
        } else {
            ApiError::new(
                StatusCode::BAD_GATEWAY,
                "upstream_failed",
                "Could not reach TikTok right now.",
            )
        }
    })? {
        if buffer.len().saturating_add(chunk.len()) > max_bytes {
            return Err(ApiError::new(
                StatusCode::BAD_GATEWAY,
                "upstream_too_large",
                "TikTok page response was too large.",
            ));
        }
        buffer.extend_from_slice(&chunk);
    }

    Ok(String::from_utf8_lossy(&buffer).into_owned())
}

fn num(value: Option<&Value>) -> i64 {
    match value {
        Some(Value::Number(n)) => n
            .as_i64()
            .or_else(|| n.as_u64().and_then(|u| i64::try_from(u).ok()))
            .or_else(|| n.as_f64().filter(|f| f.is_finite()).map(|f| f as i64))
            .unwrap_or(0),
        Some(Value::String(s)) => s
            .trim()
            .parse::<f64>()
            .ok()
            .filter(|f| f.is_finite())
            .map(|f| f as i64)
            .unwrap_or(0),
        _ => 0,
    }
}

fn as_non_empty_str<'a>(value: Option<&'a Value>) -> Option<&'a str> {
    value.and_then(Value::as_str).filter(|s| !s.is_empty())
}

fn value_to_id_string(value: Option<&Value>) -> String {
    match value {
        Some(Value::String(s)) => s.clone(),
        Some(Value::Number(n)) => n.to_string(),
        _ => String::new(),
    }
}

fn first_url(value: Option<&Value>, depth: usize) -> Option<String> {
    let val = value?;
    if depth > 3 {
        return None;
    }

    match val {
        Value::String(s) => to_safe_media_url(s),
        Value::Array(items) => {
            for entry in items {
                if let Some(found) = first_url(Some(entry), depth + 1) {
                    return Some(found);
                }
            }
            None
        }
        Value::Object(map) => {
            for key in ["urlList", "UrlList", "playAddr", "PlayAddr", "url", "Url", "src"] {
                if let Some(child) = map.get(key) {
                    if let Some(found) = first_url(Some(child), depth + 1) {
                        return Some(found);
                    }
                }
            }
            None
        }
        _ => None,
    }
}

fn prefer_jpeg(list: Option<&Value>) -> Option<String> {
    let items = list.and_then(Value::as_array)?;
    let urls: Vec<String> = items
        .iter()
        .filter_map(|v| v.as_str().and_then(to_safe_media_url))
        .collect();

    urls.iter()
        .find(|u| JPEG_URL_RE.is_match(u))
        .or_else(|| urls.iter().find(|u| PNG_URL_RE.is_match(u)))
        .or_else(|| urls.first())
        .cloned()
}

pub fn find_live(node: &Value, depth: usize) -> Option<String> {
    if depth > 4 {
        return None;
    }
    let map = node.as_object()?;
    const SKIP: [&str; 6] = [
        "imageURL",
        "displayImage",
        "ownerWatermarkImage",
        "thumbnail",
        "imageWidth",
        "imageHeight",
    ];

    for (key, value) in map {
        if SKIP.contains(&key.as_str()) {
            continue;
        }
        if LIVE_KEY_RE.is_match(key) {
            if let Some(found) = first_url(Some(value), 0) {
                return Some(found);
            }
        }
        if value.is_object() {
            if let Some(nested) = find_live(value, depth + 1) {
                return Some(nested);
            }
        }
    }
    None
}

pub fn is_hevc(codec: &str) -> bool {
    HEVC_RE.is_match(codec)
}

fn parse_gear_resolution(gear: &str) -> Option<(i64, i64)> {
    let lower = gear.to_ascii_lowercase();
    for (short, long) in [
        (2160, 3840),
        (1440, 2560),
        (1080, 1920),
        (720, 1280),
        (540, 960),
        (480, 854),
        (360, 640),
    ] {
        if lower.contains(&short.to_string()) {
            return Some((short, long));
        }
    }
    None
}

/// Orders video variants: highest resolution first, H.264 before HEVC at equal resolution,
/// then highest bitrate and largest file size.
pub fn video_qualities(video: &Value) -> Vec<VideoQualityRaw> {
    let mut out: Vec<VideoQualityRaw> = Vec::new();
    let fallback_w = num(video.get("width"));
    let fallback_h = num(video.get("height"));

    let mut push = |url: Option<String>,
                    width: i64,
                    height: i64,
                    bitrate: i64,
                    codec: String,
                    size: i64| {
        if let Some(raw_url) = url {
            if let Some(safe) = to_safe_media_url(&raw_url) {
                if !out.iter().any(|item| item.url == safe) {
                    out.push(VideoQualityRaw {
                        url: safe,
                        width,
                        height,
                        bitrate,
                        codec,
                        size,
                    });
                }
            }
        }
    };

    if let Some(bitrate_info) = video.get("bitrateInfo").and_then(Value::as_array) {
        for entry in bitrate_info {
            let play_addr = entry
                .get("PlayAddr")
                .or_else(|| entry.get("playAddr"))
                .unwrap_or(&Value::Null);
            let mut width = num(play_addr.get("Width").or_else(|| play_addr.get("width")));
            let mut height = num(play_addr.get("Height").or_else(|| play_addr.get("height")));
            if width <= 0 || height <= 0 {
                let gear = entry
                    .get("GearName")
                    .or_else(|| entry.get("gearName"))
                    .and_then(Value::as_str)
                    .unwrap_or("");
                if let Some((short, long)) = parse_gear_resolution(gear) {
                    if fallback_w > fallback_h && fallback_w > 0 {
                        width = long;
                        height = short;
                    } else {
                        width = short;
                        height = long;
                    }
                } else if fallback_w > 0 && fallback_h > 0 {
                    width = fallback_w;
                    height = fallback_h;
                }
            }
            let bitrate = num(entry.get("Bitrate").or_else(|| entry.get("bitrate")));
            let codec = entry
                .get("CodecType")
                .or_else(|| entry.get("codecType"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let size = num(play_addr
                .get("DataSize")
                .or_else(|| play_addr.get("dataSize")));
            push(first_url(Some(play_addr), 0), width, height, bitrate, codec, size);
        }
    }

    let play_addr_size = video
        .get("playAddr")
        .and_then(Value::as_object)
        .and_then(|obj| obj.get("DataSize"));
    let fallback_url =
        first_url(video.get("playAddr"), 0).or_else(|| first_url(video.get("downloadAddr"), 0));
    push(
        fallback_url,
        fallback_w,
        fallback_h,
        num(video.get("bitrate")),
        String::new(),
        num(play_addr_size),
    );

    out.sort_by(|a, b| {
        let side_a = a.width.min(a.height);
        let side_b = b.width.min(b.height);
        let area_a = a.width.saturating_mul(a.height);
        let area_b = b.width.saturating_mul(b.height);
        side_b
            .cmp(&side_a)
            .then_with(|| area_b.cmp(&area_a))
            .then_with(|| is_hevc(&a.codec).cmp(&is_hevc(&b.codec)))
            .then_with(|| b.bitrate.cmp(&a.bitrate))
            .then_with(|| b.size.cmp(&a.size))
    });

    out
}

fn slug(value: &str) -> String {
    let input = if value.is_empty() { "x" } else { value };
    let cleaned = SLUG_CLEAN_RE.replace_all(input, "_");
    let trimmed = cleaned.trim_start_matches(['.', '-']);
    let truncated: String = trimmed.chars().take(40).collect();
    if truncated.is_empty() {
        "x".to_string()
    } else {
        truncated
    }
}

fn wrap_media(url: &str, name: &str, cookie: &str) -> Option<(String, String)> {
    let token = encode_token(&MediaToken {
        u: url.to_string(),
        c: cookie.to_string(),
    })
    .ok()?;
    let dl = format!("/api/dl?t={token}&n={}", encode_query_component(name));
    let src = format!("{dl}&inline=1");
    Some((dl, src))
}

fn wrapped_obj(url: &str, name: &str, cookie: &str) -> Option<Value> {
    let (dl, src) = wrap_media(url, name, cookie)?;
    Some(json!({ "dl": dl, "src": src }))
}

fn asset_obj(raw_url: Option<&str>, name: &str, cookie: &str) -> Value {
    raw_url
        .and_then(to_safe_media_url)
        .and_then(|safe| wrapped_obj(&safe, name, cookie))
        .unwrap_or(Value::Null)
}

pub fn normalize_ssr_item(item: &Value, cookie: &str, page_url: &str) -> Value {
    let author_map: Map<String, Value> = match item.get("author") {
        Some(Value::String(s)) => {
            let mut m = Map::new();
            m.insert("uniqueId".to_string(), Value::String(s.clone()));
            m
        }
        Some(Value::Object(m)) => m.clone(),
        _ => Map::new(),
    };

    let stats_primary = item
        .get("statsV2")
        .or_else(|| item.get("stats"))
        .unwrap_or(&Value::Null);
    let stats_fallback = item.get("stats").unwrap_or(&Value::Null);
    let item_id = value_to_id_string(item.get("id"));
    let unique_id = author_map
        .get("uniqueId")
        .and_then(Value::as_str)
        .unwrap_or("");
    let base = format!("tiktok_{}_{}", slug(unique_id), item_id);

    let mut images: Vec<Value> = Vec::new();
    if let Some(raw_images) = item
        .get("imagePost")
        .and_then(|p| p.get("images"))
        .and_then(Value::as_array)
    {
        for (index, im) in raw_images.iter().enumerate() {
            let img_url = prefer_jpeg(im.get("imageURL").and_then(|u| u.get("urlList")));
            let name = format!("{base}_{:02}", index + 1);
            let Some(safe_url) = img_url else { continue };
            let Some((dl, src)) = wrap_media(&safe_url, &name, cookie) else {
                continue;
            };
            let live_asset = find_live(im, 0)
                .and_then(|live_url| wrapped_obj(&live_url, &format!("{name}_live"), cookie))
                .unwrap_or(Value::Null);

            images.push(json!({
                "index": index,
                "width": num(im.get("imageWidth")),
                "height": num(im.get("imageHeight")),
                "dl": dl,
                "src": src,
                "live": live_asset,
            }));
        }
    }

    let video_obj = item.get("video").unwrap_or(&Value::Null);
    let qualities: Vec<Value> = video_qualities(video_obj)
        .into_iter()
        .filter_map(|q| {
            let hevc = is_hevc(&q.codec);
            let side = q.width.min(q.height);
            let res_tag = if side > 0 {
                format!("{side}p")
            } else {
                "hdp".to_string()
            };
            let suffix = if hevc {
                format!("{res_tag}_hevc")
            } else {
                res_tag
            };
            let (dl, src) = wrap_media(&q.url, &format!("{base}_{suffix}"), cookie)?;
            Some(json!({
                "width": q.width,
                "height": q.height,
                "bitrate": q.bitrate,
                "codec": q.codec,
                "size": q.size,
                "hevc": hevc,
                "dl": dl,
                "src": src,
            }))
        })
        .collect();

    let music_obj = item.get("music").unwrap_or(&Value::Null);
    let music = first_url(music_obj.get("playUrl"), 0)
        .and_then(|music_url| wrap_media(&music_url, &format!("{base}_music"), cookie))
        .map(|(dl, src)| {
            let cover_url = as_non_empty_str(music_obj.get("coverLarge"))
                .or_else(|| as_non_empty_str(music_obj.get("coverMedium")))
                .or_else(|| as_non_empty_str(music_obj.get("coverThumb")));
            json!({
                "title": as_non_empty_str(music_obj.get("title")).unwrap_or("Original sound"),
                "author": as_non_empty_str(music_obj.get("authorName")).unwrap_or(""),
                "duration": num(music_obj.get("duration")),
                "original": music_obj.get("original").and_then(Value::as_bool).unwrap_or(false),
                "cover": asset_obj(cover_url, &format!("{base}_music_cover"), cookie),
                "dl": dl,
                "src": src,
            })
        })
        .unwrap_or(Value::Null);

    let caption = as_non_empty_str(item.get("desc"))
        .or_else(|| as_non_empty_str(item.get("imagePost").and_then(|p| p.get("title"))))
        .unwrap_or("");
    let caption = with_line_breaks(item, caption);

    let author_avatar_url = as_non_empty_str(author_map.get("avatarLarger"))
        .or_else(|| as_non_empty_str(author_map.get("avatarMedium")))
        .or_else(|| as_non_empty_str(author_map.get("avatarThumb")));

    let author_name = as_non_empty_str(author_map.get("nickname")).unwrap_or(unique_id);

    let cover_url = as_non_empty_str(video_obj.get("originCover"))
        .or_else(|| as_non_empty_str(video_obj.get("cover")))
        .or_else(|| as_non_empty_str(video_obj.get("dynamicCover")));

    // TikTok's own "save video" file is the one carrying the watermark. Its size is not stated.
    let watermarked = first_url(video_obj.get("downloadAddr"), 0)
        .filter(|_| video_obj.get("playAddr").is_some())
        .and_then(|raw| to_safe_media_url(&raw))
        // some posts repeat a playback file here, and that one carries no watermark
        .filter(|safe| !video_qualities(video_obj).iter().any(|q| &q.url == safe))
        .and_then(|safe| wrap_media(&safe, &format!("{base}_watermark"), cookie))
        .map(|(dl, src)| json!({ "width": 0, "height": 0, "size": 0, "dl": dl, "src": src }))
        .unwrap_or(Value::Null);

    let video_field = if images.is_empty() {
        qualities.first().map(|first| {
            json!({
                "wm": watermarked,
                "width": first["width"],
                "height": first["height"],
                "duration": num(video_obj.get("duration")),
                "dl": first["dl"],
                "src": first["src"],
                "qualities": qualities,
            })
        })
    } else {
        None
    }
    .unwrap_or(Value::Null);

    json!({
        "id": item_id,
        "type": if !images.is_empty() { "photo" } else { "video" },
        "url": page_url,
        "desc": caption,
        "created": num(item.get("createTime")),
        "author": {
            "id": unique_id,
            "name": author_name,
            "verified": author_map.get("verified").and_then(Value::as_bool).unwrap_or(false),
            "avatar": asset_obj(author_avatar_url, &format!("{base}_avatar"), cookie),
        },
        "stats": {
            "plays": num(stats_primary.get("playCount").or_else(|| stats_fallback.get("playCount"))),
            "likes": num(stats_primary.get("diggCount").or_else(|| stats_fallback.get("diggCount"))),
            "comments": num(stats_primary.get("commentCount").or_else(|| stats_fallback.get("commentCount"))),
            "shares": num(stats_primary.get("shareCount").or_else(|| stats_fallback.get("shareCount"))),
            "saves": num(stats_primary.get("collectCount").or_else(|| stats_fallback.get("collectCount"))),
        },
        "music": music,
        "cover": asset_obj(cover_url, &format!("{base}_cover"), cookie),
        "video": video_field,
        "images": images,
    })
}

fn to_tikwm_absolute_safe(raw: Option<&Value>) -> Option<String> {
    let text = raw.and_then(Value::as_str)?.trim();
    if text.is_empty() {
        return None;
    }
    if text.starts_with('/') {
        to_safe_media_url(&format!("https://www.tikwm.com{text}"))
    } else {
        to_safe_media_url(text)
    }
}

/// The moving half of a Live Photo. The key differs between replies, and a post with a
/// single photo may carry it where a video would be, in `play`.
fn tikwm_motion(data: &Value, count: usize, index: usize) -> Option<&Value> {
    let listed = ["live_images", "live_photos", "videos"]
        .iter()
        .filter_map(|key| data.get(*key)?.get(index))
        .map(|item| item.get("play").or_else(|| item.get("url")).unwrap_or(item))
        .find(|item| item.as_str().is_some_and(|s| !s.is_empty()));
    listed.or_else(|| {
        let play = data.get("play").filter(|_| count == 1)?;
        let url = play.as_str()?.to_ascii_lowercase();
        let sound = url.contains("mime_type=audio")
            || url.contains(".mp3")
            || url.contains("ies-music")
            || data.get("music") == Some(play);
        (!sound && !url.is_empty()).then_some(play)
    })
}

fn lines_of<'a>(list: &'a Value, line: impl Fn(&'a Value) -> Option<&'a str>) -> String {
    let lines: Vec<&str> = list
        .as_array()
        .map(|list| list.iter().filter_map(line).collect())
        .unwrap_or_default();
    lines.join("\n").trim().to_string()
}

/// TikTok's page flattens `desc` onto one line; `contents` still has the lines apart.
fn with_line_breaks(item: &Value, flat: &str) -> String {
    let joined = lines_of(&item["contents"], |c| c["desc"].as_str());
    let bare = |s: &str| s.split_whitespace().collect::<String>();
    if joined.matches('\n').count() > flat.matches('\n').count() && bare(&joined) == bare(flat) {
        joined
    } else {
        flat.to_string()
    }
}

pub fn normalize_tikwm_data(data: &Value, page_url: &str) -> Value {
    let author = data.get("author").unwrap_or(&Value::Null);
    let music_info = data.get("music_info").unwrap_or(&Value::Null);
    let item_id = value_to_id_string(data.get("id").or_else(|| data.get("aweme_id")));
    let unique_id = as_non_empty_str(author.get("unique_id")).unwrap_or("");
    let base = format!("tiktok_{}_{}", slug(unique_id), item_id);

    let asset = |raw: Option<&Value>, name: &str| -> Value {
        to_tikwm_absolute_safe(raw)
            .and_then(|abs| wrapped_obj(&abs, name, ""))
            .unwrap_or(Value::Null)
    };

    let mut images: Vec<Value> = Vec::new();
    if let Some(raw_images) = data.get("images").and_then(Value::as_array) {
        for (index, raw) in raw_images.iter().enumerate() {
            let raw_url = raw.get("url").unwrap_or(raw);
            if let Some(abs) = to_tikwm_absolute_safe(Some(raw_url)) {
                let name = format!("{base}_{:02}", index + 1);
                if let Some((dl, src)) = wrap_media(&abs, &name, "") {
                    images.push(json!({
                        "index": index,
                        "width": 0,
                        "height": 0,
                        "dl": dl,
                        "src": src,
                        "live": to_tikwm_absolute_safe(tikwm_motion(data, raw_images.len(), index))
                            .and_then(|live| wrapped_obj(&live, &format!("{name}_live"), ""))
                            .unwrap_or(Value::Null),
                    }));
                }
            }
        }
    }

    let mut qualities: Vec<Value> = Vec::new();
    let mut push_quality =
        |abs_url: Option<String>, width: i64, height: i64, size: i64, suffix: &str| {
            let Some(abs) = abs_url else { return };
            let Some((dl, src)) = wrap_media(&abs, &format!("{base}_{suffix}"), "") else {
                return;
            };
            if qualities.iter().any(|q| q["dl"].as_str() == Some(dl.as_str())) {
                return;
            }
            qualities.push(json!({
                "width": width,
                "height": height,
                "bitrate": 0,
                "codec": "h264",
                "size": size,
                "hevc": false,
                "dl": dl,
                "src": src,
            }));
        };

    if images.is_empty() {
        let hd_url = to_tikwm_absolute_safe(data.get("hdplay"));
        let sd_url = to_tikwm_absolute_safe(data.get("play"));
        let raw_w = num(data.get("width"));
        let raw_h = num(data.get("height"));
        let hd_w = if raw_w >= 1080 { raw_w } else { 1080 };
        let hd_h = if raw_h >= 1920 { raw_h } else { 1920 };
        if hd_url.is_some() {
            push_quality(hd_url.clone(), hd_w, hd_h, num(data.get("hd_size")), "1080p");
        }
        if sd_url.is_some() && sd_url != hd_url {
            push_quality(sd_url, 720, 1280, num(data.get("size")), "720p");
        }
    }

    let music = to_tikwm_absolute_safe(music_info.get("play").or_else(|| data.get("music")))
        .and_then(|abs| wrap_media(&abs, &format!("{base}_music"), ""))
        .map(|(dl, src)| {
            json!({
                "title": as_non_empty_str(music_info.get("title")).unwrap_or("Original sound"),
                "author": as_non_empty_str(music_info.get("author")).unwrap_or(""),
                "duration": num(music_info.get("duration").or_else(|| data.get("duration"))),
                "original": music_info.get("original").and_then(Value::as_bool).unwrap_or(false),
                "cover": asset(music_info.get("cover"), &format!("{base}_music_cover")),
                "dl": dl,
                "src": src,
            })
        })
        .unwrap_or(Value::Null);

    let cover = asset(
        data.get("origin_cover")
            .or_else(|| data.get("cover"))
            .or_else(|| data.get("ai_dynamic_cover")),
        &format!("{base}_cover"),
    );

    let video_field = if images.is_empty() {
        qualities.first().map(|first| {
            json!({
                // only TikTok's own file counts as the watermarked copy
                "wm": null,
                "width": first["width"],
                "height": first["height"],
                "duration": num(data.get("duration")),
                "dl": first["dl"],
                "src": first["src"],
                "qualities": qualities,
            })
        })
    } else {
        None
    }
    .unwrap_or(Value::Null);

    json!({
        "id": item_id,
        "type": if !images.is_empty() { "photo" } else { "video" },
        "url": page_url,
        "desc": Some(lines_of(&data["content_desc"], Value::as_str))
            .filter(|lines| !lines.is_empty())
            .unwrap_or_else(|| as_non_empty_str(data.get("title")).unwrap_or("").to_string()),
        "created": num(data.get("create_time")),
        "author": {
            "id": unique_id,
            "name": as_non_empty_str(author.get("nickname")).unwrap_or(unique_id),
            "verified": false,
            "avatar": asset(author.get("avatar"), &format!("{base}_avatar")),
        },
        "stats": {
            "plays": num(data.get("play_count")),
            "likes": num(data.get("digg_count")),
            "comments": num(data.get("comment_count")),
            "shares": num(data.get("share_count")),
            "saves": num(data.get("collect_count")),
        },
        "music": music,
        "cover": cover,
        "video": video_field,
        "images": images,
    })
}

pub fn extract_ssr_detail(html: &str) -> Result<SsrDetail, serde_json::Error> {
    if let Some(caps) = UNIVERSAL_RE.captures(html) {
        if let Some(raw_json) = caps.get(1).map(|m| m.as_str()) {
            let data: Value = serde_json::from_str(raw_json)?;
            let scope = data.get("__DEFAULT_SCOPE__");
            let detail = scope.and_then(|s| {
                s.get("webapp.video-detail")
                    .or_else(|| s.get("webapp.photo-detail"))
            });
            let item = detail
                .and_then(|d| d.get("itemInfo"))
                .and_then(|i| i.get("itemStruct"))
                .filter(|v| v.is_object())
                .cloned();
            let status_code = detail
                .and_then(|d| d.get("statusCode"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            return Ok(SsrDetail {
                found: true,
                item,
                status_code,
            });
        }
    }

    if let Some(caps) = SIGI_RE.captures(html) {
        if let Some(raw_json) = caps.get(1).map(|m| m.as_str()) {
            let data: Value = serde_json::from_str(raw_json)?;
            if let Some(item_module) = data.get("ItemModule").and_then(Value::as_object) {
                for entry in item_module.values() {
                    if entry.is_object() && entry.get("id").is_some() {
                        return Ok(SsrDetail {
                            found: true,
                            item: Some(entry.clone()),
                            status_code: 0,
                        });
                    }
                }
            }
        }
    }

    Ok(SsrDetail {
        found: false,
        item: None,
        status_code: 0,
    })
}

async fn fetch_tikwm_fallback(
    client: &reqwest::Client,
    target_url: &str,
    deadline: Instant,
) -> Option<Value> {
    let endpoint = format!(
        "https://www.tikwm.com/api/?url={}&hd=1",
        encode_query_component(target_url)
    );
    let rate_limit_delay = Duration::from_millis(TIKWM_RATE_LIMIT_DELAY_MS);

    for attempt in 0..2 {
        let now = Instant::now();
        if deadline <= now {
            return None;
        }
        let remaining = deadline.duration_since(now);
        if remaining < Duration::from_millis(1_500) {
            return None;
        }

        let req_fut = client
            .get(&endpoint)
            .header(USER_AGENT, UA)
            .header(reqwest::header::ACCEPT, "application/json")
            .send();

        let response = match tokio::time::timeout(remaining, req_fut).await {
            Ok(Ok(res)) => res,
            _ => return None,
        };

        if response.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
            drop(response);
            let left = deadline.saturating_duration_since(Instant::now());
            if attempt == 0 && left > rate_limit_delay + Duration::from_secs(2) {
                tokio::time::sleep(rate_limit_delay).await;
                continue;
            }
            return None;
        }

        if !response.status().is_success() {
            return None;
        }

        let remaining_body = deadline.saturating_duration_since(Instant::now());
        let raw_body = match tokio::time::timeout(remaining_body, response.text()).await {
            Ok(Ok(text)) => text,
            _ => return None,
        };
        let json: Value = match serde_json::from_str(&raw_body) {
            Ok(parsed) => parsed,
            Err(_) => return None,
        };

        let code = json.get("code").and_then(Value::as_i64);
        let data = json.get("data").filter(|d| d.is_object());
        if code != Some(0) || data.is_none() {
            let msg = json.get("msg").and_then(Value::as_str).unwrap_or("");
            let is_rate_limited = code == Some(-1) && TIKWM_RATE_LIMIT_RE.is_match(msg);
            let left = deadline.saturating_duration_since(Instant::now());
            if is_rate_limited && attempt == 0 && left > rate_limit_delay + Duration::from_secs(2) {
                tokio::time::sleep(rate_limit_delay).await;
                continue;
            }
            return None;
        }

        let normalized = normalize_tikwm_data(data.unwrap(), target_url);
        let has_id = normalized
            .get("id")
            .and_then(Value::as_str)
            .map(|s| !s.is_empty())
            .unwrap_or(false);
        let has_media = !normalized["video"].is_null()
            || normalized["images"]
                .as_array()
                .map(|arr| !arr.is_empty())
                .unwrap_or(false);
        if has_id && has_media {
            return Some(normalized);
        }
        return None;
    }

    None
}

const HEDGE_DELAY_MS: u64 = 1_200;
const LIVE_WAIT_MS: u64 = 10_000;
const HD_UPGRADE_WAIT_MS: u64 = 700;
const PRIMARY_HD_WAIT_MS: u64 = 2_000;

pub fn max_video_short_side(info: &Value) -> i64 {
    info.get("video")
        .and_then(|v| v.get("qualities"))
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .map(|q| num(q.get("width")).min(num(q.get("height"))))
                .max()
                .unwrap_or(0)
        })
        .unwrap_or(0)
}

/// Promotes higher-resolution streams from `hd_source` (e.g. 1080p `hdplay`) to the top of
/// `base["video"]["qualities"]` so both preview (`src`) and download (`dl`) use Full HD.
/// TikTok's page usually lists a Live Photo as a plain still; the motion comes from the other source.
fn merge_live(base: &mut Value, other: &Value) {
    let Some(theirs) = other["images"].as_array() else {
        return;
    };
    let Some(ours) = base.get_mut("images").and_then(Value::as_array_mut) else {
        return;
    };
    for image in ours.iter_mut().filter(|i| i["live"].is_null()) {
        let same = theirs.iter().find(|o| o["index"] == image["index"]);
        if let Some(live) = same.map(|o| &o["live"]).filter(|l| !l.is_null()) {
            image["live"] = live.clone();
        }
    }
}

fn is_still_photo_post(value: &Value) -> bool {
    value["images"]
        .as_array()
        .is_some_and(|list| !list.is_empty() && list.iter().all(|i| i["live"].is_null()))
}

pub fn merge_hd_qualities(mut base: Value, hd_source: Value) -> Value {
    let breaks = |v: &Value| v["desc"].as_str().map_or(0, |d| d.matches('\n').count());
    if breaks(&hd_source) > breaks(&base) {
        base["desc"] = hd_source["desc"].clone();
    }
    if base.get("type").and_then(Value::as_str) != Some("video") {
        merge_live(&mut base, &hd_source);
        return base;
    }

    let base_max = max_video_short_side(&base);
    let hd_list = hd_source
        .get("video")
        .and_then(|v| v.get("qualities"))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let upgrades: Vec<Value> = hd_list
        .into_iter()
        .filter(|q| num(q.get("width")).min(num(q.get("height"))) > base_max)
        .collect();

    // the watermarked copy only ever comes from TikTok's page, which may be either side here
    if base["video"]["wm"].is_null() && !hd_source["video"]["wm"].is_null() {
        base["video"]["wm"] = hd_source["video"]["wm"].clone();
    }

    if upgrades.is_empty() {
        return base;
    }

    if let Some(video_obj) = base.get_mut("video").and_then(Value::as_object_mut) {
        let existing = video_obj
            .get("qualities")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();

        let mut merged: Vec<Value> = Vec::with_capacity(upgrades.len() + existing.len());
        for q in upgrades.into_iter().chain(existing.into_iter()) {
            let dl = q.get("dl").and_then(Value::as_str);
            if !merged.iter().any(|m| m.get("dl").and_then(Value::as_str) == dl) {
                merged.push(q);
            }
        }

        if let Some(top) = merged.first().cloned() {
            video_obj.insert("width".to_string(), top["width"].clone());
            video_obj.insert("height".to_string(), top["height"].clone());
            video_obj.insert("dl".to_string(), top["dl"].clone());
            video_obj.insert("src".to_string(), top["src"].clone());
        }
        video_obj.insert("qualities".to_string(), Value::Array(merged));
    }

    if base.get("cover").map(Value::is_null).unwrap_or(true) {
        if let Some(cover) = hd_source.get("cover").filter(|c| !c.is_null()) {
            base["cover"] = cover.clone();
        }
    }

    base
}

async fn scrape_primary_ssr(
    client: &reqwest::Client,
    parsed_url: &Url,
    primary_timeout: Duration,
) -> (Option<Url>, Result<Value, ApiError>) {
    let mut headers = HeaderMap::new();
    headers.insert(USER_AGENT, HeaderValue::from_static(UA));
    headers.insert(
        HeaderName::from_static("accept-language"),
        HeaderValue::from_static("en-US,en;q=0.9"),
    );
    headers.insert(
        reqwest::header::ACCEPT,
        HeaderValue::from_static("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"),
    );

    let scrape_fut = async {
        let followed = fetch_follow(client, parsed_url.as_str(), &headers, is_page_host).await?;
        let final_url = followed.url;
        let jar = followed.cookies;
        let html = read_text_with_limit(followed.response, MAX_HTML_BYTES).await?;
        Ok::<(Url, BTreeMap<String, String>, String), ApiError>((final_url, jar, html))
    };

    let (final_url, cookies, html) = match tokio::time::timeout(primary_timeout, scrape_fut).await {
        Ok(Ok(data)) => data,
        Ok(Err(err)) => return (None, Err(err)),
        Err(_) => {
            return (
                None,
                Err(ApiError::new(
                    StatusCode::GATEWAY_TIMEOUT,
                    "upstream_timeout",
                    "TikTok did not respond in time.",
                )),
            );
        }
    };

    let canonical_url = if POST_PATH_RE.is_match(final_url.path()) {
        format!("{}{}", final_url.origin().ascii_serialization(), final_url.path())
    } else {
        parsed_url.to_string()
    };

    let result = match extract_ssr_detail(&html) {
        Ok(detail) if detail.found && detail.item.is_some() => {
            let mut cookie = cookies
                .iter()
                .map(|(k, v)| format!("{k}={v}"))
                .collect::<Vec<_>>()
                .join("; ");
            if cookie.len() > 1800 {
                cookie.truncate(1800);
                if let Some(idx) = cookie.rfind(';') {
                    cookie.truncate(idx);
                }
            }
            let normalized =
                normalize_ssr_item(detail.item.as_ref().unwrap(), &cookie, &canonical_url);
            let has_id = normalized
                .get("id")
                .and_then(Value::as_str)
                .map(|s| !s.is_empty())
                .unwrap_or(false);
            let has_media = !normalized["video"].is_null()
                || normalized["images"]
                    .as_array()
                    .map(|arr| !arr.is_empty())
                    .unwrap_or(false);
            if has_id && has_media {
                Ok(normalized)
            } else {
                Err(ApiError::new(
                    StatusCode::BAD_GATEWAY,
                    "parse_failed",
                    "Could not find playable media for this post.",
                ))
            }
        }
        Ok(detail) if detail.found && detail.status_code != 0 => Err(ApiError::new(
            StatusCode::NOT_FOUND,
            "not_found",
            "This post was not found, is private, or has been removed.",
        )),
        Ok(detail) if detail.found => Err(ApiError::new(
            StatusCode::BAD_GATEWAY,
            "parse_failed",
            "Could not find video details on the page.",
        )),
        Ok(_) => Err(ApiError::new(
            StatusCode::BAD_GATEWAY,
            "blocked",
            "TikTok blocked this request or the page structure changed.",
        )),
        Err(_) => Err(ApiError::new(
            StatusCode::BAD_GATEWAY,
            "parse_failed",
            "Could not read the TikTok page data.",
        )),
    };

    (Some(final_url), result)
}

pub async fn get_info(
    client: &reqwest::Client,
    input: &str,
    timeout: Duration,
    cache: Option<&InfoCache>,
    bypass_cache: bool,
) -> Result<Bytes, ApiError> {
    let raw = input.trim();
    if raw.is_empty() || raw.len() > MAX_URL_LENGTH {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "invalid_url",
            "Please enter a valid link.",
        ));
    }

    let candidate = if !SCHEME_RE.is_match(raw) && BARE_TIKTOK_RE.is_match(raw) {
        format!("https://{raw}")
    } else {
        raw.to_string()
    };

    let mut parsed_url = Url::parse(&candidate).map_err(|_| {
        ApiError::new(
            StatusCode::BAD_REQUEST,
            "invalid_url",
            "Please enter a valid link.",
        )
    })?;

    let host_domain = match parsed_url.host() {
        Some(Host::Domain(d)) => d.to_string(),
        _ => String::new(),
    };

    let scheme_ok = parsed_url.scheme() == "https" || parsed_url.scheme() == "http";
    let port_ok = matches!(parsed_url.port(), None | Some(443) | Some(80));

    if !scheme_ok
        || !parsed_url.username().is_empty()
        || parsed_url.password().is_some()
        || !port_ok
        || !is_page_host(&host_domain)
    {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "invalid_url",
            "That does not look like a TikTok link.",
        ));
    }

    let _ = parsed_url.set_scheme("https");
    let _ = parsed_url.set_port(None);

    let cache_key = parsed_url.to_string();
    if !bypass_cache {
        if let Some(hit) = cache.and_then(|c| c.get(&cache_key)) {
            return Ok(hit);
        }
    }

    let total_budget = timeout.max(Duration::from_secs(4));
    let deadline = Instant::now() + total_budget;
    let primary_timeout = Duration::from_millis(
        ((total_budget.as_millis() as f64) * 0.45).clamp(2_000.0, 5_500.0) as u64,
    );

    // Hedged concurrent race with HD promotion:
    // Start primary TikTok SSR immediately and wake tikwm (hd=1) after 120ms (or immediately on
    // primary error / sub-1080p result) so we deliver both minimum latency and maximum HD quality.
    let wake_fallback = Arc::new(Notify::new());
    let wake_for_primary = wake_fallback.clone();
    let wake_for_hd = wake_fallback.clone();
    let client_primary = client.clone();
    let parsed_for_primary = parsed_url.clone();

    let mut primary_fut = Box::pin(async move {
        let out = scrape_primary_ssr(&client_primary, &parsed_for_primary, primary_timeout).await;
        if out.1.is_err() {
            wake_for_primary.notify_one();
        }
        out
    });

    let client_fallback = client.clone();
    let url_for_fallback = cache_key.clone();
    let mut fallback_fut = Box::pin(async move {
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_millis(HEDGE_DELAY_MS)) => {}
            _ = wake_fallback.notified() => {}
        }
        fetch_tikwm_fallback(&client_fallback, &url_for_fallback, deadline).await
    });

    let mut primary_error: Option<ApiError> = None;
    let mut primary_done = false;
    let mut fallback_done = false;

    // Serialise once; the response and both cache keys share the same buffer.
    let store_cache = |value: &Value, resolved_url: Option<&Url>| -> Bytes {
        let body = Bytes::from(value.to_string());
        if let Some(c) = cache {
            c.insert(cache_key.clone(), body.clone());
            if let Some(u) = resolved_url {
                if POST_PATH_RE.is_match(u.path()) {
                    let canonical = format!("{}{}", u.origin().ascii_serialization(), u.path());
                    if canonical != cache_key {
                        c.insert(canonical, body.clone());
                    }
                }
            }
        }
        body
    };

    loop {
        tokio::select! {
            (resolved_url, res) = &mut primary_fut, if !primary_done => {
                primary_done = true;
                match res {
                    Ok(mut value) => {
                        let is_video = value.get("type").and_then(Value::as_str) == Some("video");
                        // TikTok SSR already provides official 720p/1080p/4K bitrateInfo; only check fallback if below 720p.
                        if is_video && max_video_short_side(&value) < 720 && !fallback_done {
                            wake_for_hd.notify_one();
                            let wait_budget = Duration::from_millis(HD_UPGRADE_WAIT_MS)
                                .min(deadline.saturating_duration_since(Instant::now()));
                            if wait_budget > Duration::from_millis(100) {
                                if let Ok(Some(fb_value)) = tokio::time::timeout(wait_budget, &mut fallback_fut).await {
                                    value = merge_hd_qualities(value, fb_value);
                                }
                            }
                        }
                        // a photo post with no motion here may still be a Live Photo
                        // until the other source has answered, "no motion" is only a guess
                        let mut unsure = is_still_photo_post(&value);
                        if unsure && !fallback_done {
                            wake_for_hd.notify_one();
                            let wait_budget = Duration::from_millis(LIVE_WAIT_MS)
                                .min(deadline.saturating_duration_since(Instant::now()));
                            if let Ok(Some(fb_value)) = tokio::time::timeout(wait_budget, &mut fallback_fut).await {
                                value = merge_hd_qualities(value, fb_value);
                                unsure = false;
                            }
                        }
                        // never keep a guess: the next try may get the motion
                        if unsure {
                            return Ok(Bytes::from(value.to_string()));
                        }
                        return Ok(store_cache(&value, resolved_url.as_ref()));
                    }
                    Err(err) => {
                        if err.status == StatusCode::BAD_REQUEST {
                            return Err(err);
                        }
                        primary_error = Some(err);
                        if fallback_done {
                            break;
                        }
                    }
                }
            }
            fallback_res = &mut fallback_fut, if !fallback_done => {
                fallback_done = true;
                if let Some(mut value) = fallback_res {
                    let is_video = value.get("type").and_then(Value::as_str) == Some("video");
                    // Wait for TikTok's page too: it may be sharper, and only it has the watermarked copy.
                    if is_video && !primary_done {
                        let wait_budget = Duration::from_millis(PRIMARY_HD_WAIT_MS)
                            .min(deadline.saturating_duration_since(Instant::now()));
                        if wait_budget > Duration::from_millis(100) {
                            if let Ok((resolved_url, Ok(primary_val))) =
                                tokio::time::timeout(wait_budget, &mut primary_fut).await
                            {
                                value = merge_hd_qualities(primary_val, value);
                                return Ok(store_cache(&value, resolved_url.as_ref()));
                            }
                        }
                    }
                    return Ok(store_cache(&value, None));
                }
                if primary_done {
                    break;
                }
            }
        }
    }

    Err(primary_error.unwrap_or_else(|| {
        ApiError::new(
            StatusCode::BAD_GATEWAY,
            "blocked",
            "Could not fetch this TikTok post. Check that it is public.",
        )
    }))
}
