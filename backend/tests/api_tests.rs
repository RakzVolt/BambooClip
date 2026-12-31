use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use serde_json::{json, Value};
use tower::ServiceExt;

use bytes::Bytes;
use tikdl_server::cache::{InfoCache, INFO_CACHE_MAX_BYTES, INFO_CACHE_MAX_ENTRIES};
use tikdl_server::models::{AppConfig, MediaToken};
use tikdl_server::security::{
    is_media_host, is_page_host, is_valid_range_header, sanitize_filename_base, to_safe_media_url,
};
use tikdl_server::tiktok::{
    extract_ssr_detail, find_live, merge_hd_qualities, normalize_ssr_item, video_qualities,
};
use tikdl_server::token::{decode_token, encode_token};
use tikdl_server::{build_router, build_vercel_router, restore_vercel_path};

#[test]
fn validates_allowed_hosts_and_blocks_ssrf_targets() {
    assert!(is_page_host("tiktok.com"));
    assert!(is_page_host("www.tiktok.com"));
    assert!(is_page_host("vm.tiktok.com"));
    assert!(is_page_host("vt.tiktok.com"));
    assert!(!is_page_host("eviltiktok.com"));
    assert!(!is_page_host("127.0.0.1"));
    assert!(!is_page_host("localhost"));
    assert!(!is_page_host("169.254.169.254"));
    assert!(!is_page_host("10.0.0.1"));

    assert!(is_media_host("v16-webapp-prime.tiktok.com"));
    assert!(is_media_host("v19-webapp.tiktokcdn-us.com"));
    assert!(is_media_host("v77m.akamaized.net"));
    assert!(is_media_host("www.tikwm.com"));
    assert!(!is_media_host("169.254.169.254"));
    assert!(!is_media_host("192.168.1.1"));
    assert!(!is_media_host("example.com"));

    assert_eq!(
        to_safe_media_url("http://v16.tiktokcdn.com/video.mp4").as_deref(),
        Some("https://v16.tiktokcdn.com/video.mp4")
    );
    assert!(to_safe_media_url("https://user:pass@v16.tiktokcdn.com/video.mp4").is_none());
    assert!(to_safe_media_url("https://v16.tiktokcdn.com:8443/video.mp4").is_none());
    assert!(to_safe_media_url("https://127.0.0.1/video.mp4").is_none());
    assert!(to_safe_media_url("javascript:alert(1)").is_none());
}

#[test]
fn encodes_and_decodes_media_tokens_and_sanitizes_headers() {
    let original = MediaToken {
        u: "https://v16.tiktokcdn.com/clip.mp4".to_string(),
        c: "tt_chain_token=abc123".to_string(),
    };
    let encoded = encode_token(&original).expect("encode succeeds");
    let decoded = decode_token(&encoded).expect("decode succeeds");
    assert_eq!(decoded, original);

    assert!(decode_token("").is_err());
    assert!(decode_token("not_valid_base64!!!").is_err());

    let sanitized = sanitize_filename_base(Some("../../../etc/passwd"));
    assert!(!sanitized.contains(".."));
    assert!(!sanitized.contains('/'));
    assert!(sanitized.ends_with("etc_passwd"));
    assert_eq!(sanitize_filename_base(Some("..--")), "tiktok");
    assert_eq!(sanitize_filename_base(None), "tiktok");

    assert!(is_valid_range_header("bytes=0-1023"));
    assert!(is_valid_range_header("bytes=1024-"));
    assert!(is_valid_range_header("bytes=-500"));
    assert!(!is_valid_range_header("bytes=-"));
    assert!(!is_valid_range_header("items=0-10"));
}

#[test]
fn orders_video_qualities_resolution_h264_then_bitrate() {
    let video = json!({
        "bitrateInfo": [
            {
                "Bitrate": 3_000_000,
                "CodecType": "h265_bytevc1",
                "PlayAddr": { "Width": 1080, "Height": 1920, "DataSize": 5000, "UrlList": ["https://v16.tiktokcdn.com/1080-hevc.mp4"] }
            },
            {
                "Bitrate": 2_000_000,
                "CodecType": "h264",
                "PlayAddr": { "Width": 1080, "Height": 1920, "DataSize": 4000, "UrlList": ["https://v16.tiktokcdn.com/1080-h264.mp4"] }
            },
            {
                "Bitrate": 4_000_000,
                "CodecType": "h264",
                "PlayAddr": { "Width": 720, "Height": 1280, "DataSize": 3000, "UrlList": ["https://v16.tiktokcdn.com/720-h264.mp4"] }
            }
        ]
    });

    let ordered = video_qualities(&video);
    assert_eq!(ordered.len(), 3);
    assert_eq!(ordered[0].url, "https://v16.tiktokcdn.com/1080-h264.mp4");
    assert_eq!(ordered[1].url, "https://v16.tiktokcdn.com/1080-hevc.mp4");
    assert_eq!(ordered[2].url, "https://v16.tiktokcdn.com/720-h264.mp4");
}

