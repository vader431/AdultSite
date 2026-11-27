#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Deserialize;
use std::fs::{self, OpenOptions};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager, RunEvent,
};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)]
struct StudioConfig {
    id: String,
    name: String,
    folder: String,
    port: u16,
    vault_code: String,
    #[serde(default)]
    is_hub: bool,
}

impl Default for StudioConfig {
    fn default() -> Self {
        Self {
            id: "itc".to_string(),
            name: "InTheCrack Cinema".to_string(),
            folder: "AdultSite".to_string(),
            port: 3000,
            vault_code: "ITC".to_string(),
            is_hub: false,
        }
    }
}

struct ServerChildren(Mutex<Vec<Child>>);

/// Strip Windows extended-length UNC prefix (`\\?\`) so Node.js & CreateProcess resolve paths cleanly
fn clean_win_path(p: &Path) -> PathBuf {
    let s = p.to_string_lossy();
    if let Some(stripped) = s.strip_prefix(r"\\?\") {
        PathBuf::from(stripped)
    } else {
        p.to_path_buf()
    }
}

fn is_port_open(port: u16) -> bool {
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    TcpStream::connect_timeout(&addr, Duration::from_millis(200)).is_ok()
}

fn load_studio_config(app: &tauri::AppHandle) -> StudioConfig {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(clean_win_path(&res_dir).join("studio.config.json"));
    }
    if let Ok(exe_dir) = std::env::current_exe() {
        if let Some(parent) = exe_dir.parent() {
            candidates.push(clean_win_path(parent).join("studio.config.json"));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("studio.config.json"));
        candidates.push(cwd.join("src-tauri").join("studio.config.json"));
    }

    for path in candidates {
        if path.exists() {
            if let Ok(raw) = fs::read_to_string(&path) {
                if let Ok(cfg) = serde_json::from_str::<StudioConfig>(&raw) {
                    return cfg;
                }
            }
        }
    }
    StudioConfig::default()
}

fn find_node_executable(app: &tauri::AppHandle) -> PathBuf {
    #[cfg(target_os = "windows")]
    let bin_name = "node.exe";
    #[cfg(not(target_os = "windows"))]
    let bin_name = "node";

    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let clean_exe_dir = clean_win_path(exe_dir);
            let sidecar_exe = clean_exe_dir.join(bin_name);
            if sidecar_exe.exists() {
                return sidecar_exe;
            }
            let triple_exe = clean_exe_dir.join("node-x86_64-pc-windows-msvc.exe");
            if triple_exe.exists() {
                return triple_exe;
            }
        }
    }
    if let Ok(res_dir) = app.path().resource_dir() {
        let res_node = clean_win_path(&res_dir).join("binaries").join(bin_name);
        if res_node.exists() {
            return res_node;
        }
    }
    PathBuf::from("node")
}

fn find_server_root(app: &tauri::AppHandle, studio_folder: &str) -> Option<(PathBuf, Option<PathBuf>)> {
    // 1. Check bundled server-bundle inside resource_dir (Production Installer)
    if let Ok(res_dir) = app.path().resource_dir() {
        let bundled_root = clean_win_path(&res_dir).join("server-bundle");
        let bundled_entry = bundled_root.join(studio_folder).join("server").join("app.js");
        if bundled_entry.exists() {
            let node_modules = bundled_root.join("node_modules");
            return Some((
                bundled_entry,
                if node_modules.exists() {
                    Some(node_modules)
                } else {
                    None
                },
            ));
        }
    }

    // 2. Fallback: Development workspace parent directories
    let mut dev_roots: Vec<PathBuf> = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        dev_roots.push(cwd.clone());
        if let Some(p1) = cwd.parent() {
            dev_roots.push(p1.to_path_buf());
            if let Some(p2) = p1.parent() {
                dev_roots.push(p2.to_path_buf());
            }
        }
    }

    for root in dev_roots {
        let entry = root.join(studio_folder).join("server").join("app.js");
        if entry.exists() {
            let nm = root.join("node_modules");
            return Some((entry, if nm.exists() { Some(nm) } else { None }));
        }
    }

    None
}

