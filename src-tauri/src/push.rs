//! Phone notifications through ntfy (https://ntfy.sh or a self-hosted server).
//! Opt-in; by default messages are generic so nothing about your projects leaves the machine.

use crate::events::{Alert, AlertKind};
use crate::settings::PushSettings;
use serde_json::{json, Value};

/// Whether this alert should go to the phone, given the user's choices.
pub fn wanted(p: &PushSettings, a: &Alert) -> bool {
    p.enabled
        && match a.kind {
            AlertKind::Done => p.on_done,
            AlertKind::NeedsYou => p.on_needs_you,
            // Each of these is its own opt-in under Alerts.
            AlertKind::Notice => true,
        }
}

/// What AgentPulse knows about the alert's session, from its own log index (filled in by lib.rs).
#[derive(Debug, Default, Clone)]
pub struct Details {
    /// "Claude Code", "Copilot", "Codex". Always sent: it says which app to look at, not what you work on.
    pub agent: String,
    pub session_title: String,
    pub last_prompt: String,
    pub model: String,
    /// Session cost so far, when the agent is billed per token.
    pub cost: Option<f64>,
    /// The agent's last message; filled only when `include_reply` is on.
    pub last_reply: String,
}

const MAX_REPLY_CHARS: usize = 300;

/// Phones show ntfy messages as plain text, so Markdown marks are only noise there.
fn plain(line: &str) -> String {
    let line = line.trim();
    if line.starts_with("```") || (line.starts_with('|') && line.chars().all(|c| "|-: ".contains(c))) {
        return String::new();
    }
    let line = line.trim_start_matches('#').trim_start();
    let line = match line.strip_prefix("- ").or_else(|| line.strip_prefix("* ")) {
        Some(item) => format!("• {item}"),
        None => line.to_string(),
    };
    // [label](target) → label
    let mut out = String::new();
    let mut rest = line.as_str();
    while let Some(mid) = rest.find("](") {
        let (Some(open), Some(end)) = (rest[..mid].rfind('['), rest[mid..].find(')')) else { break };
        out.push_str(&rest[..open]);
        out.push_str(&rest[open + 1..mid]);
        rest = &rest[mid + end + 1..];
    }
    out.push_str(rest);
    out.replace("**", "").replace('`', "")
}

/// The end of a message (what it finished on): as many whole lines as fit, or the last whole
/// words of a long final line.
fn ending(s: &str) -> String {
    let lines: Vec<String> = s.lines().map(|l| crate::logs::one_line(&plain(l), usize::MAX)).filter(|l| !l.is_empty()).collect();
    let (mut from, mut used) = (lines.len(), 0);
    while from > 0 && used + lines[from - 1].chars().count() < MAX_REPLY_CHARS {
        from -= 1;
        used += lines[from].chars().count() + 1;
    }
    if from < lines.len() {
        return lines[from..].join("\n");
    }
    let Some(last) = lines.last() else { return String::new() };
    let Some(skip) = last.chars().count().checked_sub(MAX_REPLY_CHARS).filter(|n| *n > 0) else { return last.clone() };
    let tail: String = last.chars().skip(skip).collect();
    format!("…{}", tail.split_once(' ').map_or(tail.as_str(), |(_, words)| words))
}

/// "45s", "12m", "1h 5m"
fn took(secs: i64) -> String {
    match secs {
        s if s < 60 => format!("{s}s"),
        s if s < 3600 => format!("{}m", s / 60),
        s => format!("{}h {}m", s / 3600, s % 3600 / 60),
    }
}

