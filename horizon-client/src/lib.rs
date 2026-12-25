use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};

use mod_api::client::widgets::{Button, Outcome, TextField, WidgetId, Widgets};
use mod_api::{
    ClientHost, ClientTickPreEvent, Corner, Flow, Hooks, InputKeyEvent, KeyAction,
    RegistrationContext, Registrar, RenderFramePreEvent, RenderGuiPostEvent,
    ScreenCharTypedPreEvent, ScreenKeyPressedPreEvent, ScreenMouseButtonPressedPreEvent,
    ScreenMouseButtonReleasedPreEvent, ScreenMouseDraggedPreEvent, ScreenRenderPostEvent,
    SettingSpec, Text,
};

const ID: &str = "nexora_client";
const PANEL: u32 = 0xE8171428;
const EDGE: u32 = 0xFF956BFF;
const WHITE: u32 = 0xFFF7F2FF;
const MUTED: u32 = 0xFFBDB2D2;
const VISUAL_MODULES: [&str; 8] = [
    "FPS Counter",
    "NEXORA Branding",
    "HUD Corner",
    "Glass Highlight",
    "Coordinates HUD",
    "Direction HUD",
    "Status Effects",
    "World Information",
];

const CORNERS: [Corner; 4] = [
    Corner::TopLeft,
    Corner::TopRight,
    Corner::BottomLeft,
    Corner::BottomRight,
];

fn settings() -> [SettingSpec; 5] {
    [
        SettingSpec::toggle("show_hud", "NEXORA: Show HUD", true),
        SettingSpec::toggle("show_brand", "NEXORA: Show brand", true),
        SettingSpec::toggle("show_fps", "NEXORA: Show FPS", true),
        SettingSpec::choice(
            "profile",
            "NEXORA: Profile",
            ["Local", "Multiplayer"].map(str::to_owned),
            0,
        ),
        SettingSpec::choice(
            "corner",
            "NEXORA: HUD corner",
            ["Top left", "Top right", "Bottom left", "Bottom right"]
                .map(str::to_owned),
            1,
        ),
    ]
}

#[derive(Default)]
struct State {
    elapsed: f64,
    frames: u32,
    fps: u32,
    updated_at: f64,
}

impl State {
    fn frame(&mut self, seconds: f64) {
        self.elapsed += seconds;
        self.frames = self.frames.saturating_add(1);
        if self.elapsed - self.updated_at >= 1.0 {
            self.fps = self.frames;
            self.frames = 0;
            self.updated_at = self.elapsed;
        }
    }
}

struct Menu {
    widgets: Widgets,
    visual: WidgetId,
    hud: WidgetId,
    render: WidgetId,
    settings: WidgetId,
    toggle_brand: WidgetId,
    toggle_fps: WidgetId,
    toggle_blur: WidgetId,
    cycle_corner: WidgetId,
    search: WidgetId,
    done: WidgetId,
    profile_toggle: WidgetId,
    page: usize,
    local_profile: bool,
    hud_corner: usize,
    brand: bool,
    fps: bool,
    blur: bool,
}

impl Menu {
    fn new(width: f32, height: f32) -> Self {
        let w = 300.0_f32.min((width - 16.0).max(220.0));
        let x = ((width - w) / 2.0).max(8.0);
        let y = ((height - 250.0) / 2.0).max(8.0);
        let mut widgets = Widgets::new();
        let visual = widgets.add_button(Button::new([x + 12.0, y + 38.0, 64.0, 22.0], Text::literal("Visual")));
        let hud = widgets.add_button(Button::new([x + 80.0, y + 38.0, 54.0, 22.0], Text::literal("HUD")));
        let render = widgets.add_button(Button::new([x + 138.0, y + 38.0, 62.0, 22.0], Text::literal("Render")));
        let settings = widgets.add_button(Button::new([x + 204.0, y + 38.0, 84.0, 22.0], Text::literal("Settings")));
        let toggle_brand = widgets.add_button(Button::new([x + 12.0, y + 82.0, w - 24.0, 24.0], Text::literal("Toggle NEXORA label")));
        let toggle_fps = widgets.add_button(Button::new([x + 12.0, y + 112.0, w - 24.0, 24.0], Text::literal("Toggle FPS counter")));
        let toggle_blur = widgets.add_button(Button::new([x + 12.0, y + 142.0, w - 24.0, 24.0], Text::literal("Toggle glass highlight")));
        let cycle_corner = widgets.add_button(Button::new([x + 12.0, y + 214.0, 100.0, 24.0], Text::literal("Move HUD to next corner")));
        let search = widgets.add_text_field(TextField::new([x + 12.0, y + 176.0, w - 24.0, 22.0], 48));
        if let Some(field) = widgets.text_field_mut(search) { field.suggestion = Some("Search visual modules...".to_owned()); }
        let profile_toggle = widgets.add_button(Button::new([x + w - 104.0, y + 8.0, 92.0, 22.0], Text::literal("Switch profile")));
        let done = widgets.add_button(Button::new([x + w - 88.0, y + 214.0, 76.0, 24.0], Text::literal("Close")));
        Self { widgets, visual, hud, render, settings, toggle_brand, toggle_fps, toggle_blur, cycle_corner, search, done, profile_toggle, page: 0, local_profile: true, hud_corner: 1, brand: true, fps: true, blur: true }
    }
}

