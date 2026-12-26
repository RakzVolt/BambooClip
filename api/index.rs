use axum::body::{Body, Bytes};
use futures_util::StreamExt;
use http_body_util::StreamBody;
use hyper::body::Frame;
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;
use tower::ServiceExt;
use vercel_runtime::{run, service_fn, Error, Request, Response, ResponseBody};
use wittens_server::build_vercel_router;

#[tokio::main]
async fn main() -> Result<(), Error> {
    let router = build_vercel_router();
    run(service_fn(move |req: Request| {
        let router = router.clone();
        async move { handle(router, req).await }
    }))
    .await
}

/// Semua body dialirkan per potongan. `VercelLayer` bawaan hanya melakukan ini
/// untuk JSON/SSE dan menampung video utuh di memori.
async fn handle(router: axum::Router, req: Request) -> Result<Response<ResponseBody>, Error> {
    let response = router.oneshot(req.map(Body::new)).await?;
    let (parts, body) = response.into_parts();
    // Stream harus `Sync`, jadi potongan body diteruskan lewat channel.
    let (tx, rx) = mpsc::channel::<Result<Frame<Bytes>, Error>>(8);
    tokio::spawn(async move {
        let mut chunks = body.into_data_stream();
        while let Some(chunk) = chunks.next().await {
            let frame = chunk.map(Frame::data).map_err(|e| Box::new(e) as Error);
            if tx.send(frame).await.is_err() {
                break;
            }
        }
    });
    let stream = StreamBody::new(ReceiverStream::new(rx));
    Ok(Response::from_parts(parts, stream.into()))
}
