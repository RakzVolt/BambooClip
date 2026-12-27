use tikdl_server::{build_vercel_router, restore_vercel_path};
use tower::util::MapRequestLayer;
use tower::ServiceBuilder;
use vercel_runtime::axum::VercelLayer;
use vercel_runtime::{run, Error};

#[tokio::main]
async fn main() -> Result<(), Error> {
    let app = ServiceBuilder::new()
        .layer(VercelLayer::new())
        .layer(MapRequestLayer::new(restore_vercel_path))
        .service(build_vercel_router());
    run(app).await
}
