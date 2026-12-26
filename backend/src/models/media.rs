use std::collections::BTreeMap;

use serde_json::Value;
use url::Url;

#[derive(Debug)]
pub struct FollowResult {
    pub response: reqwest::Response,
    pub url: Url,
    pub cookies: BTreeMap<String, String>,
}

#[derive(Debug, Clone)]
pub struct VideoQualityRaw {
    pub url: String,
    pub width: i64,
    pub height: i64,
    pub bitrate: i64,
    pub codec: String,
    pub size: i64,
}

#[derive(Debug)]
pub struct SsrDetail {
    pub found: bool,
    pub item: Option<Value>,
    pub status_code: i64,
}
