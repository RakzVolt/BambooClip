use std::path::PathBuf;
use std::time::Duration;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub version: String,
    pub is_prod: bool,
    pub upstream_timeout: Duration,
    pub download_connect_timeout: Duration,
    pub info_rate_limit_max: usize,
    pub download_rate_limit_max: usize,
    pub rate_limit_window: Duration,
    pub static_dir: Option<PathBuf>,
    pub app_url: Option<String>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            version: env!("CARGO_PKG_VERSION").to_string(),
            is_prod: false,
            upstream_timeout: Duration::from_secs(20),
            download_connect_timeout: Duration::from_secs(15),
            info_rate_limit_max: 30,
            download_rate_limit_max: 120,
            rate_limit_window: Duration::from_secs(60),
            static_dir: None,
            app_url: None,
        }
    }
}
