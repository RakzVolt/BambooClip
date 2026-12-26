use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;

pub use crate::models::MediaToken;

const MAX_TOKEN_LEN: usize = 8192;

pub fn encode_token(token: &MediaToken) -> Result<String, serde_json::Error> {
    let raw = serde_json::to_vec(token)?;
    Ok(URL_SAFE_NO_PAD.encode(raw))
}

pub fn decode_token(raw: &str) -> Result<MediaToken, &'static str> {
    if raw.is_empty() || raw.len() > MAX_TOKEN_LEN {
        return Err("Invalid token");
    }

    // Accept unpadded or padded base64url payloads for compatibility
    let trimmed = raw.trim_end_matches('=');
    let bytes = URL_SAFE_NO_PAD
        .decode(trimmed.as_bytes())
        .map_err(|_| "Invalid base64url token")?;

    let parsed: MediaToken =
        serde_json::from_slice(&bytes).map_err(|_| "Invalid token payload")?;

    if parsed.u.is_empty() {
        return Err("Missing token URL");
    }

    Ok(parsed)
}