/// The JSON body for ntfy's publish API. Pure, so the privacy rules are testable: without
/// `include_details` only the agent's name and the kind of event leave the machine.
pub fn payload(p: &PushSettings, a: &Alert, d: &Details) -> Value {
    let agent = if d.agent.is_empty() { "Claude Code" } else { &d.agent };
    let done = a.kind == AlertKind::Done;
    // Sections of the message, a blank line between them: what it's about, how it ended, numbers.
    let reply = if p.include_reply && done { ending(&d.last_reply) } else { String::new() };
    let reply = if reply.is_empty() { reply } else { format!("Ended with:\n{reply}") };
    let (title, sections) = if a.kind == AlertKind::Notice {
        if p.include_details {
            (a.title.clone(), vec![a.body.clone()])
        } else {
            ("AgentPulse notice".to_string(), vec!["A budget, limit, stuck or digest alert. Open AgentPulse for details.".to_string()])
        }
    } else if !p.include_details {
        let title = format!("{agent} {}", if done { "finished" } else { "needs you" });
        let message = if done { "A task is done. Open AgentPulse for details." } else { "A session is waiting for your answer." };
        (title, vec![message.to_string(), reply])
    } else {
        let title = format!("{agent} {} · {}", if done { "finished" } else { "needs you" }, a.project);
        let asked = if done { crate::logs::one_line(&d.last_prompt, 160) } else { String::new() };
        let mut about = Vec::new();
        // Some agents title a session with its first prompt: don't say it twice.
        if !d.session_title.is_empty() && (asked.is_empty() || !asked.starts_with(d.session_title.trim_end_matches('…'))) {
            about.push(d.session_title.clone());
        }
        if !asked.is_empty() {
            about.push(format!("You asked: {asked}"));
        } else if !done && !a.body.is_empty() {
            about.push(a.body.clone()); // the agent's question / the tool it wants to use
        }
        let facts: Vec<String> = [
            a.took_secs.filter(|_| done).map(|s| format!("Worked {}", took(s))),
            d.cost.filter(|c| *c >= 0.005).map(|c| format!("${c:.2} so far")),
            Some(d.model.trim_start_matches("claude-").to_string()).filter(|m| !m.is_empty()),
        ]
        .into_iter()
        .flatten()
        .collect();
        (title, vec![about.join("\n"), reply, facts.join(" · ")])
    };
    let message = sections.into_iter().filter(|s| !s.is_empty()).collect::<Vec<_>>().join("\n\n");
    let message = if message.is_empty() { "—".to_string() } else { message };
    json!({
        "topic": p.topic,
        "title": title,
        "message": message,
        "tags": [match a.kind {
            AlertKind::Done => "white_check_mark",
            AlertKind::NeedsYou => "raising_hand",
            AlertKind::Notice => "bell",
        }],
        "priority": if a.kind == AlertKind::NeedsYou { 4 } else { 3 },
    })
}

