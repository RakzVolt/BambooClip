use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use axum::body::Body;
use axum::extract::{Query, State};
use axum::http::{header, Extensions, HeaderMap, HeaderName, HeaderValue, Method, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use once_cell::sync::Lazy;
use regex::Regex;
use reqwest::header::{ACCEPT_ENCODING, COOKIE, RANGE, REFERER, USER_AGENT};
use serde_json::json;
use url::Url;

use bytes::Bytes;

use crate::cache::{parse_byte_range, InfoCache, MediaCache, MAX_CACHED_OBJECT_BYTES};
use crate::error::{json_response, ApiError};
use crate::models::MediaToken;
use crate::security::{
    extract_client_key, is_media_host, is_valid_range_header, map_safe_media_ext,
    sanitize_cookie_header, sanitize_filename_base, SlidingWindowLimiter,
};
use crate::tiktok::{fetch_follow, get_info, UA};
use crate::token::decode_token;

static PATH_EXT_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?i)\.([a-z0-9]{2,4})$").expect("valid path ext regex"));

static VERCEL_OG_IMAGE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)https://wittens\.vercel\.app/og-image\.png(?:\?v=\d+)?")
        .expect("valid vercel og-image regex")
});

static VERCEL_OG_SQUARE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)https://wittens\.vercel\.app/og-square\.png(?:\?v=\d+)?")
        .expect("valid vercel og-square regex")
});

static VERCEL_ROOT_URL_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?i)https://wittens\.vercel\.app/").expect("valid vercel root regex"));

pub struct AppState {
    pub version: String,
    pub is_prod: bool,
    pub client: reqwest::Client,
    pub info_cache: InfoCache,
    pub media_cache: MediaCache,
    pub upstream_timeout: Duration,
    pub download_connect_timeout: Duration,
    pub info_limiter: SlidingWindowLimiter,
    pub download_limiter: SlidingWindowLimiter,
    pub static_dir: Option<PathBuf>,
    pub index_html: Option<String>,
    pub app_url: Option<String>,
    pub prefetch: bool,
}

fn spawn_media_prefetch(state: Arc<AppState>, token: MediaToken) {
    if !state.prefetch || !state.media_cache.try_begin_prefetch(&token.u) {
        return;
    }

    tokio::spawn(async move {
        let url_key = token.u.clone();
        let mut upstream_headers = reqwest::header::HeaderMap::new();
        upstream_headers.insert(USER_AGENT, HeaderValue::from_static(UA));
        upstream_headers.insert(REFERER, HeaderValue::from_static("https://www.tiktok.com/"));
        upstream_headers.insert(ACCEPT_ENCODING, HeaderValue::from_static("identity"));

        let safe_cookie = sanitize_cookie_header(&token.c);
        if !safe_cookie.is_empty() {
            if let Ok(val) = HeaderValue::from_str(&safe_cookie) {
                upstream_headers.insert(COOKIE, val);
            }
        }

        let work = async {
            let followed =
                fetch_follow(&state.client, &token.u, &upstream_headers, is_media_host).await.ok()?;
            let mut up = followed.response;
            if up.status() != reqwest::StatusCode::OK {
                return None;
            }

            if let Some(cl) = up.content_length() {
                if cl as usize > MAX_CACHED_OBJECT_BYTES {
                    return None;
                }
            }

            let raw_ct = up
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("application/octet-stream")
                .split(';')
                .next()
                .unwrap_or("application/octet-stream")
                .trim()
                .to_ascii_lowercase();

            let mapped_ext = map_safe_media_ext(&raw_ct)?;
            let mut buf = Vec::with_capacity(
                up.content_length()
                    .map(|n| (n as usize).min(MAX_CACHED_OBJECT_BYTES))
                    .unwrap_or(256 * 1024),
            );

            while let Some(chunk) = up.chunk().await.ok()? {
                if buf.len().saturating_add(chunk.len()) > MAX_CACHED_OBJECT_BYTES {
                    return None;
                }
                buf.extend_from_slice(&chunk);
            }

            if !buf.is_empty() {
                state.media_cache.insert(
                    url_key.clone(),
                    Bytes::from(buf),
                    raw_ct,
                    mapped_ext.to_string(),
                    true,
                );
            }
            Some(())
        };

        let _ = tokio::time::timeout(Duration::from_secs(12), work).await;
        state.media_cache.finish_prefetch(&url_key);
    });
}

fn extract_token_from_dl_path(dl_path: &str) -> Option<MediaToken> {
    let query_str = dl_path.split_once('?')?.1;
    for pair in query_str.split('&') {
        if let Some(val) = pair.strip_prefix("t=") {
            return decode_token(val).ok();
        }
    }
    None
}

