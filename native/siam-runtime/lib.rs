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

// Four little-endian words hold a single ASCII name. Never pass page URLs to Wasm.
#[no_mangle]
pub extern "C" fn tracking_key(a: u32, b: u32, c: u32, d: u32, len: u32) -> u32 {
    if len == 0 || len > 16 {
        return 0;
    }
    let mut key = [0u8; 16];
    for (chunk, word) in key.chunks_exact_mut(4).zip([a, b, c, d]) {
        chunk.copy_from_slice(&word.to_le_bytes());
    }
    key.make_ascii_lowercase();
    match &key[..len as usize] {
        b"utm_source" | b"utm_campaign" | b"utm_medium" | b"utm_content" | b"utm_term"
        | b"utm_id" | b"gclid" | b"fbclid" | b"msclkid" | b"ttclid" | b"twclid" | b"mc_cid"
        | b"mc_eid" | b"igshid" | b"igsh" | b"yclid" | b"gbraid" | b"wbraid" => 1,
        b"sig" | b"signature" | b"x-amz-signature" | b"x-goog-signature" | b"token"
        | b"access_token" | b"code" | b"state" | b"oauth_signature" | b"policy" => 2,
        _ => 0,
    }
}

// Progress dots: local calendar units, valid for leap years and DST changes.
#[no_mangle]
pub extern "C" fn calendar_progress(
    year: i32,
    month: i32,
    day: i32,
    minute: i32,
    period: i32,
) -> i32 {
    let date = ordinal(year, month, day);
    if date == i32::MIN || year >= 2200 || !(0..1440).contains(&minute) {
        return -1;
    }
    let (start, end) = match period {
        0 => (date, date + 1),
        1 => (
            ordinal(year, month, 1),
            if month == 12 {
                ordinal(year + 1, 1, 1)
            } else {
                ordinal(year, month + 1, 1)
            },
        ),
        2 => (ordinal(year, 1, 1), ordinal(year + 1, 1, 1)),
        _ => return -1,
    };
    ((date - start) * 1440 + minute) * 1000 / ((end - start) * 1440)
}

// Monday-first week. Return a day index only for events in the visible week.
#[no_mangle]
pub extern "C" fn week_slot(today: i32, event: i32) -> i32 {
    let monday = today as i64 - (today as i64 + 3).rem_euclid(7);
    let index = event as i64 - monday;
    if today == i32::MIN || event == i32::MIN || !(0..7).contains(&index) {
        -1
    } else {
        index as i32
    }
}

// Fixed-point ratios for the dashboard, including an empty task list.
#[no_mangle]
pub extern "C" fn progress_ratio(done: u32, total: u32) -> u32 {
    if total == 0 {
        return 0;
    }
    ((done.min(total) as u64 * 1000 + total as u64 / 2) / total as u64) as u32
}

// Resolve reorder operations in the same core on Android and desktop.
#[no_mangle]
pub extern "C" fn widget_target(index: i32, delta: i32, count: i32) -> i32 {
    if !(0..count).contains(&index) {
        return -1;
    }
    match index.checked_add(delta) {
        Some(to) if (0..count).contains(&to) => to,
        _ => -1,
    }
}

// Pack four weeks in calendar order; bit 27 is the current local date.
#[no_mangle]
pub extern "C" fn habit_record(mask: u32, today: i32, day: i32) -> u32 {
    let age = today.saturating_sub(day);
    if (0..28).contains(&age) {
        mask | (1 << (27 - age))
    } else {
        mask
    }
}

#[no_mangle]
pub extern "C" fn habit_run(mask: u32) -> u32 {
    let recent = mask << 4;
    (if recent.leading_zeros() == 1 {
        recent << 1
    } else {
        recent
    })
    .leading_ones()
}

// Sizes are expressed in tracks. Avoid orphaned multi-column tiles on narrow phones.
#[no_mangle]
pub extern "C" fn pulse_span(columns: u32, requested: u32, needs_room: u32) -> u32 {
    let tracks = columns.clamp(1, 6);
    let minimum = if needs_room != 0 { 2 } else { 1 };
    match requested {
        3 => tracks,
        2 => 2.min(tracks),
        _ => minimum.min(tracks),
    }
}

#[no_mangle]
pub extern "C" fn focus_remaining(delta_ms: f64, paused: u32) -> u32 {
    if delta_ms.is_nan() {
        return paused.min(86400);
    }
    let millis = delta_ms.clamp(0.0, 86400000.0) as u32;
    (millis + 999) / 1000
}

// Linear reading order is independent of the number of visible rows.
// The renderer uses scrolled columns for small screens rather than shrinking hit targets.
#[no_mangle]
pub extern "C" fn shelf_columns(width: u32, count: u32, rows: u32) -> u32 {
    let capacity = (width.saturating_add(8) / 204).clamp(1, 4);
    capacity.min(count.clamp(1, 6).div_ceil(rows.clamp(1, 2)))
}

#[no_mangle]
pub extern "C" fn shelf_month(year: i32, month: i32, cell: i32) -> i32 {
    let start = ordinal(year, month, 1);
    if start == i32::MIN || !(0..42).contains(&cell) {
        return 0;
    }
    let day = cell + 1 - (start + 3).rem_euclid(7);
    if ordinal(year, month, day) == i32::MIN { 0 } else { day }
}

#[no_mangle]
pub extern "C" fn shelf_reorder(bits: u32, from: u32, to: u32, len: u32) -> u32 {
    if len > 6 || from >= len || to >= len { return bits; }
    let mut out = 0;
    for i in 0..len {
        let src = if i == to { from } else if i >= from && i < to { i+1 }
                  else if i > to && i <= from { i-1 } else { i };
        out |= ((bits >> (src * 4)) & 15) << (i * 4);
    }
    out
}

#[no_mangle]
pub extern "C" fn shelf_ticks(remaining: u32, total: u32, count: u32) -> u32 {
    let n = count.min(120);
    if total == 0 { return 0; }
    (remaining.min(total) as u64 * n as u64).div_ceil(total as u64) as u32
}

#[cfg(test)]
mod shelf_tests {
    use super::*;
    #[test]
    fn bounds() {
        assert_eq!(shelf_columns(360, 6, 1),1);
        assert_eq!(shelf_columns(720, 6, 2),3);
        assert_eq!(shelf_columns(900, 3, 2),2);
        assert_eq!(shelf_month(2024, 2, 31),29);
        assert_eq!(shelf_month(2025, 2, 33),0);
        assert_eq!(shelf_ticks(u32::MAX, 1500, 41),41);
        assert_eq!(shelf_ticks(5, 0, 41),0);
    }
    #[test]
    fn round_trip() {
        for i in 0..6 {
            for j in 0..6 {
                let moved = shelf_reorder(0x543210, i, j, 6);
                assert_eq!(shelf_reorder(moved, j, i, 6),0x543210);
            }
        }
    }
}

#[no_mangle]
pub extern "C" fn breath_phase(seconds:u32) -> u32 {
    if seconds >= 60 { 2 } else { (seconds % 10 >= 4) as u32 }
}
