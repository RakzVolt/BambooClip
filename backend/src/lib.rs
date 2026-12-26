pub mod cache;
pub mod error;
pub mod models;
pub mod routes;
pub mod security;
pub mod tiktok;
pub mod token;

pub use cache::media as media_cache;
pub use models::AppConfig;

use std::sync::Arc;
use std::time::Duration;

use axum::middleware;
use axum::routing::any;
use axum::Router;
use tower_http::services::ServeDir;

use crate::cache::{InfoCache, MediaCache};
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
        .pool_max_idle_per_host(32)
        .pool_idle_timeout(Duration::from_secs(90))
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
        media_cache: MediaCache::new(),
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
        let serve_dir = ServeDir::new(dir).append_index_html_on_directories(false);
        let spa_service = any(handle_spa_fallback).with_state(state.clone());
        router = router.fallback_service(serve_dir.fallback(spa_service));
    } else {
        router = router.fallback(any(handle_api_not_found));
    }

    router
        .layer(middleware::from_fn_with_state(
            is_prod,
            apply_security_headers,
        ))
        .with_state(state)
}

/// Single-endpoint Axum routers for native Vercel Rust serverless functions (`api/*.rs`).
pub fn build_vercel_health_router() -> Router {
    let config = AppConfig {
        is_prod: true,
        ..AppConfig::default()
    };
    let state = build_state(&config);
    Router::new()
        .fallback(any(handle_health))
        .layer(middleware::from_fn_with_state(true, apply_security_headers))
        .with_state(state)
}

pub fn build_vercel_info_router() -> Router {
    let config = AppConfig {
        is_prod: true,
        ..AppConfig::default()
    };
    let state = build_state(&config);
    Router::new()
        .fallback(any(handle_info))
        .layer(middleware::from_fn_with_state(true, apply_security_headers))
        .with_state(state)
}

pub fn build_vercel_download_router() -> Router {
    let config = AppConfig {
        is_prod: true,
        ..AppConfig::default()
    };
    let state = build_state(&config);
    Router::new()
        .fallback(any(handle_download))
        .layer(middleware::from_fn_with_state(true, apply_security_headers))
        .with_state(state)
}