pub async fn handle_health(State(state): State<Arc<AppState>>, method: Method) -> Response {
    if method != Method::GET && method != Method::HEAD {
        return ApiError::new(StatusCode::METHOD_NOT_ALLOWED, "method", "Use GET.")
            .with_header(header::ALLOW, HeaderValue::from_static("GET, HEAD"))
            .into_response_for_method(&method);
    }

    let body = json!({
        "ok": true,
        "version": state.version,
        "scraper": "tiktok",
        "runtime": "rust",
    });

    json_response(StatusCode::OK, &method, &body)
}

pub async fn handle_info(
    State(state): State<Arc<AppState>>,
    method: Method,
    headers: HeaderMap,
    extensions: Extensions,
    Query(query): Query<HashMap<String, String>>,
) -> Response {
    if method != Method::GET && method != Method::HEAD {
        return ApiError::new(StatusCode::METHOD_NOT_ALLOWED, "method", "Use GET.")
            .with_header(header::ALLOW, HeaderValue::from_static("GET, HEAD"))
            .into_response_for_method(&method);
    }

    let client_key = extract_client_key(&headers, &extensions);
    if !state.info_limiter.check(&client_key) {
        return ApiError::new(
            StatusCode::TOO_MANY_REQUESTS,
            "rate_exceeded",
            "Too many requests. Please wait a moment and try again.",
        )
        .into_response_for_method(&method);
    }

    let target_url = query.get("url").map(String::as_str).unwrap_or("");
    let bypass_cache = query
        .get("refresh")
        .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
        .unwrap_or(false);
    match get_info(
        &state.client,
        target_url,
        state.upstream_timeout,
        Some(&state.info_cache),
        bypass_cache,
    )
    .await
    {
        Ok(info) => {
            // Proactively warm the #1 HD video stream and cover image in RAM so preview & download start instantly.
            if method == Method::GET {
                if let Some(dl_path) = info.get("video").and_then(|v| v.get("dl")).and_then(|v| v.as_str()) {
                    if let Some(token) = extract_token_from_dl_path(dl_path) {
                        spawn_media_prefetch(state.clone(), token);
                    }
                }
                if let Some(cover_path) = info.get("cover").and_then(|v| v.get("dl")).and_then(|v| v.as_str()) {
                    if let Some(token) = extract_token_from_dl_path(cover_path) {
                        spawn_media_prefetch(state.clone(), token);
                    }
                }
            }
            json_response(StatusCode::OK, &method, &info)
        }
        Err(err) => err.into_response_for_method(&method),
    }
}

