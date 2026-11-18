//! Gota (goo) entre formas arredondadas, como o filtro goo do menu da foto do site: as formas se fundem quando estão
//! a menos de ~16 px uma da outra. Desenhado por um sombreador wgpu (`goo.wgsl`) com a união suave (`smooth min`) das
//! distâncias de cada retângulo arredondado, sem desfoque. Sem o sombreador (placa sem suporte ou `NIHONGO_NO_GOO=1`),
//! cada forma é desenhada sozinha, sem a gota.

use eframe::egui_wgpu::{self, wgpu};
use egui::{Color32, Painter, Rect};
use std::sync::atomic::{AtomicBool, Ordering};

static AVAILABLE: AtomicBool = AtomicBool::new(false);
/// A tela usa cores lineares (formato sRGB): as cores vão convertidas para o sombreador.
static SRGB_TARGET: AtomicBool = AtomicBool::new(false);

/// Até 8 formas por desenho.
pub const MAX_SHAPES: usize = 8;
/// Distância em que as formas começam a se fundir (pontos).
pub const MELT: f32 = 16.0;

#[derive(Clone, Copy, Debug)]
pub struct GooShape { pub rect: Rect, pub radius: f32 }

/// União suave polinomial: igual à do `goo.wgsl` (mantidas iguais; o teste confere esta).
#[cfg_attr(not(test), allow(dead_code))]
pub fn smin(a: f32, b: f32, k: f32) -> f32 {
    let h = (k - (a - b).abs()).max(0.0) / k;
    a.min(b) - h * h * k * 0.25
}

pub fn available() -> bool { AVAILABLE.load(Ordering::Relaxed) }

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Uniforms { rects: [[f32; 4]; MAX_SHAPES], radii: [[f32; 4]; 2], fill: [f32; 4], stroke: [f32; 4], params: [f32; 4] }

impl Uniforms {
    fn bytes(&self) -> &[u8] {
        // Só `f32` em `repr(C)`, sem preenchimento: pode ser lido como bytes.
        unsafe { std::slice::from_raw_parts(self as *const Self as *const u8, std::mem::size_of::<Self>()) }
    }
}

struct GooResources { pipeline: wgpu::RenderPipeline, bind_group: wgpu::BindGroup, buffer: wgpu::Buffer }

/// Cria o sombreador uma vez, ao abrir. Sem wgpu (ou `NIHONGO_NO_GOO=1`), fica sem gota.
pub fn init(render_state: Option<&egui_wgpu::RenderState>) {
    if std::env::var("NIHONGO_NO_GOO").is_ok_and(|v| v == "1") { return; }
    let Some(rs) = render_state else { return };
    let device = &rs.device;
    let shader = device.create_shader_module(wgpu::ShaderModuleDescriptor { label: Some("goo"), source: wgpu::ShaderSource::Wgsl(include_str!("goo.wgsl").into()) });
    let layout = device.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {
        label: Some("goo"),
        entries: &[wgpu::BindGroupLayoutEntry {
            binding: 0, visibility: wgpu::ShaderStages::VERTEX_FRAGMENT,
            ty: wgpu::BindingType::Buffer { ty: wgpu::BufferBindingType::Uniform, has_dynamic_offset: false, min_binding_size: None }, count: None,
        }],
    });
    let pipeline_layout = device.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor { label: Some("goo"), bind_group_layouts: &[&layout], push_constant_ranges: &[] });
    let pipeline = device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
        label: Some("goo"),
        layout: Some(&pipeline_layout),
        vertex: wgpu::VertexState { module: &shader, entry_point: "vs_main", buffers: &[], compilation_options: Default::default() },
        fragment: Some(wgpu::FragmentState {
            module: &shader, entry_point: "fs_main", compilation_options: Default::default(),
            targets: &[Some(wgpu::ColorTargetState { format: rs.target_format, blend: Some(wgpu::BlendState::PREMULTIPLIED_ALPHA_BLENDING), write_mask: wgpu::ColorWrites::ALL })],
        }),
        primitive: wgpu::PrimitiveState::default(),
        depth_stencil: None,
        multisample: wgpu::MultisampleState::default(),
        multiview: None,
        cache: None,
    });
    let buffer = device.create_buffer(&wgpu::BufferDescriptor { label: Some("goo"), size: std::mem::size_of::<Uniforms>() as u64, usage: wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST, mapped_at_creation: false });
    let bind_group = device.create_bind_group(&wgpu::BindGroupDescriptor { label: Some("goo"), layout: &layout, entries: &[wgpu::BindGroupEntry { binding: 0, resource: buffer.as_entire_binding() }] });
    rs.renderer.write().callback_resources.insert(GooResources { pipeline, bind_group, buffer });
    SRGB_TARGET.store(rs.target_format.is_srgb(), Ordering::Relaxed);
    AVAILABLE.store(true, Ordering::Relaxed);
}