#[derive(Default)]
struct Nexora {
    state: Mutex<State>,
    menu: Mutex<Option<Menu>>,
    close: AtomicBool,
}

impl Nexora {
    fn input(&self, host: &dyn ClientHost, input: impl FnOnce(&mut Widgets) -> Outcome) -> Flow {
        if host.mod_screen() != Some(ID) {
            return Flow::Continue;
        }
        let mut guard = self.menu.lock().unwrap_or_else(|e| e.into_inner());
        let Some(menu) = guard.as_mut() else { return Flow::Continue; };
        let outcome = input(&mut menu.widgets);
        if let Outcome::Pressed(id) = outcome {
            if id == menu.visual { menu.page = 0; }
            else if id == menu.hud { menu.page = 1; }
            else if id == menu.render { menu.page = 2; }
            else if id == menu.settings { menu.page = 3; }
            else if id == menu.toggle_brand { menu.brand = !menu.brand; }
            else if id == menu.toggle_fps { menu.fps = !menu.fps; }
            else if id == menu.toggle_blur { menu.blur = !menu.blur; }
            else if id == menu.cycle_corner {
                menu.hud_corner = (menu.hud_corner + 1) % CORNERS.len();
                host.set_setting(ID, "corner", &menu.hud_corner.to_string());
            }
            else if id == menu.profile_toggle {
                menu.local_profile = !menu.local_profile;
                host.set_setting(ID, "profile", if menu.local_profile { "0" } else { "1" });
            }
            else if id == menu.done { self.close.store(true, Ordering::Relaxed); }
        }
        if outcome.handled() { Flow::Cancel } else { Flow::Continue }
    }
}

#[mod_api::horizon_mod]
impl Hooks for Nexora {
    fn register(&self, registrar: &mut dyn Registrar, _: &RegistrationContext) {
        for setting in settings() { let _ = registrar.register_setting(setting); }
    }

    fn input_key(&self, host: &mut dyn ClientHost, event: &mut InputKeyEvent<'_>) {
        if event.action == KeyAction::Press
            && event.key == "key.keyboard.right.shift"
            && host.playing()
        {
            host.mod_screen_open(ID);
        }
    }

    fn client_tick_pre(&self, host: &mut dyn ClientHost, _: &mut ClientTickPreEvent) {
        if self.close.swap(false, Ordering::Relaxed) {
            host.mod_screen_close(ID);
        }
    }