pub async fn handle_download(
    State(state): State<Arc<AppState>>,
    method: Method,
    headers: HeaderMap,
    extensions: Extensions,
    Query(query): Query<HashMap<String, String>>,
) -> Response {
    if method != Method::GET && method != Method::HEAD {
        return ApiError::new(StatusCode::METHOD_NOT_ALLOWED, "method", "Use GET.")
            .with_header(header::ALLOW, HeaderValue::from_static("GET, HEAD"))
            .into_response_for_method(&method);
    }

    let client_key = extract_client_key(&headers, &extensions);
    if !state.download_limiter.check(&client_key) {
        return ApiError::new(
            StatusCode::TOO_MANY_REQUESTS,
            "rate_exceeded",
            "Too many requests. Please wait a moment and try again.",
        )
        .into_response_for_method(&method);
    }

    let raw_token = query.get("t").map(String::as_str).unwrap_or("");
    let token = match decode_token(raw_token) {
        Ok(parsed) => parsed,
        Err(_) => {
            return ApiError::new(
                StatusCode::BAD_REQUEST,
                "bad_token",
                "Invalid download token.",
            )
            .into_response_for_method(&method);
        }
    };

    let name = sanitize_filename_base(query.get("n").map(String::as_str));
    let inline_requested = query
        .get("inline")
        .map(|v| !v.is_empty())
        .unwrap_or(false);

    let requested_range = headers
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|r| is_valid_range_header(r))
        .map(str::to_string);

    // Fast path: serve directly from bounded RAM MediaCache when already warmed.
    if let Some(cached) = state.media_cache.get(&token.u) {
        let total_len = cached.bytes.len();
        let filename = format!("{name}.{}", cached.ext);
        let disposition = if inline_requested && cached.is_safe_inline {
            "inline"
        } else {
            "attachment"
        };

        let (status, slice, content_range_hdr) = if let Some(range_str) = requested_range.as_deref()
        {
            match parse_byte_range(range_str, total_len) {
                Ok((start, end)) => (
                    StatusCode::PARTIAL_CONTENT,
                    cached.bytes.slice(start..=end),
                    Some(format!("bytes {start}-{end}/{total_len}")),
                ),
                Err(()) => {
                    return ApiError::new(
                        StatusCode::RANGE_NOT_SATISFIABLE,
                        "range_not_satisfiable",
                        "Requested byte range is not satisfiable.",
                    )
                    .with_header(
                        header::CONTENT_RANGE,
                        HeaderValue::from_str(&format!("bytes */{total_len}"))
                            .unwrap_or_else(|_| HeaderValue::from_static("bytes */0")),
                    )
                    .into_response_for_method(&method);
                }
            }
        } else {
            (StatusCode::OK, cached.bytes.clone(), None)
        };

        let mut builder = Response::builder()
            .status(status)
            .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
            .header(header::REFERRER_POLICY, "no-referrer")
            .header(header::CONTENT_TYPE, cached.content_type)
            .header(
                header::CONTENT_DISPOSITION,
                format!("{disposition}; filename=\"{filename}\""),
            )
            .header(HeaderName::from_static("x-filename"), filename)
            .header(header::CACHE_CONTROL, "private, max-age=300")
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_LENGTH, slice.len().to_string());

        if let Some(cr) = content_range_hdr {
            builder = builder.header(header::CONTENT_RANGE, cr);
        }

        if method == Method::HEAD {
            return builder
                .body(Body::empty())
                .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response());
        }

        return builder
            .body(Body::from(slice))
            .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response());
    }

    // If a preview range request missed cache, warm the full asset in the background so
    // subsequent seeks and Download clicks are served straight from RAM.
    if method == Method::GET && requested_range.is_some() {
        spawn_media_prefetch(state.clone(), token.clone());
    }

    let mut upstream_headers = reqwest::header::HeaderMap::new();
    upstream_headers.insert(USER_AGENT, HeaderValue::from_static(UA));
    upstream_headers.insert(REFERER, HeaderValue::from_static("https://www.tiktok.com/"));
    upstream_headers.insert(ACCEPT_ENCODING, HeaderValue::from_static("identity"));

    let safe_cookie = sanitize_cookie_header(&token.c);
    if !safe_cookie.is_empty() {
        if let Ok(val) = HeaderValue::from_str(&safe_cookie) {
            upstream_headers.insert(COOKIE, val);
        }
    }

    if let Some(trimmed) = requested_range.as_deref() {
        if let Ok(val) = HeaderValue::from_str(trimmed) {
            upstream_headers.insert(RANGE, val);
        }
    }

    let followed = match tokio::time::timeout(
        state.download_connect_timeout,
        fetch_follow(&state.client, &token.u, &upstream_headers, is_media_host),
    )
    .await
    {
        Ok(Ok(res)) => res,
        Ok(Err(err)) => return err.into_response_for_method(&method),
        Err(_) => {
            return ApiError::new(
                StatusCode::GATEWAY_TIMEOUT,
                "upstream_timeout",
                "Media server did not respond in time.",
            )
            .into_response_for_method(&method);
        }
    };

    let up = followed.response;
    let final_url = followed.url;
    let status = up.status();

    if !status.is_success() && status != reqwest::StatusCode::PARTIAL_CONTENT {
        let content_range = up
            .headers()
            .get(reqwest::header::CONTENT_RANGE)
            .cloned();

        if status == reqwest::StatusCode::RANGE_NOT_SATISFIABLE {
            let mut err = ApiError::new(
                StatusCode::RANGE_NOT_SATISFIABLE,
                "range_not_satisfiable",
                "Requested byte range is not satisfiable.",
            );
            if let Some(cr) = content_range {
                err = err.with_header(header::CONTENT_RANGE, cr);
            }
            return err.into_response_for_method(&method);
        }

        if status == reqwest::StatusCode::FORBIDDEN {
            return ApiError::new(
                StatusCode::FORBIDDEN,
                "upstream_403",
                "Media link expired or blocked. Fetch the post again.",
            )
            .into_response_for_method(&method);
        }

        if status == reqwest::StatusCode::NOT_FOUND || status == reqwest::StatusCode::GONE {
            return ApiError::new(
                StatusCode::GONE,
                "media_expired",
                "Media link expired. Fetch the post again.",
            )
            .into_response_for_method(&method);
        }

        return ApiError::new(
            StatusCode::BAD_GATEWAY,
            format!("upstream_{}", status.as_u16()),
            "Upstream media server returned an error.",
        )
        .into_response_for_method(&method);
    }

    let raw_content_type = up
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .split(';')
        .next()
        .unwrap_or("application/octet-stream")
        .trim()
        .to_ascii_lowercase();

    let mapped_ext = map_safe_media_ext(&raw_content_type);
    let is_safe_inline = mapped_ext.is_some();

    // Prevent serving active web content (e.g. text/html, image/svg+xml) inline from our origin.
    let safe_content_type = if is_safe_inline {
        raw_content_type.as_str()
    } else {
        "application/octet-stream"
    };

    let path_ext = PATH_EXT_RE
        .captures(final_url.path())
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().to_ascii_lowercase());

    let ext = mapped_ext
        .map(str::to_string)
        .or(path_ext)
        .unwrap_or_else(|| "bin".to_string());

    let filename = format!("{name}.{ext}");
    let disposition = if inline_requested && is_safe_inline {
        "inline"
    } else {
        "attachment"
    };

    let content_encoding = up
        .headers()
        .get(reqwest::header::CONTENT_ENCODING)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let is_upstream_encoded = !content_encoding.is_empty() && content_encoding != "identity";

    let mut builder = Response::builder()
        .status(status)
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .header(header::REFERRER_POLICY, "no-referrer")
        .header(header::CONTENT_TYPE, safe_content_type)
        .header(
            header::CONTENT_DISPOSITION,
            format!("{disposition}; filename=\"{filename}\""),
        )
        .header(HeaderName::from_static("x-filename"), filename)
        .header(header::CACHE_CONTROL, "private, max-age=300");

    for header_name in [
        header::CONTENT_LENGTH,
        header::CONTENT_RANGE,
        header::ACCEPT_RANGES,
    ] {
        if header_name == header::CONTENT_LENGTH && is_upstream_encoded {
            continue;
        }
        if let Some(val) = up.headers().get(&header_name) {
            builder = builder.header(header_name, val.clone());
        }
    }

    if method == Method::HEAD {
        return builder
            .body(Body::empty())
            .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response());
    }

    let body = Body::from_stream(up.bytes_stream());
    builder
        .body(body)
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