/// POSTs to the server root (ntfy's JSON publish endpoint).
pub async fn send(p: &PushSettings, body: &Value) -> Result<(), String> {
    // reqwest is built without a default TLS provider (the updater only installs one when it
    // runs), so make sure one exists before the first HTTPS call.
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|e| e.to_string())?;
    let res = client.post(&p.server).json(body).send().await.map_err(|e| format!("Couldn't reach {}: {e}", p.server))?;
    if res.status().is_success() {
        Ok(())
    } else {
        Err(format!("{} answered {}", p.server, res.status()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn alert(kind: AlertKind) -> Alert {
        Alert { kind, project: "secret-project".into(), title: "Claude needs you: secret-project".into(), body: "Allow rm -rf build?".into(), session: String::new(), took_secs: None }
    }

    fn settings(include_details: bool) -> PushSettings {
        PushSettings { enabled: true, topic: "agentpulse-k3J9xQ2mPz7a".into(), include_details, ..Default::default() }
    }

    fn details() -> Details {
        Details {
            agent: "Copilot".into(),
            session_title: "Secret title".into(),
            last_prompt: "secret prompt".into(),
            model: "claude-opus-5-5".into(),
            cost: Some(2.784),
            last_reply: "secret reply".into(),
        }
    }

    #[test]
    fn generic_by_default_never_leaks_project_or_question() {
        let body = payload(&settings(false), &alert(AlertKind::NeedsYou), &details()).to_string();
        for secret in ["secret-project", "rm -rf", "Secret title", "secret prompt", "secret reply", "opus", "2.78"] {
            assert!(!body.contains(secret), "{secret} leaked: {body}");
        }
        assert!(body.contains("\"priority\":4"));
        assert!(body.contains("Copilot needs you")); // the right app, not always "Claude"
    }

    #[test]
    fn details_only_when_opted_in() {
        let body = payload(&settings(true), &alert(AlertKind::NeedsYou), &details());
        assert_eq!(body["title"], "Copilot needs you · secret-project");
        assert_eq!(body["message"], "Secret title\nAllow rm -rf build?\n\n$2.78 so far · opus-5-5");
        let mut done = alert(AlertKind::Done);
        done.took_secs = Some(754);
        let body = payload(&settings(true), &done, &details());
        assert_eq!(body["message"], "Secret title\nYou asked: secret prompt\n\nWorked 12m · $2.78 so far · opus-5-5");
        // nothing known: still a valid message
        assert_eq!(payload(&settings(true), &done, &Details::default())["message"], "Worked 12m");
        assert_eq!(took(45), "45s");
        assert_eq!(took(3_900), "1h 5m");
    }

    #[test]
    fn reply_has_its_own_opt_in() {
        let done = alert(AlertKind::Done);
        assert!(!payload(&settings(true), &done, &details()).to_string().contains("secret reply"));
        let mut s = settings(false);
        s.include_reply = true;
        let body = payload(&s, &done, &details());
        assert_eq!(body["message"], "A task is done. Open AgentPulse for details.\n\nEnded with:\nsecret reply");
        assert!(!body.to_string().contains("secret-project"));
        assert!(!payload(&s, &alert(AlertKind::NeedsYou), &details()).to_string().contains("secret reply"));
        let long = format!("{}the end", "x ".repeat(400));
        assert!(ending(&long).starts_with('\u{2026}') && ending(&long).ends_with("the end"));
        assert!(ending(&long).chars().count() <= MAX_REPLY_CHARS + 1);
    }

    #[test]
    fn reply_reads_as_plain_text_and_starts_on_a_whole_line() {
        let md = "## Done\n\n- Renamed **Name** to `Id` in [the table](src/a.ts:4)\n\n```\nnpm test\n```";
        assert_eq!(ending(md), "Done\n• Renamed Name to Id in the table\nnpm test");
        let long = format!("{}\nLast line.", "word ".repeat(100));
        assert_eq!(ending(&long), "Last line.");
        let one = ending(&"word ".repeat(100));
        assert!(one.starts_with("…word ") && one.chars().count() <= MAX_REPLY_CHARS + 1);
        // a title that is only the start of the prompt isn't repeated
        let d = Details { session_title: "add rate…".into(), last_prompt: "add rate limiting".into(), ..Default::default() };
        let message = payload(&settings(true), &alert(AlertKind::Done), &d);
        assert_eq!(message["message"], "You asked: add rate limiting");
    }

    #[test]
    fn notices_are_generic_unless_details() {
        let a = alert(AlertKind::Notice);
        assert!(!payload(&settings(false), &a, &details()).to_string().contains("secret-project"));
        assert_eq!(payload(&settings(true), &a, &details())["message"], "Allow rm -rf build?");
    }

    /// Builds the real HTTPS client and fails fast against an unreachable address,
    /// proving TLS setup works without the updater having run. No data leaves the machine.
    #[test]
    fn https_client_builds_without_updater() {
        let rt = tauri::async_runtime::block_on(async {
            let p = PushSettings { enabled: true, server: "https://127.0.0.1:9".into(), topic: "agentpulse-k3J9xQ2mPz7a".into(), ..Default::default() };
            send(&p, &json!({})).await
        });
        let err = rt.unwrap_err();
        assert!(err.starts_with("Couldn't reach"), "{err}"); // a connect error, not a TLS/provider panic
    }

    #[test]
    fn respects_event_choices() {
        let mut s = settings(false);
        assert!(wanted(&s, &alert(AlertKind::Done)));
        s.on_done = false;
        assert!(!wanted(&s, &alert(AlertKind::Done)));
        assert!(wanted(&s, &alert(AlertKind::NeedsYou)));
        s.enabled = false;
        assert!(!wanted(&s, &alert(AlertKind::NeedsYou)));
    }
}
