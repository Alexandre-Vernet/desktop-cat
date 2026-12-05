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

/// Garde une fenêtre au niveau du bureau : juste au-dessus du fond d'écran et des icônes,
/// derrière toutes les autres fenêtres (l'arbre à chat). À rappeler régulièrement.
pub fn keep_on_desktop(window: &WebviewWindow) {
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM};
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            EnumWindows, FindWindowExW, GetWindow, GetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE,
            GW_HWNDPREV, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOOWNERZORDER, SWP_NOSIZE, WS_EX_TOPMOST,
        };

        // L'hôte des icônes du bureau : Progman, ou un WorkerW qui contient SHELLDLL_DefView.
        unsafe extern "system" fn find_desktop(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let class: Vec<u16> = "SHELLDLL_DefView\0".encode_utf16().collect();
            if !FindWindowExW(hwnd, std::ptr::null_mut(), class.as_ptr(), std::ptr::null()).is_null() {
                *(lparam as *mut HWND) = hwnd;
                return 0;
            }
            1
        }

        let Ok(me) = window.hwnd() else { return };
        let me = me.0 as HWND;
        let mut desktop: HWND = std::ptr::null_mut();
        EnumWindows(Some(find_desktop), &mut desktop as *mut HWND as LPARAM);
        if desktop.is_null() {
            return;
        }
        // On se glisse juste devant le bureau : derrière la fenêtre qui le précède dans l'ordre Z.
        let prev = GetWindow(desktop, GW_HWNDPREV);
        if prev == me || prev.is_null() {
            return;
        }
        if GetWindowLongPtrW(prev, GWL_EXSTYLE) as u32 & WS_EX_TOPMOST != 0 {
            return; // aucune fenêtre normale ouverte : rien à faire
        }
        SetWindowPos(me, prev, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER);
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

/// Fenêtre d'une autre application (pixels physiques).
#[derive(Serialize)]
pub struct WinRect {
    pub id: u64,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

/// Fenêtres visibles des autres applications, dans l'ordre Z (la plus en avant d'abord).
/// Leurs bords supérieurs servent de plateformes au chat.
#[tauri::command]
pub fn get_windows_rects() -> Vec<WinRect> {
    #[allow(unused_mut)]
    let mut out: Vec<WinRect> = Vec::new();
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM, RECT};
        use windows_sys::Win32::Graphics::Dwm::{
            DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS,
        };
        use windows_sys::Win32::System::Threading::GetCurrentProcessId;
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            EnumWindows, GetClassNameW, GetWindowLongPtrW, GetWindowTextLengthW,
            GetWindowThreadProcessId, IsIconic, IsWindowVisible, GWL_EXSTYLE, WS_EX_TOOLWINDOW,
        };

        unsafe extern "system" fn visit(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let out = &mut *(lparam as *mut Vec<WinRect>);
            if IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 || GetWindowTextLengthW(hwnd) == 0 {
                return 1;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(hwnd, &mut pid);
            if pid == GetCurrentProcessId() {
                return 1; // nos propres fenêtres (chat, gamelle, laser)
            }
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
            if ex & WS_EX_TOOLWINDOW != 0 {
                return 1;
            }
            // Fenêtres « fantômes » (autres bureaux virtuels, apps UWP suspendues).
            let mut cloaked = 0u32;
            DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED as u32, &mut cloaked as *mut u32 as *mut _, 4);
            if cloaked != 0 {
                return 1;
            }
            let mut class = [0u16; 64];
            let len = GetClassNameW(hwnd, class.as_mut_ptr(), class.len() as i32) as usize;
            let class = String::from_utf16_lossy(&class[..len]);
            if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd") {
                return 1;
            }
            // Cadre visible (sans l'ombre invisible de Windows 10/11).
            let mut r: RECT = std::mem::zeroed();
            if DwmGetWindowAttribute(
                hwnd,
                DWMWA_EXTENDED_FRAME_BOUNDS as u32,
                &mut r as *mut RECT as *mut _,
                std::mem::size_of::<RECT>() as u32,
            ) != 0
            {
                return 1;
            }
            let (w, h) = (r.right - r.left, r.bottom - r.top);
            if w >= 120 && h >= 60 {
                out.push(WinRect { id: hwnd as usize as u64, x: r.left, y: r.top, w, h });
            }
            1
        }

        EnumWindows(Some(visit), &mut out as *mut Vec<WinRect> as LPARAM);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Vérification manuelle : `cargo test -- --nocapture` affiche les fenêtres vues par le chat.
    #[test]
    fn lists_visible_windows() {
        let rects = get_windows_rects();
        for r in &rects {
            println!("fenêtre {:>10} : x={:>5} y={:>5} {:>5}×{:<5}", r.id, r.x, r.y, r.w, r.h);
        }
        assert!(rects.iter().all(|r| r.w >= 120 && r.h >= 60));
    }
}
