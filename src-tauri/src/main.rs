// Pas de console en release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod system;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, Wry,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Raccourcis essayés dans l'ordre : le premier libre est retenu.
const SHORTCUTS: [(Modifiers, Code, &str); 3] = [
    (Modifiers::CONTROL.union(Modifiers::ALT), Code::KeyM, "Ctrl+Alt+M"),
    (Modifiers::CONTROL.union(Modifiers::ALT).union(Modifiers::SHIFT), Code::KeyM, "Ctrl+Alt+Shift+M"),
    (Modifiers::CONTROL.union(Modifiers::ALT), Code::KeyK, "Ctrl+Alt+K"),
];

/// Tailles proposées : un pixel du sprite = N pixels logiques.
const SCALES: [u32; 3] = [2, 3, 4];

/// Pelages proposés (id, libellé) — les couleurs sont définies côté front (src/coats.ts).
const COATS: [(&str, &str); 6] = [
    ("roux", "Roux"),
    ("noir", "Noir"),
    ("gris", "Gris"),
    ("blanc", "Blanc"),
    ("creme", "Crème"),
    ("chocolat", "Chocolat"),
];

/// Emplacements de l'arbre à chat (id, libellé).
const TREES: [(&str, &str); 3] = [("left", "À gauche"), ("right", "À droite"), ("off", "Pas d'arbre")];

/// Fenêtres annexes, cachées avec le chat.
const ANNEXES: [&str; 6] = ["bowl", "laser", "toy", "tree", "butterfly", "bubble"];

/// Le chat est visible si l'utilisateur ne l'a pas caché ET qu'aucune app n'est en plein écran.
#[derive(Default)]
struct Visibility {
    user_hidden: AtomicBool,
    fullscreen: AtomicBool,
    shown: AtomicBool,
    /// Le front a dessiné sa première frame (évite un flash blanc).
    ready: AtomicBool,
}