#[test]
fn extracts_live_photos_and_normalizes_ssr_photo_post() {
    let item = json!({
        "id": "7123456789",
        "desc": "Sunset #travel",
        "createTime": 1700000000,
        "author": { "uniqueId": "alice", "nickname": "Alice", "verified": true },
        "statsV2": { "playCount": "1200", "diggCount": "85" },
        "imagePost": {
            "images": [
                {
                    "imageWidth": 1080,
                    "imageHeight": 1440,
                    "imageURL": { "urlList": ["https://p16.tiktokcdn.com/pic.webp", "https://p16.tiktokcdn.com/pic.jpg"] },
                    "livePhotoVideo": { "playAddr": { "urlList": ["https://v16.tiktokcdn.com/live.mp4"] } }
                }
            ]
        }
    });

    assert_eq!(
        find_live(&item["imagePost"]["images"][0], 0).as_deref(),
        Some("https://v16.tiktokcdn.com/live.mp4")
    );

    let normalized = normalize_ssr_item(&item, "sid=1", "https://www.tiktok.com/@alice/photo/7123456789");
    assert_eq!(normalized["type"], "photo");
    assert_eq!(normalized["author"]["verified"], true);
    assert_eq!(normalized["stats"]["plays"], 1200);
    assert_eq!(normalized["stats"]["likes"], 85);
    assert!(normalized["video"].is_null());
    assert_eq!(normalized["images"].as_array().unwrap().len(), 1);
    assert!(normalized["images"][0]["dl"].as_str().unwrap().starts_with("/api/dl?t="));
    assert!(normalized["images"][0]["live"]["dl"].as_str().unwrap().starts_with("/api/dl?t="));
}

#[test]
fn extracts_universal_ssr_script_json() {
    let html = r#"<html><head><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"__DEFAULT_SCOPE__":{"webapp.video-detail":{"statusCode":0,"itemInfo":{"itemStruct":{"id":"999"}}}}}</script></head></html>"#;
    let detail = extract_ssr_detail(html).expect("valid ssr json");
    assert!(detail.found);
    assert_eq!(detail.status_code, 0);
    assert_eq!(detail.item.unwrap()["id"], "999");
}

