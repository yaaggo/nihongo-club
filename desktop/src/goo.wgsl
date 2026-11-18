// Gota (goo): união suave das distâncias de até 8 retângulos arredondados (em pixels da tela), com borda de 1 px.
// Mesma união suave de `smin` em goo.rs.

struct Uniforms {
    rects: array<vec4<f32>, 8>,   // min.x, min.y, max.x, max.y
    radii: array<vec4<f32>, 2>,   // raio de cada forma (8 valores)
    fill: vec4<f32>,              // cor pré-multiplicada
    stroke: vec4<f32>,            // cor pré-multiplicada da borda
    params: vec4<f32>,            // quantidade, k (pixels), largura da borda (pixels), -
};

@group(0) @binding(0) var<uniform> u: Uniforms;

@vertex
fn vs_main(@builtin(vertex_index) i: u32) -> @builtin(position) vec4<f32> {
    // Um triângulo que cobre a área do desenho inteira (a área é recortada pelo egui).
    var p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
    return vec4<f32>(p[i], 0.0, 1.0);
}

fn sd_rrect(p: vec2<f32>, mn: vec2<f32>, mx: vec2<f32>, r: f32) -> f32 {
    let c = (mn + mx) * 0.5;
    let h = (mx - mn) * 0.5;
    let rr = min(r, min(h.x, h.y));
    let q = abs(p - c) - h + vec2<f32>(rr, rr);
    return length(max(q, vec2<f32>(0.0, 0.0))) + min(max(q.x, q.y), 0.0) - rr;
}

fn smin(a: f32, b: f32, k: f32) -> f32 {
    let h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

fn radius(i: u32) -> f32 {
    let v = u.radii[i / 4u];
    let j = i % 4u;
    if (j == 0u) { return v.x; }
    if (j == 1u) { return v.y; }
    if (j == 2u) { return v.z; }
    return v.w;
}

@fragment
fn fs_main(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
    let p = pos.xy;
    let n = u32(u.params.x);
    var d = 1e9;
    for (var i = 0u; i < n; i = i + 1u) {
        let r = u.rects[i];
        d = smin(d, sd_rrect(p, r.xy, r.zw, radius(i)), u.params.y);
    }
    let cover = clamp(0.5 - d, 0.0, 1.0);
    let w = u.params.z;
    let edge = clamp(1.0 - abs(d + w * 0.5) / (w * 0.5 + 0.5), 0.0, 1.0);
    let c = mix(u.fill, u.stroke, edge * u.stroke.a);
    return c * cover;
}