struct GooCallback { u: Uniforms }

impl egui_wgpu::CallbackTrait for GooCallback {
    fn prepare(&self, _device: &wgpu::Device, queue: &wgpu::Queue, _sd: &egui_wgpu::ScreenDescriptor, _enc: &mut wgpu::CommandEncoder, res: &mut egui_wgpu::CallbackResources) -> Vec<wgpu::CommandBuffer> {
        if let Some(r) = res.get::<GooResources>() { queue.write_buffer(&r.buffer, 0, self.u.bytes()); }
        Vec::new()
    }
    fn paint(&self, _info: egui::PaintCallbackInfo, pass: &mut wgpu::RenderPass<'static>, res: &egui_wgpu::CallbackResources) {
        let Some(r) = res.get::<GooResources>() else { return };
        pass.set_pipeline(&r.pipeline);
        pass.set_bind_group(0, &r.bind_group, &[]);
        pass.draw(0..3, 0..1);
    }
}

fn rgba(c: Color32) -> [f32; 4] {
    let [r, g, b, a] = c.to_array();
    if SRGB_TARGET.load(Ordering::Relaxed) {
        let lin = |v: u8| { let v = v as f32 / 255.0; if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) } };
        [lin(r), lin(g), lin(b), a as f32 / 255.0]
    } else { [r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0, a as f32 / 255.0] }
}

/// Desenha as formas fundidas (até 8, uma vez por quadro). Sem o sombreador, cada forma sozinha.
pub fn paint_goo(painter: &Painter, shapes: &[GooShape], fill: Color32, stroke: Color32) {
    if shapes.is_empty() { return; }
    if !available() {
        for s in shapes { painter.rect_filled(s.rect, s.radius, fill); painter.rect_stroke(s.rect, s.radius, egui::Stroke::new(1.0_f32, stroke)); }
        return;
    }
    let ppp = painter.ctx().pixels_per_point();
    let mut u = Uniforms::default();
    let n = shapes.len().min(MAX_SHAPES);
    for (i, s) in shapes.iter().take(n).enumerate() {
        u.rects[i] = [s.rect.min.x * ppp, s.rect.min.y * ppp, s.rect.max.x * ppp, s.rect.max.y * ppp];
        u.radii[i / 4][i % 4] = s.radius * ppp;
    }
    u.fill = rgba(fill);
    u.stroke = rgba(stroke);
    u.params = [n as f32, MELT * ppp, ppp, 0.0];
    let area = shapes.iter().take(n).fold(Rect::NOTHING, |a, s| a.union(s.rect)).expand(MELT + 2.0);
    painter.add(egui_wgpu::Callback::new_paint_callback(area, GooCallback { u }));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uniao_suave() {
        assert!(smin(0.0, 0.0, MELT) < 0.0, "duas bordas juntas incham (a ponte da gota)");
        assert_eq!(smin(5.0, 100.0, MELT), 5.0, "longe: só a mais perto conta");
        for (a, b) in [(1.0, 2.0), (-3.0, 4.0), (10.0, 12.0)] { assert!(smin(a, b, MELT) <= a.min(b)); }
    }
}
