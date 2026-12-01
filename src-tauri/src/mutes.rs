//! Snooze / mute: no notification, sound or push for a session or a project until a time (or
//! until unmuted). Kept in `<app data>/mutes.json`.

use jiff::Timestamp;
use std::collections::HashMap;
use std::path::Path;

/// "session:<id>" / "project:<name>" → when it ends (Unix seconds); None = until unmuted.
pub type Mutes = HashMap<String, Option<i64>>;

const MAX_ENTRIES: usize = 500;
const MAX_KEY_CHARS: usize = 200;

pub fn load(path: &Path) -> Mutes {
    std::fs::read_to_string(path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

pub fn active(m: &Mutes, key: &str, now: Timestamp) -> bool {
    m.get(key).is_some_and(|until| until.is_none_or(|t| t > now.as_second()))
}

/// `minutes`: None = unmute, Some(0) = until unmuted.
pub fn set(m: &mut Mutes, key: String, minutes: Option<u32>, now: Timestamp) -> Result<(), String> {
    let named = ["session:", "project:"].iter().any(|p| key.strip_prefix(p).is_some_and(|rest| !rest.is_empty()));
    if !named || key.chars().count() > MAX_KEY_CHARS {
        return Err("Unknown session or project.".into());
    }
    m.retain(|_, until| until.is_none_or(|t| t > now.as_second()));
    match minutes {
        None => {
            m.remove(&key);
        }
        Some(_) if m.len() >= MAX_ENTRIES => return Err("Too many muted items. Unmute some first.".into()),
        Some(n) => {
            let until = (n > 0).then(|| now.as_second() + i64::from(n) * 60);
            m.insert(key, until);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use jiff::SignedDuration;

    #[test]
    fn snooze_ends_and_forever_stays_until_unmuted() {
        let now: Timestamp = "2026-06-16T12:00:00Z".parse().unwrap();
        let later = now + SignedDuration::from_mins(61);
        let mut m = Mutes::new();
        set(&mut m, "session:a".into(), Some(60), now).unwrap();
        set(&mut m, "project:web".into(), Some(0), now).unwrap();
        assert!(active(&m, "session:a", now) && !active(&m, "session:a", later));
        assert!(active(&m, "project:web", later) && !active(&m, "project:api", now));
        set(&mut m, "project:web".into(), None, later).unwrap();
        assert!(m.is_empty()); // the expired snooze was dropped too
        assert!(set(&mut m, "nonsense".into(), Some(5), now).is_err());
        assert!(set(&mut m, "project:".into(), Some(5), now).is_err());
    }
}