fn spawn_studio_server(app: &tauri::AppHandle, cfg: &StudioConfig, log_file_path: &Path) -> Result<Option<Child>, String> {
    if is_port_open(cfg.port) {
        return Ok(None);
    }

    let (entry_js, node_modules_opt) = find_server_root(app, &cfg.folder)
        .ok_or_else(|| format!("Server entrypoint not found for studio folder '{}'", cfg.folder))?;
    let node_bin = find_node_executable(app);
    let working_dir = entry_js.parent().and_then(|p| p.parent()).unwrap_or_else(|| Path::new("."));

    // Ensure writable per-user data/cache/config directories in AppLocalData (Program Files is read-only)
    let app_data_base = app
        .path()
        .app_local_data_dir()
        .map(|p| clean_win_path(&p))
        .unwrap_or_else(|_| working_dir.to_path_buf());

    let data_dir = app_data_base.join("data");
    let cache_dir = app_data_base.join("cache");
    let media_dir = app_data_base.join("media");
    let config_path = app_data_base.join("config.json");

    let _ = fs::create_dir_all(&data_dir);
    let _ = fs::create_dir_all(&cache_dir);
    let _ = fs::create_dir_all(&media_dir);
    if let Some(log_parent) = log_file_path.parent() {
        let _ = fs::create_dir_all(log_parent);
    }

    let exe_path_str = std::env::current_exe()
        .map(|p| clean_win_path(&p).to_string_lossy().into_owned())
        .unwrap_or_default();

    let mut cmd = Command::new(&node_bin);
    cmd.arg(&entry_js)
        .current_dir(working_dir)
        .env("PORT", cfg.port.to_string())
        .env("HOST", "127.0.0.1")
        .env("ENFORCE_LICENSE", "true")
        .env("STUDIOSITES_CLIENT", "desktop")
        .env("STUDIOSITES_EXE_PATH", &exe_path_str)
        .env("STUDIOSITES_APP_NAME", &cfg.name)
        .env("STUDIOSITES_APP_ID", &cfg.id)
        .env("DATA_DIR", &data_dir)
        .env("CACHE_DIR", &cache_dir)
        .env("MEDIA_DIR", &media_dir)
        .env("CONFIG_PATH", &config_path)
        .stdin(Stdio::null());

    if let Ok(log_out) = OpenOptions::new().create(true).write(true).truncate(true).open(log_file_path) {
        if let Ok(log_err) = log_out.try_clone() {
            cmd.stdout(Stdio::from(log_out));
            cmd.stderr(Stdio::from(log_err));
        } else {
            cmd.stdout(Stdio::null());
            cmd.stderr(Stdio::null());
        }
    } else {
        cmd.stdout(Stdio::null());
        cmd.stderr(Stdio::null());
    }

    if let Some(nm) = node_modules_opt {
        cmd.env("NODE_PATH", nm);
    }

    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd.spawn()
        .map(Some)
        .map_err(|e| format!("Failed to spawn Node ({:?}): {}", node_bin, e))
}

fn main() {
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
        if std::env::var_os("WEBKIT_DISABLE_COMPOSITING_MODE").is_none() {
            std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
        }
        if std::env::var_os("GTK_THEME").is_none() {
            std::env::set_var("GTK_THEME", "Adwaita:dark");
        }
    }

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .manage(ServerChildren(Mutex::new(Vec::new())))
        .setup(|app| {
            let handle = app.handle().clone();
            let cfg = load_studio_config(&handle);

            // Update window title to studio name
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title(&cfg.name);
            }

            // Build native system tray menu
            let show_i = MenuItem::with_id(app, "show", format!("Open {}", cfg.name), true, None::<&str>)?;
            let admin_i = MenuItem::with_id(app, "admin", "Open Admin Panel", true, None::<&str>)?;
            let fullscreen_i = MenuItem::with_id(app, "fullscreen", "Toggle Fullscreen (F11)", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &admin_i, &fullscreen_i, &quit_i])?;

            let port_for_menu = cfg.port;
            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip(&cfg.name)
                .menu(&menu)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "admin" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let admin_url = format!("http://127.0.0.1:{}/admin?client=desktop", port_for_menu);
                            let _ = w.eval(&format!("window.location.href = '{}';", admin_url));
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "fullscreen" => {
                        if let Some(w) = app.get_webview_window("main") {
                            if let Ok(is_fs) = w.is_fullscreen() {
                                let _ = w.set_fullscreen(!is_fs);
                            }
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app);

            let log_path = handle
                .path()
                .app_local_data_dir()
                .map(|p| clean_win_path(&p).join("logs").join("server.log"))
                .unwrap_or_else(|_| PathBuf::from("server.log"));

            // Spawn Express server and wait for port entirely off the GTK/main thread
            let nav_handle = handle.clone();
            let cfg_clone = cfg.clone();
            let target_port = cfg.port;
            thread::spawn(move || {
                let spawn_err: Option<String> = match spawn_studio_server(&nav_handle, &cfg_clone, &log_path) {
                    Ok(Some(child)) => {
                        let state = nav_handle.state::<ServerChildren>();
                        if let Ok(mut guard) = state.0.lock() {
                            guard.push(child);
                        };
                        None
                    }
                    Ok(None) => None,
                    Err(e) => Some(e),
                };

                let mut ready = false;
                if spawn_err.is_none() {
                    for _ in 0..60 {
                        if is_port_open(target_port) {
                            ready = true;
                            break;
                        }
                        thread::sleep(Duration::from_millis(250));
                    }
                }

                let ui_handle = nav_handle.clone();
                let _ = nav_handle.run_on_main_thread(move || {
                    if let Some(window) = ui_handle.get_webview_window("main") {
                        if ready {
                            let target_url = format!("http://127.0.0.1:{}?client=desktop", target_port);
                            if let Ok(parsed) = target_url.parse() {
                                let _ = window.navigate(parsed);
                            }
                        } else {
                            let log_tail = fs::read_to_string(&log_path).unwrap_or_default();
                            let err_msg = spawn_err.unwrap_or_else(|| {
                                format!("Server failed to start on port {} within 15s.\n\nLog ({}):\n{}", target_port, log_path.display(), log_tail)
                            });
                            let escaped = serde_json::to_string(&err_msg).unwrap_or_else(|_| "\"Server startup error\"".to_string());
                            let _ = window.eval(&format!(
                                "document.body.innerHTML = '<div style=\"padding:32px;max-width:760px;font-family:monospace;color:#f87171;\"><h2>Startup Error</h2><pre style=\"white-space:pre-wrap;background:#0f172a;padding:16px;border-radius:8px;color:#e2e8f0;\">' + {} + '</pre></div>';",
                                escaped
                            ));
                        }
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                });
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building StudioSites desktop application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            let state = app_handle.state::<ServerChildren>();
            if let Ok(mut guard) = state.0.lock() {
                for mut child in guard.drain(..) {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            };
        }
    });
}
