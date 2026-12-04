//! Couche fine d'accès au système. Toute la logique du chat vit côté TypeScript.

use serde::Serialize;
use tauri::{AppHandle, PhysicalPosition, WebviewWindow};

#[derive(Serialize)]
pub struct WorkArea {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub scale: f64,
}

#[derive(Serialize)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

/// Déplace la fenêtre du chat (pixels physiques de l'écran virtuel).
#[tauri::command]
pub fn move_window(window: WebviewWindow, x: i32, y: i32) -> Result<(), String> {
    window
        .set_position(PhysicalPosition::new(x, y))
        .map_err(|e| e.to_string())
}

/// Zones de travail (écran moins la barre des tâches) de chaque moniteur.
#[tauri::command]
pub fn get_work_areas(window: WebviewWindow) -> Result<Vec<WorkArea>, String> {
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    Ok(monitors
        .iter()
        .map(|m| {
            let wa = m.work_area();
            WorkArea {
                x: wa.position.x,
                y: wa.position.y,
                width: wa.size.width,
                height: wa.size.height,
                scale: m.scale_factor(),
            }
        })
        .collect())
}

/// Position du curseur en pixels physiques.
#[tauri::command]
pub fn get_cursor_pos(app: AppHandle) -> Result<Point, String> {
    let p = app.cursor_position().map_err(|e| e.to_string())?;
    Ok(Point { x: p.x, y: p.y })
}

/// Secondes écoulées depuis la dernière entrée clavier/souris.
#[tauri::command]
pub fn get_idle_seconds() -> u64 {
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::System::SystemInformation::GetTickCount;
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
        let mut info = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        if GetLastInputInfo(&mut info) != 0 {
            return (GetTickCount().wrapping_sub(info.dwTime) / 1000) as u64;
        }
    }
    0
}

/// Empêche la fenêtre du chat de voler le focus clavier (WS_EX_NOACTIVATE).
pub fn make_non_activating(window: &WebviewWindow) {
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
        };
        if let Ok(hwnd) = window.hwnd() {
            let hwnd = hwnd.0 as windows_sys::Win32::Foundation::HWND;
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            SetWindowLongPtrW(
                hwnd,
                GWL_EXSTYLE,
                style | (WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW) as isize,
            );
        }
    }
    #[cfg(not(windows))]
    let _ = window;
}

/// Une application plein écran (jeu, film, présentation) est-elle au premier plan ?
pub fn is_fullscreen_app() -> bool {
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::UI::Shell::{
            SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE,
            QUNS_RUNNING_D3D_FULL_SCREEN,
        };
        let mut state = 0;
        if SHQueryUserNotificationState(&mut state) == 0 {
            return state == QUNS_BUSY
                || state == QUNS_RUNNING_D3D_FULL_SCREEN
                || state == QUNS_PRESENTATION_MODE;
        }
    }
    false
}
