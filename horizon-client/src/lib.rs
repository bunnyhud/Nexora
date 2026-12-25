use std::sync::Mutex;

use mod_api::{
    ClientHost, Corner, Hooks, Registrar, RegistrationContext, RenderFramePreEvent,
    RenderGuiPostEvent, SettingSpec,
};

const ID: &str = "nexora_client";
const PANEL: u32 = 0xE8171428;
const PANEL_EDGE: u32 = 0xFF956BFF;
const WHITE: u32 = 0xFFF7F2FF;
const MUTED: u32 = 0xFFBDB2D2;
const PAD: f32 = 6.0;
const HEIGHT: f32 = 30.0;

const CORNERS: [Corner; 4] = [
    Corner::TopLeft,
    Corner::TopRight,
    Corner::BottomLeft,
    Corner::BottomRight,
];

fn settings() -> [SettingSpec; 4] {
    [
        SettingSpec::toggle("show_hud", "nexora.setting.show_hud", true),
        SettingSpec::toggle("show_brand", "nexora.setting.show_brand", true),
        SettingSpec::toggle("show_fps", "nexora.setting.show_fps", true),
        SettingSpec::choice(
            "corner",
            "nexora.setting.corner",
            [
                "nexora.corner.top_left".to_owned(),
                "nexora.corner.top_right".to_owned(),
                "nexora.corner.bottom_left".to_owned(),
                "nexora.corner.bottom_right".to_owned(),
            ],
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

#[derive(Default)]
struct Nexora {
    state: Mutex<State>,
}

#[mod_api::horizon_mod]
impl Hooks for Nexora {
    fn register(&self, registrar: &mut dyn Registrar, _: &RegistrationContext) {
        for setting in settings() {
            let _ = registrar.register_setting(setting);
        }
    }

    fn render_frame_pre(&self, _: &mut dyn ClientHost, event: &mut RenderFramePreEvent) {
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        state.frame(event.elapsed.as_secs_f64());
    }

    fn render_gui_post(&self, host: &dyn ClientHost, event: &mut RenderGuiPostEvent<'_>) {
        if !host.on(ID) || !host.setting_bool("show_hud").unwrap_or(true) {
            return;
        }

        let corner_index = host.setting_choice("corner").unwrap_or(1).min(3) as usize;
        let corner = CORNERS[corner_index];
        if !host.native_corner_shown(corner) {
            return;
        }

        let show_brand = host.setting_bool("show_brand").unwrap_or(true);
        let show_fps = host.setting_bool("show_fps").unwrap_or(true);
        if !show_brand && !show_fps {
            return;
        }

        let fps = self.state.lock().unwrap_or_else(|e| e.into_inner()).fps;
        let title = "NEXORA";
        let detail = format!("{fps} FPS  •  HORIZON");
        let text_width = match (show_brand, show_fps) {
            (true, true) => draw_width_pair(event, title, &detail),
            (true, false) => event.draw.text_width(title),
            (false, true) => event.draw.text_width(&detail),
            (false, false) => 0.0,
        };
        let width = text_width + PAD * 2.0;
        let (x, y) = event.corners.place(corner, width, HEIGHT);

        let draw = &mut *event.draw;
        draw.fill([x, y, width, HEIGHT], PANEL);
        draw.fill([x, y, 2.0, HEIGHT], PANEL_EDGE);
        if show_brand {
            draw.text(title, [x + PAD + 2.0, y + 3.0], WHITE, true);
        }
        if show_fps {
            let detail_y = if show_brand { y + 16.0 } else { y + 10.0 };
            draw.text(&detail, [x + PAD + 2.0, detail_y], MUTED, true);
        }
    }
}

fn draw_width_pair(event: &RenderGuiPostEvent<'_>, title: &str, detail: &str) -> f32 {
    event.draw.text_width(title).max(event.draw.text_width(detail))
}
