use axum::http::{header, HeaderName, HeaderValue, Request};
use axum::middleware::Next;
use axum::response::Response;

pub fn security_headers(is_prod: bool) -> Vec<(HeaderName, HeaderValue)> {
    let script_src = if is_prod {
        "script-src 'self'"
    } else {
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    };
    let connect_src = if is_prod {
        "connect-src 'self'"
    } else {
        "connect-src 'self' ws: wss:"
    };

    let csp = format!(
        "default-src 'self'; {script_src}; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; {connect_src}; object-src 'none'; base-uri 'none'; form-action 'self'"
    );

    vec![
        (
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ),
        (
            header::REFERRER_POLICY,
            HeaderValue::from_static("no-referrer"),
        ),
        (
            HeaderName::from_static("permissions-policy"),
            HeaderValue::from_static(
                "camera=(), microphone=(), geolocation=(), clipboard-read=(self)",
            ),
        ),
        (
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_str(&csp).expect("valid csp header"),
        ),
    ]
}

pub async fn apply_security_headers(
    axum::extract::State(is_prod): axum::extract::State<bool>,
    req: Request<axum::body::Body>,
    next: Next,
) -> Response {
    let mut response = next.run(req).await;
    let headers = response.headers_mut();
    for (name, value) in security_headers(is_prod) {
        headers.entry(name).or_insert(value);
    }
    response
}
