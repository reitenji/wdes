use std::fs;
use std::path::Path;
use std::thread;

use tiny_http::{Header, Response, Server, StatusCode};

/// Serve a single test page. Read it again on each request so a baseline
/// and a changed page can share one origin and policy.
pub fn serve(file: &Path, port: u16) -> String {
    let file = file.to_owned();
    let page = format!("/{}", file.file_name().unwrap().to_str().unwrap());
    let server = Server::http(("127.0.0.1", port)).expect("Cannot start fixture server");
    let origin = format!("http://{}", server.server_addr());
    thread::spawn(move || {
        for request in server.incoming_requests() {
            let path = request.url().split('?').next().unwrap_or_default();
            if path != page {
                let _ = request.respond(Response::empty(StatusCode(404)));
                continue;
            }
            let Ok(data) = fs::read(&file) else {
                let _ = request.respond(Response::empty(StatusCode(500)));
                continue;
            };
            let response = Response::from_data(data)
                .with_header(
                    Header::from_bytes("Content-Type", "text/html; charset=utf-8").unwrap(),
                )
                .with_header(Header::from_bytes("Cache-Control", "no-store").unwrap());
            let _ = request.respond(response);
        }
    });
    origin
}
