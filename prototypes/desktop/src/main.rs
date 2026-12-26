// Throwaway desktop wrapper for the City Salvage demos: it only opens dist/index.html in a window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("could not start the demo window");
}
