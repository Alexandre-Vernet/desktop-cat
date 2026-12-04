// Wrappers typés des commandes Rust (src-tauri/src/system.rs).
import { invoke } from "@tauri-apps/api/core";
import type { WinRect, WorkArea } from "../world/screens";

export interface Point { x: number; y: number }

export const moveWindow = (x: number, y: number) =>
  invoke<void>("move_window", { x: Math.round(x), y: Math.round(y) });
export const getWorkAreas = () => invoke<WorkArea[]>("get_work_areas");
export const getCursorPos = () => invoke<Point>("get_cursor_pos");
export const getIdleSeconds = () => invoke<number>("get_idle_seconds");
export const getWindowsRects = () => invoke<WinRect[]>("get_windows_rects");
