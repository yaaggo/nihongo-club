// Ícone e nome do executável no Windows.
fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/icon.ico");
        res.set("ProductName", "NihongoClimb Flashcards");
        res.set("FileDescription", "NihongoClimb Flashcards");
        res.compile().expect("ícone do executável");
    }
}
