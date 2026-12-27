use std::collections::HashMap;
use std::sync::LazyLock;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use axum::body::Body;
use axum::extract::{Query, State};
use axum::http::{header, Extensions, HeaderMap, HeaderName, HeaderValue, Method, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use regex::Regex;
use reqwest::header::{ACCEPT_ENCODING, COOKIE, RANGE, REFERER, USER_AGENT};
use serde_json::json;
use url::Url;

use crate::cache::InfoCache;
use crate::error::{json_bytes_response, json_response, ApiError};
use crate::security::{
    extract_client_key, is_media_host, is_valid_range_header, map_safe_media_ext,
    sanitize_cookie_header, sanitize_filename_base, SlidingWindowLimiter,
};
use crate::tiktok::{fetch_follow, get_info, UA};
use crate::token::decode_token;

static PATH_EXT_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)\.([a-z0-9]{2,4})$").expect("valid path ext regex"));

pub struct AppState {
    pub version: String,
    pub is_prod: bool,
    pub client: reqwest::Client,
    pub info_cache: InfoCache,
    pub upstream_timeout: Duration,
    pub download_connect_timeout: Duration,
    pub info_limiter: SlidingWindowLimiter,
    pub download_limiter: SlidingWindowLimiter,
    pub static_dir: Option<PathBuf>,
    pub index_html: Option<String>,
    pub app_url: Option<String>,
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
        Ok(body) => {
            let mut response = json_bytes_response(StatusCode::OK, &method, body);
            if !bypass_cache {
                // Vercel's edge keeps the answer for two minutes, so repeat links skip the function.
                response.headers_mut().insert(
                    HeaderName::from_static("vercel-cdn-cache-control"),
                    HeaderValue::from_static("max-age=120"),
                );
            }
            response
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
        .header(header::CACHE_CONTROL, "private, max-age=3600");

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

/// Social crawlers need absolute image URLs; the build leaves them root-relative.
fn inject_absolute_social_urls(html: &str, origin: Option<&str>) -> String {
    match origin {
        Some(origin) => html.replace("content=\"/", &format!("content=\"{origin}/")),
        None => html.to_string(),
    }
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