    fn render_frame_pre(&self, _: &mut dyn ClientHost, event: &mut RenderFramePreEvent) {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).frame(event.elapsed.as_secs_f64());
    }

    fn render_gui_post(&self, host: &dyn ClientHost, event: &mut RenderGuiPostEvent<'_>) {
        if !host.on(ID) || !host.setting_bool("show_hud").unwrap_or(true) { return; }
        let corner = {
            let menu = self.menu.lock().unwrap_or_else(|e| e.into_inner());
            menu.as_ref().map(|m| CORNERS[m.hud_corner]).unwrap_or(CORNERS[host.setting_choice("corner").unwrap_or(1).min(3) as usize])
        };
        if !host.native_corner_shown(corner) { return; }
        let (brand, show_fps) = {
            let menu = self.menu.lock().unwrap_or_else(|e| e.into_inner());
            menu.as_ref()
                .map(|menu| (menu.brand, menu.fps))
                .unwrap_or((
                    host.setting_bool("show_brand").unwrap_or(true),
                    host.setting_bool("show_fps").unwrap_or(true),
                ))
        };
        if !brand && !show_fps { return; }
        let fps = self.state.lock().unwrap_or_else(|e| e.into_inner()).fps;
        let title = "NEXORA";
        let detail = format!("{fps} FPS  •  HORIZON");
        let text_width = match (brand, show_fps) {
            (true, true) => event.draw.text_width(title).max(event.draw.text_width(&detail)),
            (true, false) => event.draw.text_width(title),
            (false, true) => event.draw.text_width(&detail),
            _ => 0.0,
        };
        let width = text_width + 16.0;
        let (x, y) = event.corners.place(corner, width, 30.0);
        let draw = &mut *event.draw;
        draw.fill([x, y, width, 30.0], PANEL);
        draw.fill([x, y, 2.0, 30.0], EDGE);
        if brand { draw.text(title, [x + 8.0, y + 3.0], WHITE, true); }
        if show_fps { draw.text(&detail, [x + 8.0, y + if brand { 16.0 } else { 10.0 }], MUTED, true); }
    }

    fn screen_render_post(&self, host: &dyn ClientHost, event: &mut ScreenRenderPostEvent<'_>) {
        if host.mod_screen() != Some(ID) { return; }
        let [width, height] = event.draw.size();
        let mut guard = self.menu.lock().unwrap_or_else(|e| e.into_inner());
        let menu = guard.get_or_insert_with(|| Menu::new(width, height));
        menu.hud_corner = host.setting_choice("corner").unwrap_or(1).min(3) as usize;
        menu.local_profile = host.setting_choice("profile").unwrap_or(0) == 0;
        let panel_w = 300.0_f32.min((width - 16.0).max(220.0));
        let panel_x = ((width - panel_w) / 2.0).max(8.0);
        let panel_y = ((height - 250.0) / 2.0).max(8.0);
        let panel = [panel_x, panel_y, panel_w, 250.0];
        let draw = &mut *event.draw;
        if menu.blur { draw.fill([panel_x + 2.0, panel_y + 2.0, panel_w - 4.0, 3.0], 0x22FFFFFF); }
        draw.fill_gradient(panel, 0xF51A142B, 0xF50C0A14);
        draw.fill([panel_x, panel_y, panel_w, 2.0], EDGE);
        draw.text("NEXORA CLIENT", [panel_x + 12.0, panel_y + 12.0], WHITE, true);
        let profile_name = if menu.local_profile { "PROFILE: LOCAL" } else { "PROFILE: MULTI" };
        draw.text(profile_name, [panel_x + 14.0, panel_y + 232.0], MUTED, false);
        let subtitle = match menu.page {
            0 => "Visual modules",
            1 => "HUD configuration",
            2 => "Render options",
            _ => "Client settings",
        };
        draw.text(subtitle, [panel_x + 12.0, panel_y + 66.0], MUTED, false);
        match menu.page {
            0 => {
                let query = menu.widgets.text_field(menu.search).map(|field| field.value()).unwrap_or("");
                let needle = query.trim().to_lowercase();
                let matches: Vec<&str> = VISUAL_MODULES
                    .iter()
                    .copied()
                    .filter(|name| needle.is_empty() || name.to_lowercase().contains(&needle))
                    .collect();
                let count = format!("MODULES  •  {}/{}", matches.len(), VISUAL_MODULES.len());
                draw.text(&count, [panel_x + 14.0, panel_y + 88.0], MUTED, false);
                for (index, name) in matches.iter().take(3).enumerate() {
                    let label = format!("• {name}");
                    draw.text(&label, [panel_x + 14.0, panel_y + 108.0 + index as f32 * 17.0], WHITE, false);
                }
                if matches.is_empty() {
                    draw.text("No matching modules", [panel_x + 14.0, panel_y + 112.0], MUTED, false);
                }
            },
            1 => {
                draw.text(if menu.brand { "Brand: ON" } else { "Brand: OFF" }, [panel_x + 14.0, panel_y + 87.0], WHITE, false);
                draw.text(if menu.fps { "FPS: ON" } else { "FPS: OFF" }, [panel_x + 14.0, panel_y + 117.0], WHITE, false);
                let corner = ["Top left", "Top right", "Bottom left", "Bottom right"][menu.hud_corner];
                draw.text(&format!("HUD position: {corner}"), [panel_x + 14.0, panel_y + 147.0], MUTED, false);
            }
            2 => draw.text(if menu.blur { "Glass blur: ON" } else { "Glass blur: OFF" }, [panel_x + 14.0, panel_y + 92.0], WHITE, false),
            _ => {
                draw.text("Select a profile with the top-right button.", [panel_x + 14.0, panel_y + 92.0], MUTED, false);
                draw.text(if menu.local_profile { "Local: singleplayer / LAN practice" } else { "Multiplayer: compatible HUD / visuals" }, [panel_x + 14.0, panel_y + 112.0], WHITE, false);
                draw.text("Profiles are session-only in this prototype.", [panel_x + 14.0, panel_y + 136.0], MUTED, false);
            },
        }
        let _ = menu.widgets.draw(draw, host, event.screen.mouse);
    }

    fn screen_mouse_button_pressed_pre(&self, host: &dyn ClientHost, event: &mut ScreenMouseButtonPressedPreEvent<'_>) -> Flow {
        let (at, button, modifiers) = (event.screen.mouse, event.button, event.modifiers);
        self.input(host, |w| w.mouse_pressed(host, at, button, modifiers))
    }
    fn screen_mouse_button_released_pre(&self, host: &dyn ClientHost, event: &mut ScreenMouseButtonReleasedPreEvent<'_>) -> Flow {
        let button = event.button;
        self.input(host, |w| w.mouse_released(button))
    }
    fn screen_mouse_dragged_pre(&self, host: &dyn ClientHost, event: &mut ScreenMouseDraggedPreEvent<'_>) -> Flow {
        let (at, button) = (event.screen.mouse, event.button);
        self.input(host, |w| w.mouse_dragged(host, at, button))
    }
    fn screen_key_pressed_pre(&self, host: &dyn ClientHost, event: &mut ScreenKeyPressedPreEvent<'_>) -> Flow {
        let (key, modifiers) = (event.key, event.modifiers);
        self.input(host, |w| w.key_pressed(host, key, modifiers))
    }
    fn screen_char_typed_pre(&self, host: &dyn ClientHost, event: &mut ScreenCharTypedPreEvent<'_>) -> Flow {
        let c = event.c;
        self.input(host, |w| w.char_typed(host, c))
    }
}