pub async fn handle_api_not_found(method: Method) -> Response {
    ApiError::new(StatusCode::NOT_FOUND, "not_found", "Endpoint not found.")
        .into_response_for_method(&method)
}

fn resolve_public_origin(headers: &HeaderMap, app_url: Option<&str>) -> Option<String> {
    if let Some(configured) = app_url.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(parsed) = Url::parse(configured) {
            return Some(parsed.origin().ascii_serialization());
        }
    }

    let host = headers
        .get("x-forwarded-host")
        .or_else(|| headers.get(header::HOST))
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.split(',').next())
        .map(str::trim)
        .filter(|s| !s.is_empty())?;

    let proto = headers
        .get("x-forwarded-proto")
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.split(',').next())
        .map(str::trim)
        .filter(|p| *p == "http" || *p == "https")
        .unwrap_or("https");

    Url::parse(&format!("{proto}://{host}"))
        .ok()
        .map(|u| u.origin().ascii_serialization())
}

fn inject_absolute_social_urls(html: &str, origin: Option<&str>) -> String {
    let Some(origin) = origin else {
        return html.to_string();
    };
    let og_image = format!("{origin}/og-image.png");
    let og_square = format!("{origin}/og-square.png");
    let canonical = format!("{origin}/");

    let updated = VERCEL_OG_IMAGE_RE
        .replace_all(html, og_image.as_str())
        .into_owned();
    let updated = VERCEL_OG_SQUARE_RE
        .replace_all(&updated, og_square.as_str())
        .into_owned();
    VERCEL_ROOT_URL_RE
        .replace_all(&updated, canonical.as_str())
        .into_owned()
}

pub async fn handle_spa_fallback(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    uri: Uri,
) -> Response {
    if uri.path().starts_with("/api/") || uri.path() == "/api" {
        return ApiError::new(StatusCode::NOT_FOUND, "not_found", "Endpoint not found.")
            .into_response();
    }

    let Some(template) = state.index_html.as_deref() else {
        return ApiError::new(
            StatusCode::NOT_FOUND,
            "not_found",
            "Frontend build not loaded.",
        )
        .into_response();
    };

    let origin = resolve_public_origin(&headers, state.app_url.as_deref());
    let html = inject_absolute_social_urls(template, origin.as_deref());

    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "text/html; charset=utf-8")
        .header(header::CACHE_CONTROL, "no-cache")
        .body(Body::from(html))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}
