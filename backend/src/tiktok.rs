use std::collections::BTreeMap;
use std::sync::LazyLock;
use std::time::{Duration, Instant};

use tokio::sync::Notify;

use axum::http::StatusCode;
use bytes::Bytes;
use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use regex::Regex;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, COOKIE, LOCATION, SET_COOKIE, USER_AGENT};
use serde_json::{json, Map, Value};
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
    follow(client, initial_url, base_headers, host_ok, || ()).await
}

/// `fetch_follow` that also reports when a redirect led to a photo post.
async fn follow<F>(
    client: &reqwest::Client,
    initial_url: &str,
    base_headers: &HeaderMap,
    host_ok: F,
    on_photo: impl Fn(),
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
                // don't download a photo page that arrives empty; open its /video/ twin
                current_url = match video_twin(&next_url) {
                    Some(twin) => {
                        on_photo();
                        twin
                    }
                    None => next_url,
                };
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

/// The moving half of each Live Photo, read from tikwm's reply. This is the only thing
/// tikwm is used for: TikTok's public page lists a Live Photo as a plain still.
/// A post with a single photo may carry the motion in `play`, where a video would be.
pub fn live_motion(data: &Value, count: usize) -> Vec<Option<String>> {
    (0..count)
        .map(|index| {
            let listed = ["live_images", "live_photos", "videos"]
                .iter()
                .filter_map(|key| data.get(*key)?.get(index))
                .map(|item| item.get("play").or_else(|| item.get("url")).unwrap_or(item))
                .find_map(|item| item.as_str().filter(|s| !s.is_empty()));
            let single = || {
                let play = data.get("play").filter(|_| count == 1)?.as_str()?;
                let lower = play.to_ascii_lowercase();
                let sound = lower.contains("mime_type=audio")
                    || lower.contains(".mp3")
                    || lower.contains("ies-music")
                    || data.get("music").and_then(Value::as_str) == Some(play);
                (!sound).then_some(play)
            };
            listed.or_else(single).and_then(to_safe_media_url)
        })
        .collect()
}

/// Puts the motion on the photos TikTok listed, matched by their position in the post.
pub fn add_live_motion(info: &mut Value, data: &Value) {
    let base = format!(
        "tiktok_{}_{}",
        slug(info["author"]["id"].as_str().unwrap_or("")),
        info["id"].as_str().unwrap_or("")
    );
    let Some(images) = info.get_mut("images").and_then(Value::as_array_mut) else {
        return;
    };
    // positions count every photo in the post, including any TikTok's page gave no file for
    let count = images
        .iter()
        .map(|i| num(i.get("index")) as usize + 1)
        .max()
        .unwrap_or(0);
    let motion = live_motion(data, count);
    for image in images.iter_mut().filter(|i| i["live"].is_null()) {
        let index = num(image.get("index")) as usize;
        if let Some(Some(url)) = motion.get(index) {
            let name = format!("{base}_{:02}_live", index + 1);
            if let Some(live) = wrapped_obj(url, &name, "") {
                image["live"] = live;
            }
        }
    }
}

/// `None` means tikwm did not answer, so "no motion" is not yet known.
async fn fetch_live_reply(client: &reqwest::Client, post_url: &str, deadline: Instant) -> Option<Value> {
    let endpoint = format!("https://www.tikwm.com/api/?url={}&hd=1", encode_query_component(post_url));
    for attempt in 0..2 {
        let left = deadline.saturating_duration_since(Instant::now());
        if left < Duration::from_millis(1_500) {
            break;
        }
        let ask = async {
            let response = client
                .get(&endpoint)
                .header(USER_AGENT, UA)
                .header(reqwest::header::ACCEPT, "application/json")
                .send()
                .await
                .ok()?;
            serde_json::from_str::<Value>(&response.text().await.ok()?).ok()
        };
        if let Ok(Some(mut reply)) = tokio::time::timeout(left, ask).await {
            if reply["code"].as_i64() == Some(0) && reply["data"].is_object() {
                return Some(reply["data"].take());
            }
        }
        if attempt == 0 {
            // its free tier allows about one request a second
            tokio::time::sleep(Duration::from_millis(1_150)).await;
        }
    }
    None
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

pub fn video_twin(url: &Url) -> Option<Url> {
    let path = url.path();
    if !path.contains("/photo/") || !url.host_str().is_some_and(is_page_host) {
        return None;
    }
    let mut twin = url.clone();
    twin.set_path(&path.replacen("/photo/", "/video/", 1));
    Some(twin)
}

async fn scrape_primary_ssr(
    client: &reqwest::Client,
    parsed_url: &Url,
    primary_timeout: Duration,
    photo_seen: &Notify,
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

    let photo = std::sync::atomic::AtomicBool::new(false);
    let on_photo = || {
        photo.store(true, std::sync::atomic::Ordering::Relaxed);
        photo_seen.notify_one();
    };
    let scrape_fut = async {
        // A photo post's own page arrives without the post; its /video/ address carries it.
        let start = match video_twin(parsed_url) {
            Some(twin) => {
                on_photo();
                twin
            }
            None => parsed_url.clone(),
        };
        let followed = follow(client, start.as_str(), &headers, is_page_host, on_photo).await?;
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

    // keep showing the address the post really has
    let canonical_url = if photo.load(std::sync::atomic::Ordering::Relaxed) {
        canonical_url.replacen("/video/", "/photo/", 1)
    } else {
        canonical_url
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

    // Only TikTok is asked. One more try covers a dropped or challenged first request.
    let deadline = Instant::now() + timeout.max(Duration::from_secs(4));
    let mut failure: Option<ApiError> = None;
    // Live motion is asked for as soon as the link turns out to be a photo post, so the two
    // waits overlap. Nothing is sent to tikwm for a video.
    let photo_seen = Notify::new();
    let until = deadline.min(Instant::now() + Duration::from_secs(8));
    let live = async {
        photo_seen.notified().await;
        fetch_live_reply(client, &cache_key, until).await
    };
    tokio::pin!(live);
    let mut answered: Option<Option<Value>> = None;

    for _ in 0..2 {
        let left = deadline.saturating_duration_since(Instant::now());
        if left < Duration::from_millis(1_500) {
            break;
        }
        let page = scrape_primary_ssr(client, &parsed_url, left.min(Duration::from_secs(9)), &photo_seen);
        tokio::pin!(page);
        let (resolved, result) = loop {
            tokio::select! {
                out = &mut page => break out,
                reply = &mut live, if answered.is_none() => answered = Some(reply),
            }
        };
        match result {
            Ok(mut value) => {
                // only a photo post with no motion yet goes to tikwm
                let still = value["images"]
                    .as_array()
                    .is_some_and(|l| !l.is_empty() && l.iter().all(|i| i["live"].is_null()));
                if still {
                    photo_seen.notify_one();
                    let reply = match answered.take() {
                        Some(reply) => reply,
                        None => (&mut live).await,
                    };
                    match reply {
                        Some(data) => add_live_motion(&mut value, &data),
                        // never keep a guess: the next try may get the motion
                        None => return Ok(Bytes::from(value.to_string())),
                    }
                }
                // Serialise once; the response and both cache keys share the same buffer.
                let body = Bytes::from(value.to_string());
                if let Some(c) = cache {
                    c.insert(cache_key.clone(), body.clone());
                    if let Some(u) = resolved.filter(|u| POST_PATH_RE.is_match(u.path())) {
                        let canonical = format!("{}{}", u.origin().ascii_serialization(), u.path());
                        if canonical != cache_key {
                            c.insert(canonical, body.clone());
                        }
                    }
                }
                return Ok(body);
            }
            Err(err) => {
                let fatal = matches!(err.status, StatusCode::BAD_REQUEST | StatusCode::NOT_FOUND);
                failure = Some(err);
                if fatal {
                    break;
                }
            }
        }
    }

    Err(failure.unwrap_or_else(|| {
        ApiError::new(
            StatusCode::BAD_GATEWAY,
            "blocked",
            "Could not fetch this TikTok post. Check that it is public.",
        )
    }))
}
