#![no_std]
#![deny(unsafe_op_in_unsafe_fn)]

// All exports use scalar values. No browser handles, imports or shared buffers.
#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

#[no_mangle]
pub extern "C" fn ordinal(year: i32, month: i32, day: i32) -> i32 {
    if !(1900..=2200).contains(&year) || !(1..=12).contains(&month) || day < 1 {
        return i32::MIN;
    }
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let limit = match month {
        2 => 28 + leap as i32,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    };
    if day > limit {
        return i32::MIN;
    }
    let y = year - (month <= 2) as i32;
    let m = if month > 2 { month - 3 } else { month + 9 };
    365 * y + y / 4 - y / 100 + y / 400 + (153 * m + 2) / 5 + day - 719469
}

#[no_mangle]
pub extern "C" fn business_days(first: i32, last: i32) -> i32 {
    let delta = last as i64 - first as i64;
    if delta.abs() > 36600 {
        return i32::MIN;
    }
    let step = delta.signum();
    let mut count = delta.abs() / 7 * 5;
    for n in 1..=(delta.abs() % 7) {
        if (first as i64 + n * step + 3).rem_euclid(7) < 5 {
            count += 1;
        }
    }
    (step * count) as i32
}

#[no_mangle]
pub extern "C" fn convert(unit: u32, reverse: u32, n: f64) -> f64 {
    let factor = match unit {
        0 => 0.621371192,
        1 => 3.280839895,
        2 => 1. / 2.54,
        3 => 2.204622622,
        4 => 1. / 28.349523125,
        5 => 1. / 3.785411784,
        6 => 1. / 3.6,
        7 => 3.6,
        8 => 10000.,
        9 => 100.,
        10 => 1024.,
        11 => 180. / core::f64::consts::PI,
        12 => 60.,
        13 => 24.,
        14 => 1.8,
        _ => return f64::NAN,
    };
    let offset = if unit == 14 { 32. } else { 0. };
    if reverse == 0 {
        n * factor + offset
    } else {
        (n - offset) / factor
    }
}

#[no_mangle]
pub extern "C" fn rank(kind: u32, motion: u32, remaining: f64) -> u32 {
    if kind == 6 && remaining <= 60. {
        return 85;
    }
    match if motion == 0 { kind } else { motion } {
        1 => 100,
        2 => 95,
        3 => 90,
        4 => 80,
        5 => 65,
        6 => 50,
        _ => 0,
    }
}

#[no_mangle]
pub extern "C" fn accept_file(count: u32, total: f64, size: f64) -> bool {
    count < 8 && total >= 0. && size >= 0. && total + size <= 32_000_000.
}

// Bits: foreground, private, audible, loading, split, pinned, asleep, non-web.
// A manual request preserves the existing ability to suspend a pinned tab.
#[no_mangle]
pub extern "C" fn can_suspend(flags: u32, bulk: u32) -> bool {
    let protected = if bulk != 0 { 0xff } else { 0x1f };
    flags & protected == 0
}

#[no_mangle]
pub extern "C" fn metric(id: i32, a: f64, b: f64) -> f64 {
    if !a.is_finite() || !b.is_finite() || a < 0.0 || b < 0.0 {
        return f64::NAN;
    }
    match id {
        0 => a * (1.0 - b / 100.0),
        1 => a * (1.0 + b / 100.0),
        2 => a / b,
        3 => a * b,
        4 => a * 100.0 / b,
        5 => a * 60.0 / b,
        6 => a * b / 100.0,
        7 => a * b / 1000.0,
        8 => a * 8000.0 / b,
        9 => a * b / 60.0,
        10 => a / (b * b),
        11 => a * 1000.0 / b,
        _ => f64::NAN,
    }
}