/// Raccourci « Cacher / Afficher » retenu (None si aucun n'est libre).
struct ShortcutLabel(Option<&'static str>);

/// Éléments du menu systray mis à jour depuis le front.
struct TrayItems {
    sound: CheckMenuItem<Wry>,
    basket: MenuItem<Wry>,
    scales: Vec<(u32, CheckMenuItem<Wry>)>,
    coats: Vec<(&'static str, CheckMenuItem<Wry>)>,
    trees: Vec<(&'static str, CheckMenuItem<Wry>)>,
    play: MenuItem<Wry>,
    ball: MenuItem<Wry>,
}

fn apply_visibility(app: &AppHandle) {
    let vis = app.state::<Visibility>();
    if !vis.ready.load(Ordering::SeqCst) {
        return;
    }
    let show = !vis.user_hidden.load(Ordering::SeqCst) && !vis.fullscreen.load(Ordering::SeqCst);
    if vis.shown.swap(show, Ordering::SeqCst) == show {
        return;
    }
    if let Some(cat) = app.get_webview_window("cat") {
        if show {
            let _ = cat.show();
            let _ = cat.set_always_on_top(true);
        } else {
            let _ = cat.hide();
            for label in ANNEXES {
                if let Some(w) = app.get_webview_window(label) {
                    let _ = w.hide();
                }
            }
        }
    }
    let _ = app.emit("visibility", show);
}

fn set_user_hidden_inner(app: &AppHandle, hidden: bool) {
    app.state::<Visibility>().user_hidden.store(hidden, Ordering::SeqCst);
    apply_visibility(app);
}

fn toggle_user_hidden(app: &AppHandle) {
    let hidden = app.state::<Visibility>().user_hidden.load(Ordering::SeqCst);
    set_user_hidden_inner(app, !hidden);
}

/// Cacher / afficher le chat à la demande de l'utilisateur (menu clic droit).
#[tauri::command]
fn set_user_hidden(app: AppHandle, hidden: bool) {
    set_user_hidden_inner(&app, hidden);
}

/// Le front signale qu'il est prêt : première apparition du chat.
#[tauri::command]
fn ready(app: AppHandle) -> Option<String> {
    let vis = app.state::<Visibility>();
    vis.fullscreen.store(system::is_fullscreen_app(), Ordering::SeqCst);
    vis.ready.store(true, Ordering::SeqCst);
    apply_visibility(&app);
    app.state::<ShortcutLabel>().0.map(String::from)
}

/// Place l'arbre à chat au niveau du bureau, derrière toutes les fenêtres.
#[tauri::command]
fn tree_to_desktop(app: AppHandle) {
    if let Some(w) = app.get_webview_window("tree") {
        system::keep_on_desktop(&w);
    }
}

/// Journal de debug du front (visible dans le terminal de `npm run tauri dev`).
#[tauri::command]
fn debug_log(line: String) {
    eprintln!("[cat] {line}");
}

/// Synchronise le systray avec l'état du front.
#[tauri::command]
fn set_tray_state(
    app: AppHandle,
    sound: bool,
    scale: u32,
    resting: bool,
    playing: bool,
    ball: bool,
    coat: String,
    tree: String,
    tooltip: String,
) -> Result<(), String> {
    let items = app.state::<Mutex<TrayItems>>();
    let items = items.lock().unwrap();
    let err = |e: tauri::Error| e.to_string();
    items.sound.set_checked(sound).map_err(err)?;
    for (s, item) in &items.scales {
        item.set_checked(*s == scale).map_err(err)?;
    }
    items
        .basket
        .set_text(if resting { "Sortir du panier" } else { "Panier — ne pas déranger (30 min)" })
        .map_err(err)?;
    for (id, item) in &items.coats {
        item.set_checked(*id == coat).map_err(err)?;
    }
    for (id, item) in &items.trees {
        item.set_checked(*id == tree).map_err(err)?;
    }
    items
        .play
        .set_text(if playing { "Arrêter de jouer" } else { "Jouer au laser (1 min)" })
        .map_err(err)?;
    items
        .ball
        .set_text(if ball { "Ranger la pelote" } else { "Lancer une pelote" })
        .map_err(err)?;
    if let Some(tray) = app.tray_by_id("main") {
        tray.set_tooltip(Some(tooltip)).map_err(err)?;
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        // Relancer l'app alors qu'elle tourne déjà : on réaffiche simplement le chat.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            set_user_hidden_inner(app, false);
        }))
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                // Un seul raccourci est enregistré : celui de « Cacher / Afficher ».
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_user_hidden(app);
                    }
                })
                .build(),
        )
        .manage(Visibility::default())
        .invoke_handler(tauri::generate_handler![
            system::move_window,
            system::get_work_areas,
            system::get_cursor_pos,
            system::get_idle_seconds,
            system::get_windows_rects,
            set_tray_state,
            set_user_hidden,
            tree_to_desktop,
            ready,
            debug_log,
        ])
        .setup(|app| {
            let cat = app.get_webview_window("cat").expect("fenêtre 'cat' absente");
            system::make_non_activating(&cat);
            // Gamelle, point laser, arbre, papillon : décor, les clics les traversent.
            for label in ["bowl", "laser", "tree", "butterfly"] {
                if let Some(w) = app.get_webview_window(label) {
                    system::make_non_activating(&w);
                    w.set_ignore_cursor_events(true)?;
                }
            }
            // Pelote et bulle d'accueil : ne volent pas le focus, mais restent cliquables.
            for label in ["toy", "bubble"] {
                if let Some(w) = app.get_webview_window(label) {
                    system::make_non_activating(&w);
                }
            }

            // Raccourci global : le premier qui n'est pas déjà pris par une autre app.
            let shortcut_label = SHORTCUTS.iter().find_map(|(mods, code, label)| {
                match app.global_shortcut().register(Shortcut::new(Some(*mods), *code)) {
                    Ok(()) => Some(*label),
                    Err(e) => {
                        eprintln!("Raccourci {label} indisponible : {e}");
                        None
                    }
                }
            });
            app.manage(ShortcutLabel(shortcut_label));

            // --- Systray ---
            let feed = MenuItem::with_id(app, "feed", "Nourrir", true, None::<&str>)?;
            let basket = MenuItem::with_id(app, "basket", "Panier — ne pas déranger (30 min)", true, None::<&str>)?;
            let scale_items = SCALES
                .iter()
                .map(|s| {
                    let label = match s { 2 => "Petit (×2)", 3 => "Moyen (×3)", _ => "Grand (×4)" };
                    CheckMenuItem::with_id(app, format!("scale:{s}"), label, true, *s == 4, None::<&str>)
                        .map(|item| (*s, item))
                })
                .collect::<Result<Vec<_>, _>>()?;
            let size_refs: Vec<&dyn tauri::menu::IsMenuItem<Wry>> =
                scale_items.iter().map(|(_, i)| i as &dyn tauri::menu::IsMenuItem<Wry>).collect();
            let size = Submenu::with_items(app, "Taille", true, &size_refs)?;
            let coat_items = COATS
                .iter()
                .map(|(id, label)| {
                    CheckMenuItem::with_id(app, format!("coat:{id}"), *label, true, *id == "roux", None::<&str>)
                        .map(|item| (*id, item))
                })
                .collect::<Result<Vec<_>, _>>()?;
            let coat_refs: Vec<&dyn tauri::menu::IsMenuItem<Wry>> =
                coat_items.iter().map(|(_, i)| i as &dyn tauri::menu::IsMenuItem<Wry>).collect();
            let coat = Submenu::with_items(app, "Pelage", true, &coat_refs)?;
            let tree_items = TREES
                .iter()
                .map(|(id, label)| {
                    CheckMenuItem::with_id(app, format!("tree:{id}"), *label, true, *id == "right", None::<&str>)
                        .map(|item| (*id, item))
                })
                .collect::<Result<Vec<_>, _>>()?;
            let tree_refs: Vec<&dyn tauri::menu::IsMenuItem<Wry>> =
                tree_items.iter().map(|(_, i)| i as &dyn tauri::menu::IsMenuItem<Wry>).collect();
            let tree = Submenu::with_items(app, "Arbre à chat", true, &tree_refs)?;
            let help = MenuItem::with_id(app, "help", "Aide…", true, None::<&str>)?;
            let play = MenuItem::with_id(app, "play", "Jouer au laser (1 min)", true, None::<&str>)?;
            let ball = MenuItem::with_id(app, "ball", "Lancer une pelote", true, None::<&str>)?;
            let sound = CheckMenuItem::with_id(app, "sound", "Sons", true, true, None::<&str>)?;
            let autostart_on = app.autolaunch().is_enabled().unwrap_or(false);
            let autostart = CheckMenuItem::with_id(app, "autostart", "Lancer au démarrage", true, autostart_on, None::<&str>)?;
            let toggle = MenuItem::with_id(app, "toggle", "Cacher / Afficher Pixel", true, shortcut_label)?;
            let quit = MenuItem::with_id(app, "quit", "Quitter", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &feed,
                    &play,
                    &ball,
                    &basket,
                    &PredefinedMenuItem::separator(app)?,
                    &size,
                    &coat,
                    &tree,
                    &sound,
                    &autostart,
                    &toggle,
                    &help,
                    &PredefinedMenuItem::separator(app)?,
                    &quit,
                ],
            )?;

            app.manage(Mutex::new(TrayItems {
                sound: sound.clone(),
                basket: basket.clone(),
                scales: scale_items.clone(),
                coats: coat_items.clone(),
                trees: tree_items.clone(),
                play: play.clone(),
                ball: ball.clone(),
            }));

            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Pixel")
                .menu(&menu)
                .show_menu_on_left_click(true)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "quit" => app.exit(0),
                    "toggle" => toggle_user_hidden(app),
                    "feed" => { let _ = app.emit("tray:feed", ()); }
                    "basket" => { let _ = app.emit("tray:basket", ()); }
                    "play" => { let _ = app.emit("tray:play", ()); }
                    "ball" => { let _ = app.emit("tray:ball", ()); }
                    "help" => { let _ = app.emit("tray:help", ()); }
                    "sound" => {
                        // La case vient d'être basculée par le clic.
                        let _ = app.emit("tray:sound", sound.is_checked().unwrap_or(true));
                    }
                    "autostart" => {
                        let on = autostart.is_checked().unwrap_or(false);
                        let res = if on { app.autolaunch().enable() } else { app.autolaunch().disable() };
                        if let Err(e) = res {
                            eprintln!("autostart : {e}");
                            let _ = autostart.set_checked(!on);
                        }
                    }
                    id => {
                        if let Some(s) = id.strip_prefix("scale:").and_then(|s| s.parse::<u32>().ok()) {
                            let _ = app.emit("tray:scale", s);
                        } else if let Some(c) = id.strip_prefix("coat:") {
                            let _ = app.emit("tray:coat", c.to_string());
                        } else if let Some(t) = id.strip_prefix("tree:") {
                            let _ = app.emit("tray:tree", t.to_string());
                        }
                    }
                })
                .build(app)?;

            // Thread de fond : plein écran et arbre au niveau du bureau (toutes les 2 s), always-on-top (toutes les 5 s).
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut tick: u32 = 0;
                loop {
                    std::thread::sleep(std::time::Duration::from_secs(1));
                    tick += 1;
                    if tick % 2 == 0 {
                        let fs = system::is_fullscreen_app();
                        let vis = handle.state::<Visibility>();
                        if vis.fullscreen.swap(fs, Ordering::SeqCst) != fs {
                            apply_visibility(&handle);
                        }
                        if let Some(w) = handle.get_webview_window("tree") {
                            if w.is_visible().unwrap_or(false) {
                                system::keep_on_desktop(&w);
                            }
                        }
                    }
                    if tick % 5 == 0 {
                        for label in ["cat", "bowl", "laser", "toy", "butterfly", "bubble"] {
                            if let Some(w) = handle.get_webview_window(label) {
                                if w.is_visible().unwrap_or(false) {
                                    let _ = w.set_always_on_top(true);
                                }
                            }
                        }
                    }
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("erreur au lancement de Desktop Cat");
}