#[tokio::test]
async fn serves_health_and_enforces_validation_and_rate_limits() {
    let app = build_router(AppConfig {
        info_rate_limit_max: 2,
        ..AppConfig::default()
    });

    // GET /api health
    let res = app
        .clone()
        .oneshot(Request::builder().uri("/api").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    assert_eq!(res.headers().get("x-content-type-options").unwrap(), "nosniff");
    let body = axum::body::to_bytes(res.into_body(), 1024 * 16).await.unwrap();
    let json: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(json["ok"], true);
    assert_eq!(json["runtime"], "rust");

    // HEAD /api health returns empty body
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::HEAD)
                .uri("/api")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    let head_body = axum::body::to_bytes(res.into_body(), 1024).await.unwrap();
    assert!(head_body.is_empty());

    // POST /api returns 405
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri("/api")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::METHOD_NOT_ALLOWED);

    // GET /api/info rejects SSRF / non-TikTok URLs with 400
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/info?url=http%3A%2F%2F169.254.169.254%2Flatest%2Fmeta-data%2F")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::BAD_REQUEST);

    // 2nd invalid request uses up limit (2), 3rd returns 429 rate_exceeded
    let res2 = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/info?url=https%3A%2F%2Fexample.com")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res2.status(), StatusCode::BAD_REQUEST);

    let res3 = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/info?url=https%3A%2F%2Fexample.com")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res3.status(), StatusCode::TOO_MANY_REQUESTS);

    // GET /api/dl rejects invalid token and disallowed host token
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/dl?t=invalid")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::BAD_REQUEST);

    let bad_host_token = encode_token(&MediaToken {
        u: "http://127.0.0.1:8080/secret".to_string(),
        c: String::new(),
    })
    .unwrap();
    let res = app
        .oneshot(
            Request::builder()
                .uri(format!("/api/dl?t={bad_host_token}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::BAD_REQUEST);
}

#[test]
fn infers_hd_resolution_from_gear_name_and_merges_hd_streams() {
    let video = json!({
        "width": 576,
        "height": 1024,
        "bitrateInfo": [
            {
                "GearName": "normal_540_0",
                "Bitrate": 900_000,
                "CodecType": "h264",
                "PlayAddr": { "Width": 540, "Height": 960, "DataSize": 2_000_000, "UrlList": ["https://v16.tiktokcdn.com/540.mp4"] }
            },
            {
                "GearName": "adapt_lowest_1080_1",
                "Bitrate": 2_800_000,
                "CodecType": "h264",
                "PlayAddr": { "DataSize": 6_000_000, "UrlList": ["https://v16.tiktokcdn.com/1080.mp4"] }
            }
        ]
    });

    let ordered = video_qualities(&video);
    assert_eq!(ordered[0].url, "https://v16.tiktokcdn.com/1080.mp4");
    assert_eq!(ordered[0].width, 1080);
    assert_eq!(ordered[0].height, 1920);

    let ssr_576 = json!({
        "id": "123",
        "type": "video",
        "video": {
            "width": 576,
            "height": 1024,
            "dl": "/api/dl?t=sd&n=v",
            "src": "/api/dl?t=sd&n=v&inline=1",
            "qualities": [
                { "width": 576, "height": 1024, "bitrate": 1_000_000, "codec": "h264", "size": 1_500_000, "hevc": false, "dl": "/api/dl?t=sd&n=v", "src": "/api/dl?t=sd&n=v&inline=1" }
            ]
        }
    });
    let tikwm_1080 = json!({
        "id": "123",
        "type": "video",
        "video": {
            "width": 1080,
            "height": 1920,
            "dl": "/api/dl?t=hd&n=v",
            "src": "/api/dl?t=hd&n=v&inline=1",
            "qualities": [
                { "width": 1080, "height": 1920, "bitrate": 0, "codec": "h264", "size": 5_000_000, "hevc": false, "dl": "/api/dl?t=hd&n=v", "src": "/api/dl?t=hd&n=v&inline=1" }
            ]
        }
    });

    let merged = merge_hd_qualities(ssr_576, tikwm_1080);
    assert_eq!(merged["video"]["width"], 1080);
    assert_eq!(merged["video"]["dl"], "/api/dl?t=hd&n=v");
    assert_eq!(merged["video"]["src"], "/api/dl?t=hd&n=v&inline=1");
    assert_eq!(merged["video"]["qualities"].as_array().unwrap().len(), 2);
}

#[test]
fn info_cache_stays_within_its_limits() {
    let cache = InfoCache::new();
    for i in 0..INFO_CACHE_MAX_ENTRIES + 20 {
        cache.insert(format!("k{i}"), Bytes::from_static(b"{}"));
    }
    let kept = (0..INFO_CACHE_MAX_ENTRIES + 20)
        .filter(|i| cache.get(&format!("k{i}")).is_some())
        .count();
    assert_eq!(kept, INFO_CACHE_MAX_ENTRIES);

    let big = Bytes::from(vec![b'a'; INFO_CACHE_MAX_BYTES / 2]);
    cache.insert("big1".into(), big.clone());
    cache.insert("big2".into(), big.clone());
    cache.insert("big3".into(), big);
    assert!(cache.get("big1").is_none());
    assert!(cache.get("big3").is_some());
    cache.insert("huge".into(), Bytes::from(vec![0; INFO_CACHE_MAX_BYTES + 1]));
    assert!(cache.get("huge").is_none());
}

#[test]
fn multibyte_urls_do_not_panic() {
    for raw in ["http:/\u{e9}abc", "https:/\u{e9}abc", "\u{65e5}\u{672c}\u{8a9e}\u{306e}"] {
        assert!(to_safe_media_url(raw).is_none());
    }
}

#[tokio::test]
async fn vercel_rewrites_reach_the_right_endpoint() {
    let app = build_vercel_router();
    for (uri, status) in [
        ("/api/index", StatusCode::NOT_FOUND),
        ("/api", StatusCode::OK),
        ("/api/index?__r=info&url=https%3A%2F%2Fexample.com", StatusCode::BAD_REQUEST),
        ("/api/index?__r=dl&t=nope", StatusCode::BAD_REQUEST),
    ] {
        let req = restore_vercel_path(Request::builder().uri(uri).body(Body::empty()).unwrap());
        let res = app.clone().oneshot(req).await.unwrap();
        assert_eq!(res.status(), status, "{uri}");
    }
}

#[test]
fn never_takes_the_watermarked_copy_from_the_fallback() {
    let data = serde_json::json!({
        "id": "1", "play": "https://v16.tiktokcdn.com/clean.mp4", "wmplay": "https://v16.tiktokcdn.com/marked.mp4", "wm_size": 123
    });
    let info = tikdl_server::tiktok::normalize_tikwm_data(&data, "https://www.tiktok.com/@a/video/1");
    assert!(info["video"]["dl"].is_string());
    assert!(info["video"]["wm"].is_null());
}

#[test]
fn keeps_live_photo_motion_from_the_fallback_source() {
    let data = serde_json::json!({
        "id": "2",
        "images": ["https://p16.tiktokcdn.com/a.jpg", "https://p16.tiktokcdn.com/b.jpg"],
        "live_images": ["https://v16.tiktokcdn.com/a.mp4", ""]
    });
    let info = tikdl_server::tiktok::normalize_tikwm_data(&data, "https://www.tiktok.com/@a/photo/2");
    assert!(info["images"][0]["live"]["dl"].is_string());
    assert!(info["images"][1]["live"].is_null());
}

#[test]
fn ignores_a_download_address_that_is_only_the_clean_file_again() {
    let item = serde_json::json!({
        "id": "3",
        "video": { "playAddr": "https://v16.tiktokcdn.com/same.mp4", "downloadAddr": "https://v16.tiktokcdn.com/same.mp4", "width": 1080, "height": 1920 }
    });
    let info = tikdl_server::tiktok::normalize_ssr_item(&item, "https://www.tiktok.com/@a/video/3", "");
    assert!(info["video"]["wm"].is_null());
}

#[test]
fn takes_the_watermarked_copy_from_tiktoks_download_address() {
    let item = serde_json::json!({
        "id": "4",
        "video": { "playAddr": "https://v16.tiktokcdn.com/clean.mp4", "downloadAddr": "https://v16.tiktokcdn.com/marked.mp4", "width": 1080, "height": 1920 }
    });
    let info = tikdl_server::tiktok::normalize_ssr_item(&item, "", "https://www.tiktok.com/@a/video/4");
    assert!(info["video"]["wm"]["dl"].is_string());
    assert_ne!(info["video"]["wm"]["dl"], info["video"]["dl"]);
}

#[test]
fn adds_live_motion_from_the_fallback_to_tiktoks_photos() {
    let page = serde_json::json!({ "type": "photo", "images": [ { "index": 0, "live": null }, { "index": 1, "live": null } ] });
    let fallback = serde_json::json!({ "type": "photo", "images": [ { "index": 0, "live": null }, { "index": 1, "live": { "dl": "/a", "src": "/a" } } ] });
    let merged = merge_hd_qualities(page, fallback);
    assert!(merged["images"][0]["live"].is_null());
    assert_eq!(merged["images"][1]["live"]["dl"], "/a");
}

#[test]
fn takes_a_single_live_photo_from_play_but_never_the_sound() {
    let photo = |play: &str| serde_json::json!({
        "id": "5", "images": ["https://p16.tiktokcdn.com/a.jpg"], "play": play,
        "music": "https://v16.tiktokcdn.com/song.mp3"
    });
    let moving = tikdl_server::tiktok::normalize_tikwm_data(&photo("https://v16.tiktokcdn.com/motion.mp4"), "");
    assert!(moving["images"][0]["live"]["dl"].is_string());
    let silent = tikdl_server::tiktok::normalize_tikwm_data(&photo("https://v16.tiktokcdn.com/song.mp3"), "");
    assert!(silent["images"][0]["live"].is_null());
}

#[test]
fn keeps_the_captions_line_breaks_from_contents() {
    let item = serde_json::json!({ "id": "6", "desc": "1. Open 2. Save", "contents": [ { "desc": "1. Open" }, { "desc": "2. Save" } ] });
    let info = tikdl_server::tiktok::normalize_ssr_item(&item, "", "");
    assert_eq!(info["desc"], "1. Open\n2. Save");
}

#[test]
fn takes_live_motion_and_caption_lines_from_tikwm() {
    let data = serde_json::json!({
        "id": "7", "title": "1. Open 2. Save", "content_desc": ["1. Open", "2. Save"],
        "images": ["https://p16.tiktokcdn-us.com/a.jpeg", "https://p16.tiktokcdn-us.com/b.jpeg"],
        "live_images": ["https://v16m.tiktokcdn-us.com/a/?mime_type=video_mp4", "https://v16m.tiktokcdn-us.com/b/?mime_type=video_mp4"]
    });
    let reply = tikdl_server::tiktok::normalize_tikwm_data(&data, "");
    assert!(reply["images"][1]["live"]["dl"].is_string());
    let page = serde_json::json!({ "type": "photo", "desc": "1. Open 2. Save", "images": [ { "index": 1, "live": null } ] });
    let merged = merge_hd_qualities(page, reply);
    assert_eq!(merged["desc"], "1. Open\n2. Save");
    assert!(merged["images"][0]["live"]["dl"].is_string());
}
