pub mod cache;
pub mod error;
pub mod models;
pub mod routes;
pub mod security;
pub mod tiktok;
pub mod token;

pub use models::AppConfig;

use std::sync::Arc;
use std::time::Duration;

use axum::body::Body;
use axum::extract::Request;
use axum::http::{header, HeaderValue, Uri};
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::any;
use axum::Router;
use tower_http::services::ServeDir;

use crate::cache::InfoCache;
use crate::routes::{
    handle_api_not_found, handle_download, handle_health, handle_info, handle_spa_fallback,
    AppState,
};
use crate::security::{apply_security_headers, SlidingWindowLimiter};

pub fn build_http_client() -> reqwest::Client {
    reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .tcp_nodelay(true)
        .connect_timeout(Duration::from_secs(6))
        // A stalled upstream is dropped instead of holding its connection and buffers.
        .read_timeout(Duration::from_secs(30))
        .pool_max_idle_per_host(8)
        .pool_idle_timeout(Duration::from_secs(60))
        .tcp_keepalive(Duration::from_secs(30))
        .build()
        .expect("failed to construct reqwest HTTP client")
}

fn build_state(config: &AppConfig) -> Arc<AppState> {
    let index_html = config
        .static_dir
        .as_ref()
        .and_then(|dir| std::fs::read_to_string(dir.join("index.html")).ok());

    Arc::new(AppState {
        version: config.version.clone(),
        is_prod: config.is_prod,
        client: build_http_client(),
        info_cache: InfoCache::new(),
        upstream_timeout: config.upstream_timeout,
        download_connect_timeout: config.download_connect_timeout,
        info_limiter: SlidingWindowLimiter::new(
            config.info_rate_limit_max,
            config.rate_limit_window,
        ),
        download_limiter: SlidingWindowLimiter::new(
            config.download_rate_limit_max,
            config.rate_limit_window,
        ),
        static_dir: config.static_dir.clone(),
        index_html,
        app_url: config.app_url.clone(),
    })
}

pub fn build_router(config: AppConfig) -> Router {
    let static_dir = config.static_dir.clone();
    let is_prod = config.is_prod;
    let state = build_state(&config);

    let mut router = Router::new()
        .route("/api", any(handle_health))
        .route("/api/", any(handle_health))
        .route("/api/info", any(handle_info))
        .route("/api/dl", any(handle_download))
        .route("/api/{*rest}", any(handle_api_not_found));

    if let Some(dir) = static_dir {
        let serve_dir = ServeDir::new(dir)
            .append_index_html_on_directories(false)
            .precompressed_br()
            .precompressed_gzip();
        let spa_service = any(handle_spa_fallback).with_state(state.clone());
        router = router.fallback_service(serve_dir.fallback(spa_service));
    } else {
        router = router.fallback(any(handle_api_not_found));
    }

    router
        .layer(middleware::from_fn(static_cache_headers))
        .layer(middleware::from_fn_with_state(
            is_prod,
            apply_security_headers,
        ))
        .with_state(state)
}

/// Hashed build files never change; other static files are rechecked hourly.
async fn static_cache_headers(req: Request, next: Next) -> Response {
    let path = req.uri().path();
    let value = if path.starts_with("/assets/") {
        Some("public, max-age=31536000, immutable")
    } else if path.starts_with("/api") || path == "/" || path.ends_with(".html") {
        None
    } else {
        Some("public, max-age=3600")
    };
    let mut response = next.run(req).await;
    if let Some(value) = value {
        if response.status().is_success() {
            response
                .headers_mut()
                .entry(header::CACHE_CONTROL)
                .or_insert(HeaderValue::from_static(value));
        }
    }
    response
}

/// The one router behind the Vercel function (`api/index.rs`), so there is a single
/// binary to compile and both endpoints share the same process.
pub fn build_vercel_router() -> Router {
    build_router(AppConfig {
        is_prod: true,
        ..AppConfig::default()
    })
}

/// `vercel.json` rewrites `/api/info` to `/api/index?__r=info`; restore the real path.
pub fn restore_vercel_path(mut req: axum::http::Request<Body>) -> axum::http::Request<Body> {
    let query = req.uri().query().unwrap_or("");
    let route = query.split('&').find_map(|p| p.strip_prefix("__r="));
    let path = match route {
        Some("info") => "/api/info",
        Some("dl") => "/api/dl",
        _ => return req,
    };
    if let Ok(uri) = format!("{path}?{query}").parse::<Uri>() {
        *req.uri_mut() = uri;
    }
    req
}
