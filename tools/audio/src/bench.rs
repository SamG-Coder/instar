//! `--bench`: plays every instrument over its range and measures tuning, level
//! and decay, since nobody is listening while this program is being written.

use crate::dsp::*;
use crate::inst::*;
use crate::out::{say, work, write_wav};

/// Strongest partial near `f0`, as an error in cents.
fn tuning(x: &[f32], f0: f64) -> f64 {
    const N: usize = 1 << 18;
    let s = spectrum(x, N);
    let bin = |f: f64| f / SR * N as f64;
    let (a, b) = (bin(f0 * cents(-80.0)) as usize, bin(f0 * cents(80.0)) as usize + 1);
    let k = (a..=b).max_by(|i, j| s[*i].total_cmp(&s[*j])).unwrap();
    let (l, m, r) = (s[k - 1], s[k], s[k + 1]);
    let k = k as f64 + 0.5 * (l - r) / (l - 2.0 * m + r);
    1200.0 * (k / bin(f0)).log2()
}
fn t60(x: &[f32]) -> f64 {
    // From the level 0.1 s in to where it has fallen by 30 dB.
    let e: Vec<f64> = x.chunks(2400).map(rms).collect();
    let top = e.iter().cloned().fold(0.0, f64::max);
    let from = e.iter().position(|v| *v == top).unwrap();
    let to = e[from..].iter().position(|v| *v < top * db(-30.0)).unwrap_or(e.len() - from);
    to as f64 * 0.05 * 2.0
}

type Play = Box<dyn Fn(&[Ev], usize, &Rng) -> Stereo + Sync>;
pub fn run() {
    let all: Vec<(&str, f64, f64, Play)> = vec![
        ("lute", 45.0, 81.0, Box::new(|e, n, g| LUTE.play(e, n, g))),
        ("harp", 38.0, 86.0, Box::new(|e, n, g| HARP.play(e, n, g))),
        ("kantele", 57.0, 93.0, Box::new(|e, n, g| KANTELE.play(e, n, g))),
        ("bass", 26.0, 52.0, Box::new(|e, n, g| BASS.play(e, n, g))),
        ("marimba", 45.0, 88.0, Box::new(|e, n, g| bars(Bars::Marimba, e, n, g))),
        ("husk", 45.0, 81.0, Box::new(|e, n, g| bars(Bars::Husk, e, n, g))),
        ("quartz", 69.0, 98.0, Box::new(|e, n, g| bars(Bars::Quartz, e, n, g))),
        ("flute", 62.0, 90.0, Box::new(flute)),
        ("viols", 36.0, 81.0, Box::new(|e, n, g| viols(e, 1, 1.4, n, g))),
        ("viols3", 36.0, 81.0, Box::new(|e, n, g| viols(e, 3, 1.4, n, g))),
        ("choir", 43.0, 76.0, Box::new(|e, n, g| choir(e, &curve(&[(0.0, 1.0)]), n, g))),
        ("glass", 62.0, 95.0, Box::new(glass)),
    ];
    for (name, lo, hi, play) in &all {
        let g = Rng::named(name, 7);
        let mut line = format!("{name:8}");
        let mut lv = vec![];
        let mut tape = Stereo::new(0);
        let steps = 8;
        let mut gains: Vec<Ev> = (0..=steps).map(|i| Ev { t: 0.0, d: 1.0, p: (lo + (hi - lo) * i as f64 / steps as f64).round(), v: 0.6, fl: 0, g: 1.0 }).collect();
        even(&mut gains, play);
        let gains: Vec<f64> = gains.iter().map(|e| e.g).collect();
        for i in 0..=steps {
            let p = (lo + (hi - lo) * i as f64 / steps as f64).round();
            let mut e = [Ev { t: 0.05, d: 1.6, p, v: 0.62, fl: 0, g: 1.0 }];
            e[0].g = gains[i];
            let s = play(&e, ns(2.6), &g);
            let mid: Buf = s.l.iter().zip(&s.r).map(|(a, b)| a + b).collect();
            let l = s.loud().m;
            lv.push(l);
            line += &format!(" {p:.0}:{:+.1}c/{l:.0}/{:.1}s", tuning(&mid[ns(0.35)..ns(1.6)], hz(p)), t60(&s.l));
            tape.l.extend(&s.l);
            tape.r.extend(&s.r);
        }
        let spread = lv.iter().cloned().fold(f64::MIN, f64::max) - lv.iter().cloned().fold(f64::MAX, f64::min);
        say(&format!("{line}  spread {spread:.1} LU"));
        let k = 0.5 / peak(&tape.l).max(peak(&tape.r));
        tape.scale(k);
        write_wav(&work().join(format!("bench_{name}.wav")), &[&tape.l, &tape.r]);
    }
    // One of each stroke, half a second apart.
    let ev: Vec<Ev> = "DtkSBrLMHxo/\\=cCw".chars().enumerate().map(|(i, c)| Ev { t: 0.1 + i as f64 * 0.7, d: 0.5, p: c as u32 as f64, v: 0.8, fl: 0, g: 1.0 }).collect();
    let mut s = drums(&ev, ns(12.6), &Rng::named("drums", 0));
    for (i, c) in "DtkSBrLMHxo/\\=cCw".chars().enumerate() {
        let a = ns(0.05 + i as f64 * 0.7);
        say(&format!("  {c}  {:6.1} LUFS-M  peak {:5.1} dB", loudness(&[&s.l[a..a + ns(0.65)], &s.r[a..a + ns(0.65)]]).m, to_db(peak(&s.l[a..a + ns(0.65)]).max(peak(&s.r[a..a + ns(0.65)])))));
    }
    let k = 0.5 / peak(&s.l);
    s.scale(k);
    write_wav(&work().join("bench_drums.wav"), &[&s.l, &s.r]);
}
