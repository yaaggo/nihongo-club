//! Conversa com o site numa thread própria, para a janela nunca travar esperando a rede.
//! Usa as mesmas rotas do navegador: `POST /api/auth/login` (cookie `nihongo_session`), `GET /api/flashcards/deck`
//! e `POST /api/flashcards/review` (idempotente por `reviewId`, então reenviar é seguro).

use crate::deck::{parse_stats, FlashWord, Module, WordStat};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::mpsc::{channel, Receiver, Sender};
use std::time::Duration;

pub const COOKIE: &str = "nihongo_session";

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingReview {
    pub review_id: String,
    pub word_id: String,
    pub direction: String,
    pub value: String,
    pub correct: bool,
    pub at: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub round_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub method: Option<String>,
}

#[derive(Clone, Debug)]
pub struct Deck { pub user_id: String, pub display_name: String, pub words: Vec<FlashWord>, pub modules: Vec<Module>, pub stats: HashMap<String, WordStat> }

pub enum Request { Login { username: String, password: String }, Deck { token: String }, Review { token: String, review: PendingReview } }

pub enum Response {
    LoggedIn { token: String },
    LoginFailed(String),
    Deck(Deck),
    DeckFailed { message: String, unauthorized: bool },
    ReviewSaved(String),
    /// `drop` = o servidor recusou de vez (palavra inexistente ou bloqueada): não adianta reenviar.
    ReviewFailed { review_id: String, unauthorized: bool, drop: bool },
}

#[derive(Deserialize)]
struct ErrorBody { error: Option<String> }

pub struct Api { pub tx: Sender<Request>, pub rx: Receiver<Response> }

pub fn start(base: String, ctx: egui::Context) -> Api {
    let (tx, worker_rx) = channel::<Request>();
    let (worker_tx, rx) = channel::<Response>();
    std::thread::spawn(move || {
        let client = reqwest::blocking::Client::builder()
            .timeout(Duration::from_secs(20))
            .user_agent(concat!("NihongoClimbFlashcards/", env!("CARGO_PKG_VERSION")))
            .build()
            .expect("cliente HTTP");
        for request in worker_rx {
            let response = handle(&client, &base, request);
            if worker_tx.send(response).is_err() { break; }
            ctx.request_repaint();
        }
    });
    Api { tx, rx }
}

fn message(resp: reqwest::blocking::Response, fallback: &str) -> String {
    resp.json::<ErrorBody>().ok().and_then(|b| b.error).unwrap_or_else(|| fallback.to_string())
}

fn handle(client: &reqwest::blocking::Client, base: &str, request: Request) -> Response {
    match request {
        Request::Login { username, password } => {
            let sent = client.post(format!("{base}/api/auth/login")).json(&serde_json::json!({ "username": username, "password": password })).send();
            match sent {
                Ok(resp) if resp.status().is_success() => {
                    let token = resp.headers().get_all(reqwest::header::SET_COOKIE).iter()
                        .filter_map(|v| v.to_str().ok())
                        .find_map(|v| v.split(';').next().and_then(|kv| kv.trim().strip_prefix(&format!("{COOKIE}="))).map(str::to_string));
                    match token { Some(t) if !t.is_empty() => Response::LoggedIn { token: t }, _ => Response::LoginFailed("O servidor não devolveu a sessão.".into()) }
                }
                Ok(resp) => Response::LoginFailed(message(resp, "Usuário ou senha incorretos.")),
                Err(_) => Response::LoginFailed("Sem conexão com o NihongoClimb.".into()),
            }
        }
        Request::Deck { token } => {
            match client.get(format!("{base}/api/flashcards/deck")).header(reqwest::header::COOKIE, format!("{COOKIE}={token}")).send() {
                Ok(resp) if resp.status().is_success() => match resp.json::<serde_json::Value>() {
                    Ok(body) => {
                        let words: Vec<FlashWord> = serde_json::from_value(body["words"].clone()).unwrap_or_default();
                        let modules: Vec<Module> = serde_json::from_value(body["modules"].clone()).unwrap_or_default();
                        let display_name = body["user"]["displayName"].as_str().unwrap_or("").to_string();
                        // Dono da fila de respostas: o id da conta (o nome de usuário só se o id faltar).
                        let user = &body["user"];
                        let user_id = match (&user["id"], &user["username"]) {
                            (serde_json::Value::String(id), _) if !id.is_empty() => id.clone(),
                            (serde_json::Value::Number(id), _) => id.to_string(),
                            (_, serde_json::Value::String(name)) => format!("user:{name}"),
                            _ => String::new(),
                        };
                        Response::Deck(Deck { user_id, display_name, words, modules, stats: parse_stats(&body["stats"]) })
                    }
                    Err(_) => Response::DeckFailed { message: "Resposta inesperada do servidor.".into(), unauthorized: false },
                },
                Ok(resp) => { let unauthorized = resp.status().as_u16() == 401; Response::DeckFailed { message: message(resp, "Não foi possível carregar os flashcards."), unauthorized } }
                Err(_) => Response::DeckFailed { message: "Sem conexão com o NihongoClimb.".into(), unauthorized: false },
            }
        }
        Request::Review { token, review } => {
            let id = review.review_id.clone();
            match client.post(format!("{base}/api/flashcards/review")).header(reqwest::header::COOKIE, format!("{COOKIE}={token}")).json(&review).send() {
                Ok(resp) if resp.status().is_success() => Response::ReviewSaved(id),
                Ok(resp) => { let code = resp.status().as_u16(); Response::ReviewFailed { review_id: id, unauthorized: code == 401, drop: matches!(code, 400 | 403 | 404 | 409) } }
                Err(_) => Response::ReviewFailed { review_id: id, unauthorized: false, drop: false },
            }
        }
    }
}
