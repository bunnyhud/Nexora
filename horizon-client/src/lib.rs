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

fn settings() -> [SettingSpec; 2] {
    [
        SettingSpec::toggle("show_hud", "nexora.setting.show_hud", true),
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

        let fps = self.state.lock().unwrap_or_else(|e| e.into_inner()).fps;
        let title = "NEXORA";
        let detail = format!("{fps} FPS  •  HORIZON");
        let draw = &mut *event.draw;
        let title_w = draw.text_width(title);
        let detail_w = draw.text_width(&detail);
        let width = title_w.max(detail_w) + PAD * 2.0;
        let (x, y) = event.corners.place(corner, width, HEIGHT);

        draw.fill([x, y, width, HEIGHT], PANEL);
        draw.fill([x, y, 2.0, HEIGHT], PANEL_EDGE);
        draw.text(title, [x + PAD + 2.0, y + 3.0], WHITE, true);
        draw.text(&detail, [x + PAD + 2.0, y + 16.0], MUTED, true);
    }
}
