use std::net::SocketAddr;
use std::path::PathBuf;

use tokio::net::TcpListener;
use wittens_server::{build_router, AppConfig};

fn env_bool(key: &str, default: bool) -> bool {
    match std::env::var(key) {
        Ok(val) => match val.trim().to_ascii_lowercase().as_str() {
            "1" | "true" | "yes" => true,
            "0" | "false" | "no" => false,
            _ => default,
        },
        Err(_) => default,
    }
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        use tokio::signal::unix::{signal, SignalKind};
        if let Ok(mut sigterm) = signal(SignalKind::terminate()) {
            sigterm.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}

#[tokio::main]
async fn main() {
    let host = std::env::var("RUST_HOST")
        .or_else(|_| std::env::var("HOST"))
        .unwrap_or_else(|_| "0.0.0.0".to_string());
    let port: u16 = std::env::var("RUST_PORT")
        .or_else(|_| std::env::var("PORT"))
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(3000);

    let is_prod = std::env::var("NODE_ENV")
        .map(|v| v == "production")
        .unwrap_or(true);

    let serve_static = env_bool("SERVE_STATIC", true);
    let static_dir = if serve_static {
        let candidate = std::env::var("STATIC_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| PathBuf::from("dist"));
        if candidate.join("index.html").is_file() {
            Some(candidate)
        } else {
            None
        }
    } else {
        None
    };

    let config = AppConfig {
        is_prod,
        static_dir: static_dir.clone(),
        app_url: std::env::var("APP_URL").ok(),
        ..AppConfig::default()
    };

    let app = build_router(config);
    let addr: SocketAddr = format!("{host}:{port}")
        .parse()
        .expect("valid bind address");

    let listener = TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");

    let mode = if static_dir.is_some() {
        "rust standalone (API + static dist)"
    } else {
        "rust API server"
    };
    println!("[rust-server] listening on http://{addr} [{mode}]");

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await
    .expect("axum server error");
}
