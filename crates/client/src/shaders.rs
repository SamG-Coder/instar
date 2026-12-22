//! WGSL sources, joined from shared pieces.

const HEAD: &str = "diagnostic(off, derivative_uniformity);\n";
const COMMON: &str = include_str!("shaders/common.wgsl");
const LIGHT: &str = include_str!("shaders/lighting.wgsl");
const MODEL: &str = include_str!("shaders/model.wgsl");
const MODEL_FS: &str = include_str!("shaders/model_fs.wgsl");
const TERRAIN: &str = include_str!("shaders/terrain.wgsl");
const DECAL: &str = include_str!("shaders/decal.wgsl");
const FX: &str = include_str!("shaders/fx.wgsl");
const RAIN: &str = include_str!("shaders/rain.wgsl");
const SSAO: &str = include_str!("shaders/ssao.wgsl");
const POST: &str = include_str!("shaders/post.wgsl");

pub fn model() -> String {
    [HEAD, COMMON, LIGHT, MODEL, MODEL_FS].concat()
}
pub fn terrain() -> String {
    [HEAD, COMMON, LIGHT, TERRAIN].concat()
}
pub fn decal() -> String {
    [HEAD, COMMON, LIGHT, TERRAIN, DECAL].concat()
}
pub fn fx() -> String {
    [HEAD, COMMON, LIGHT, FX].concat()
}
pub fn rain() -> String {
    [HEAD, COMMON, LIGHT, TERRAIN, RAIN].concat()
}
pub fn ssao() -> String {
    [HEAD, COMMON, SSAO].concat()
}
pub fn post() -> String {
    [HEAD, COMMON, POST].concat()
}

pub fn all() -> Vec<(&'static str, String)> {
    vec![
        ("model", model()),
        ("terrain", terrain()),
        ("decal", decal()),
        ("fx", fx()),
        ("rain", rain()),
        ("ssao", ssao()),
        ("post", post()),
    ]
}
