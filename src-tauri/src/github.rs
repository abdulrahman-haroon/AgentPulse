//! GitHub activity for the projects the user's agents worked in. Read-only and opt-in: the data
//! comes from the user's own `gh` login, through fixed queries on
//! repositories read from each project's `.git/config`. Pure parsing and classification live
//! here; `actions.rs` runs the process.

use crate::actions;
use serde::Serialize;
use serde_json::Value;
use std::path::Path;

const MAX_PRS: usize = 100;
const MAX_ISSUES: usize = 100;
const MAX_CONFIG_BYTES: u64 = 64 * 1024;
const PREVIEW_FILES: usize = 30;
const PREVIEW_CHARS: usize = 4_000;

#[derive(Serialize, Debug)]
pub struct PreviewFile {
    pub filename: String,
    pub status: String,
    pub additions: u64,
    pub deletions: u64,
    pub patch: Option<String>,
    pub truncated: bool,
}

pub fn preview_account(stats: &GithubStats, repo: &str, number: u64) -> Result<String, String> {
    if !valid_repo(repo) || number == 0 {
        return Err("Invalid pull request.".into());
    }
    let found = stats.repos.iter().find(|r| r.repo == repo && r.error.is_none() && r.prs.iter().any(|p| p.number == number)).ok_or("Pull request is not in the current GitHub results. Refresh and try again.")?;
    found.account.clone().or_else(|| stats.active.clone()).ok_or_else(|| "GitHub account is unknown. Refresh and try again.".into())
}

pub fn preview_files(json: &str) -> Result<Vec<PreviewFile>, String> {
    let files: Vec<Value> = serde_json::from_str(json).map_err(|_| "Couldn't read GitHub's file list.".to_string())?;
    files.iter().take(PREVIEW_FILES).map(|file| {
        let invalid = || "GitHub returned an invalid file entry.".to_string();
        let filename = file["filename"].as_str().filter(|s| !s.is_empty()).ok_or_else(invalid)?;
        let status = file["status"].as_str().filter(|s| !s.is_empty()).ok_or_else(invalid)?;
        let additions = file["additions"].as_u64().ok_or_else(invalid)?;
        let deletions = file["deletions"].as_u64().ok_or_else(invalid)?;
        let patch = match file.get("patch") {
            None | Some(Value::Null) => None,
            Some(Value::String(p)) => Some(p.as_str()),
            _ => return Err(invalid()),
        };
        Ok(PreviewFile {
            filename: if filename.chars().count() > 300 { format!("{}…", filename.chars().take(300).collect::<String>()) } else { filename.to_string() },
            status: status.chars().take(30).collect(),
            additions,
            deletions,
            patch: patch.map(|p| p.chars().take(PREVIEW_CHARS).collect()),
            truncated: patch.is_some_and(|p| p.chars().count() > PREVIEW_CHARS),
        })
    }).collect()
}

pub fn pull_preview(repo: &str, number: u64, token: Option<&str>) -> Result<Vec<PreviewFile>, String> {
    if !valid_repo(repo) || number == 0 {
        return Err("Invalid pull request.".into());
    }
    let endpoint = format!("repos/{repo}/pulls/{number}/files?per_page={PREVIEW_FILES}&page=1");
    let json = actions::run_gh_as(&["api", "--hostname", "github.com", "-H", "Accept: application/vnd.github+json", &endpoint], token)?;
    preview_files(&json)
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Pr {
    pub number: u64,
    pub title: String,
    pub url: String,
    pub state: String,
    pub draft: bool,
    pub author: String,
    pub bot: bool,
    pub head: String,
    pub created: String,
    pub merged: Option<String>,
    pub closed: Option<String>,
    pub additions: u64,
    pub deletions: u64,
    pub files: u64,
    pub agent: Option<String>,
    pub signal: Option<String>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Issue {
    pub number: u64,
    pub title: String,
    pub state: String,
    pub author: String,
    pub created: String,
    pub closed: Option<String>,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct RepoStats {
    pub repo: String,
    pub project: String,
    pub prs: Vec<Pr>,
    pub issues: Vec<Issue>,
    pub error: Option<String>,
    /// The signed-in account that could see this repo, when it was not the active one.
    pub account: Option<String>,
    /// The SSH profile (host alias) the project is cloned through, and the GitHub user that profile signs in as.
    pub profile: Option<String>,
    pub login: Option<String>,
    /// That GitHub user is not signed in to the GitHub CLI: connecting it would fix this repo.
    pub connect: bool,
    /// When the repo's newest pull request (ever) was opened, looked up only if none fell in the window.
    pub last_pr: Option<String>,
    /// What is known about a repo that came back empty: the account's permission and the last push.
    pub note: Option<String>,
    /// Commit trailer attribution could not be read, so agent counts may be understated.
    pub attribution_incomplete: bool,
}

#[derive(Serialize, Clone, Debug)]
pub struct Profile {
    pub alias: String,
    /// The GitHub user that SSH profile signs in as, if SSH could tell.
    pub login: Option<String>,
    /// That user is signed in to the GitHub CLI.
    pub connected: bool,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct GithubStats {
    pub signed_in: Vec<String>,
    /// The account the GitHub CLI uses by default.
    pub active: Option<String>,
    pub profiles: Vec<Profile>,
    pub repos: Vec<RepoStats>,
    pub since: String,
    pub fetched_at: String,
    /// Projects whose folder was looked at, and those with no GitHub remote (shown when nothing matches).
    pub checked: usize,
    pub unmatched: Vec<String>,
}

/// A repository found in a project's git config, and the SSH host alias it is cloned through
/// (`git@personal:owner/repo` -> `personal`), if any.
#[derive(Clone, Debug, PartialEq)]
pub struct Remote {
    pub repo: String,
    pub alias: Option<String>,
}

/// One repository to read: its name, the project it belongs to and its SSH profile.
pub struct Target {
    pub repo: String,
    pub project: String,
    pub alias: Option<String>,
}

pub fn valid_repo(repo: &str) -> bool {
    let mut parts = repo.split('/');
    let (Some(owner), Some(name), None) = (parts.next(), parts.next(), parts.next()) else { return false };
    let part = |p: &str| {
        (1..=100).contains(&p.len()) && !p.starts_with(['-', '.']) && p.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
    };
    part(owner) && part(name)
}

/// A host that can be GitHub: github.com itself, or an SSH alias from the user's ssh config
/// (a name with no dot, like `personal`). Other websites (gitlab.com, ...) are not.
fn github_host(host: &str) -> bool {
    host == "github.com" || host == "ssh.github.com" || (!host.contains('.') && !host.is_empty() && host.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_')))
}

fn repo_from_url(url: &str) -> Option<Remote> {
    let url = url.trim();
    let (host, path) = if let Some(r) = url.strip_prefix("https://") {
        let r = r.split_once('@').map_or(r, |(_, h)| h);
        let (host, path) = r.split_once('/')?;
        if host != "github.com" {
            return None;
        }
        (host, path)
    } else if let Some(r) = url.strip_prefix("ssh://") {
        let (host, path) = r.split_once('@').map_or(r, |(_, h)| h).split_once('/')?;
        (host, path)
    } else {
        let (host, path) = url.split_once('@')?.1.split_once(':')?;
        (host, path)
    };
    if !github_host(host) {
        return None;
    }
    let repo = path.trim_end_matches('/').trim_end_matches(".git");
    let alias = (host != "github.com" && host != "ssh.github.com").then(|| host.to_string());
    valid_repo(repo).then(|| Remote { repo: repo.to_string(), alias })
}

/// `owner/name` of the `origin` remote in a `.git/config` file's text.
pub fn repo_from_config(text: &str) -> Option<Remote> {
    let mut in_origin = false;
    for line in text.lines().map(str::trim) {
        if line.starts_with('[') {
            in_origin = line.replace(' ', "") == "[remote\"origin\"]";
        } else if in_origin {
            if let Some(v) = line.strip_prefix("url").map(str::trim_start).and_then(|r| r.strip_prefix('=')) {
                return repo_from_url(v);
            }
        }
    }
    None
}

/// The GitHub repo of the git checkout containing `dir` (looks a few levels up; worktrees skipped).
pub fn find_repo(dir: &Path) -> Option<Remote> {
    dir.ancestors().take(6).find_map(|d| {
        let config = d.join(".git").join("config");
        std::fs::metadata(&config).ok().filter(|m| m.is_file() && m.len() <= MAX_CONFIG_BYTES)?;
        repo_from_config(&std::fs::read_to_string(config).ok()?)
    })
}

const MAX_REPOS: usize = 20;
const WINDOW_DAYS: i64 = 180;
const PARALLEL: usize = 6;

/// Pull requests and issues of each repo opened in the last 90 days, fetched a few repos at a time.
/// How far a fetch has got, polled by the page while it waits.
#[derive(Default)]
pub struct Progress {
    pub done: std::sync::atomic::AtomicUsize,
    pub total: std::sync::atomic::AtomicUsize,
    pub phase: std::sync::Mutex<String>,
    pub running: std::sync::atomic::AtomicBool,
}

/// Marks a fetch as running for as long as it lives, whichever way it ends.
pub struct Running<'a>(&'a Progress);

impl<'a> Running<'a> {
    pub fn start(progress: &'a Progress) -> Running<'a> {
        progress.running.store(true, std::sync::atomic::Ordering::Relaxed);
        Running(progress)
    }
}

impl Drop for Running<'_> {
    fn drop(&mut self) {
        self.0.running.store(false, std::sync::atomic::Ordering::Relaxed);
    }
}

impl Progress {
    fn phase(&self, text: &str) {
        if let Ok(mut p) = self.phase.lock() {
            *p = text.to_string();
        }
    }
}

#[derive(Serialize, Clone, Debug)]
pub struct ProgressView {
    pub done: usize,
    pub total: usize,
    pub phase: String,
    pub running: bool,
}

impl Progress {
    pub fn view(&self) -> ProgressView {
        use std::sync::atomic::Ordering::Relaxed;
        let total = self.total.load(Relaxed);
        ProgressView { done: self.done.load(Relaxed).min(total), total, phase: self.phase.lock().map(|p| p.clone()).unwrap_or_default(), running: self.running.load(Relaxed) }
    }
}

pub fn fetch(targets: &[Target], all_accounts: bool, checked: usize, unmatched: Vec<String>, progress: &Progress) -> Result<GithubStats, String> {
    use std::sync::atomic::Ordering::Relaxed;
    progress.done.store(0, Relaxed);
    progress.total.store(targets.len().min(MAX_REPOS), Relaxed);
    progress.phase("Checking your GitHub sign-ins");
    if !actions::gh_available() {
        return Err("The GitHub CLI (`gh`) is not installed. Get it from cli.github.com, then run `gh auth login`.".into());
    }
    actions::run_gh(&["auth", "status", "--hostname", "github.com"]).map_err(|_| "Not signed in to GitHub. Run `gh auth login` in a terminal, then refresh.".to_string())?;
    let now = jiff::Timestamp::now();
    let since = now.checked_sub(jiff::SignedDuration::from_hours(WINDOW_DAYS * 24)).map_err(|e| e.to_string())?;
    let since = since.to_zoned_datetime(jiff::tz::TimeZone::UTC).date().to_string();
    progress.phase("Asking SSH which GitHub user each profile is");
    let ctx = Accounts::load(targets, all_accounts);
    progress.phase("Reading pull requests and issues");
    let query = format!("created:>={since}");
    let mut out = Vec::new();
    for batch in targets.iter().filter(|t| valid_repo(&t.repo)).take(MAX_REPOS).collect::<Vec<_>>().chunks(PARALLEL) {
        std::thread::scope(|scope| {
            let jobs: Vec<_> = batch
                .iter()
                .map(|t| {
                    let (query, ctx) = (&query, &ctx);
                    scope.spawn(move || {
                        let stats = query_repo(t, query, ctx);
                        progress.done.fetch_add(1, Relaxed);
                        stats
                    })
                })
                .collect();
            out.extend(jobs.into_iter().filter_map(|j| j.join().ok()));
        });
    }
    progress.phase("Done");
    let signed_in: Vec<String> = ctx.signed_in.iter().map(|a| a.0.clone()).collect();
    let mut profiles: Vec<Profile> = ctx.logins.iter().map(|(alias, login)| Profile { alias: alias.clone(), connected: login.as_ref().is_some_and(|l| signed_in.iter().any(|s| s.eq_ignore_ascii_case(l))), login: login.clone() }).collect();
    profiles.sort_by(|a, b| a.alias.cmp(&b.alias));
    Ok(GithubStats { signed_in, active: ctx.active.clone(), profiles, repos: out, since, fetched_at: now.to_string(), checked, unmatched })
}

/// The GitHub CLI's signed-in accounts and which GitHub user each SSH profile belongs to.
struct Accounts {
    all_accounts: bool,
    signed_in: Vec<(String, bool)>,
    active: Option<String>,
    /// Signed-in accounts other than the active one, with the token a query as that account would use
    /// (only fetched when the user allows all accounts).
    others: Vec<(String, String)>,
    logins: std::collections::BTreeMap<String, Option<String>>,
}

impl Accounts {
    fn load(targets: &[Target], all_accounts: bool) -> Accounts {
        let signed_in = actions::gh_accounts();
        let active = signed_in.iter().find(|a| a.1).map(|a| a.0.clone());
        let others = if all_accounts { signed_in.iter().filter(|(_, is_active)| !is_active).filter_map(|(a, _)| actions::gh_token(a).ok().map(|t| (a.clone(), t))).collect() } else { Vec::new() };
        let aliases: std::collections::BTreeSet<&str> = targets.iter().filter_map(|t| t.alias.as_deref()).collect();
        let logins = std::thread::scope(|scope| {
            let jobs: Vec<_> = aliases.iter().map(|a| (a.to_string(), scope.spawn(move || actions::ssh_login(a)))).collect();
            jobs.into_iter().map(|(a, j)| (a, j.join().ok().flatten())).collect()
        });
        Accounts { all_accounts, signed_in, active, others, logins }
    }
}

fn newest_pr(repo: &str, token: Option<&str>) -> Option<String> {
    let text = actions::run_gh_as(&["pr", "list", "-R", repo, "--state", "all", "--limit", "1", "--json", "createdAt"], token).ok()?;
    let v: Value = serde_json::from_str(&text).ok()?;
    instant(&v[0], "createdAt")
}

/// Whether an account can see the repo, and what it may do there. `gh pr list --search` answers an
/// empty list for a repository the account cannot see instead of failing, so visibility is asked
/// separately, with a call that does fail.
fn probe(repo: &str, token: Option<&str>) -> Result<String, String> {
    let text = actions::run_gh_as(&["repo", "view", repo, "--json", "viewerPermission,pushedAt"], token)?;
    let v: Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
    let permission = v["viewerPermission"].as_str().unwrap_or("unknown").to_ascii_lowercase();
    Ok(match instant(&v, "pushedAt") {
        Some(at) => format!("{permission} access; last push {at}"),
        None => format!("{permission} access"),
    })
}

fn query_repo(t: &Target, query: &str, ctx: &Accounts) -> RepoStats {
    let repo = t.repo.as_str();
    let ask = |token: Option<&str>| {
        let prs = actions::run_gh_as(&["pr", "list", "-R", repo, "--state", "all", "--limit", "100", "--search", query, "--json", "number,title,url,state,isDraft,author,headRefName,createdAt,mergedAt,closedAt,additions,deletions,changedFiles,labels,body"], token)?;
        // Commit trailers are the strongest mark but GitHub caps how many nodes one query may touch, so only the newest PRs are asked for them.
        let with_commits = actions::run_gh_as(&["pr", "list", "-R", repo, "--state", "all", "--limit", "20", "--search", query, "--json", "number,state,author,createdAt,headRefName,labels,body,commits"], token).and_then(|text| parse_commit_marks(&text));
        let issues = actions::run_gh_as(&["issue", "list", "-R", repo, "--state", "all", "--limit", "100", "--search", query, "--json", "number,title,state,author,createdAt,closedAt"], token)?;
        for text in [&prs, &issues] {
            if !serde_json::from_str::<Value>(text).map_err(|_| "Couldn't read GitHub's response.")?.is_array() {
                return Err("Couldn't read GitHub's response.".into());
            }
        }
        let incomplete = with_commits.is_err();
        Ok::<_, String>((merge_marks(parse_prs(&prs), &with_commits.unwrap_or_default()), parse_issues(&issues), incomplete))
    };
    let login = t.alias.as_ref().and_then(|a| ctx.logins.get(a)).cloned().flatten();
    let result = |prs: Vec<Pr>, issues: Vec<Issue>, error: Option<String>, account: Option<String>, connect: bool, note: Option<String>, token: Option<&str>| {
        let last_pr = if prs.is_empty() && error.is_none() { newest_pr(repo, token) } else { None };
        RepoStats { repo: repo.into(), project: t.project.clone(), prs, issues, error, account, profile: t.alias.clone(), login: login.clone(), connect, last_pr, note, attribution_incomplete: false }
    };
    let is = |a: &str, b: &str| a.eq_ignore_ascii_case(b);

    // The account the SSH profile signs in as comes first; without that knowledge, the active one and then the rest.
    let mut candidates: Vec<(Option<&str>, Option<&str>)> = Vec::new();
    let active = ctx.active.as_deref();
    match login.as_deref() {
        Some(l) if active.is_some_and(|a| is(a, l)) => candidates.push((active, None)),
        Some(l) => match ctx.others.iter().find(|(n, _)| is(n, l)) {
            Some((n, tok)) => candidates.push((Some(n), Some(tok))),
            None => candidates.push((active, None)),
        },
        None => {
            candidates.push((active, None));
            candidates.extend(ctx.others.iter().map(|(n, tok)| (Some(n.as_str()), Some(tok.as_str()))));
        }
    }
    for (name, token) in &candidates {
        if let Ok(note) = probe(repo, *token) {
            return match ask(*token) {
                Ok((prs, issues, incomplete)) => {
                    let empty = prs.is_empty();
                    let mut stats = result(prs, issues, None, token.and(*name).map(String::from), false, empty.then_some(note), *token);
                    stats.attribution_incomplete = incomplete;
                    stats
                }
                Err(e) => result(vec![], vec![], Some(e), None, false, None, *token),
            };
        }
    }
    let known = login.as_deref().is_some_and(|l| active.is_some_and(|a| is(a, l)) || ctx.others.iter().any(|(n, _)| is(n, l)));
    let (error, connect) = match &login {
        Some(l) if !known && ctx.all_accounts => (format!("its SSH profile signs in as {l}, who is not signed in to the GitHub CLI"), true),
        Some(l) if !known => (format!("its SSH profile signs in as {l}; turn on “use all my signed-in accounts” to read it"), false),
        Some(l) => (format!("{l} has no access to this repository"), false),
        None => ("no signed-in account can see it".into(), false),
    };
    result(vec![], vec![], Some(error), None, connect, None, None)
}

fn parse_commit_marks(text: &str) -> Result<Vec<Pr>, String> {
    if !serde_json::from_str::<Value>(text).map_err(|_| "Couldn't read GitHub's commit attribution.")?.is_array() {
        return Err("Couldn't read GitHub's commit attribution.".into());
    }
    Ok(parse_prs(text))
}

/// Adds the agent found through commit trailers to PRs the lighter query could not identify.
fn merge_marks(mut prs: Vec<Pr>, with_commits: &[Pr]) -> Vec<Pr> {
    for pr in prs.iter_mut().filter(|p| p.agent.is_none()) {
        if let Some(found) = with_commits.iter().find(|c| c.number == pr.number && c.agent.is_some()) {
            pr.agent = found.agent.clone();
            pr.signal = found.signal.clone();
        }
    }
    prs
}

fn text(v: &Value, key: &str, max: usize) -> String {
    v[key].as_str().unwrap_or("").chars().take(max).collect()
}

fn instant(v: &Value, key: &str) -> Option<String> {
    v[key].as_str().filter(|s| s.parse::<jiff::Timestamp>().is_ok()).map(String::from)
}

fn count(v: &Value, key: &str) -> u64 {
    v[key].as_u64().unwrap_or(0)
}

fn github_url(url: &str) -> String {
    if url.starts_with("https://github.com/") && !url.contains(char::is_whitespace) { url.chars().take(300).collect() } else { String::new() }
}

/// Which agent made a pull request, from marks it leaves: the bot account, the branch it pushed,
/// the footer or co-author line in the text, a label. `None` means no mark, not "human".
pub fn detect_agent(author: &str, head: &str, body: &str, labels: &[String], commits: &str) -> Option<(&'static str, &'static str)> {
    let author = author.to_ascii_lowercase();
    let head = head.to_ascii_lowercase();
    if author == "copilot" || author.contains("copilot-swe-agent") {
        return Some(("copilot", "author"));
    }
    for agent in ["claude", "codex", "copilot"] {
        if head.starts_with(&format!("{agent}/")) {
            return Some((agent, "branch"));
        }
    }
    let body = body.to_ascii_lowercase();
    if body.contains("generated with [claude code]") || body.contains("generated with claude code") {
        return Some(("claude", "footer"));
    }
    let commits = commits.to_ascii_lowercase();
    if commits.contains("noreply@anthropic.com") || commits.contains("co-authored-by: claude") {
        return Some(("claude", "co-author"));
    }
    if commits.contains("co-authored-by: copilot") || commits.contains("copilot@github.com") {
        return Some(("copilot", "co-author"));
    }
    if commits.contains("co-authored-by: codex") || commits.contains("co-authored-by: chatgpt") {
        return Some(("codex", "co-author"));
    }
    for agent in ["claude", "codex", "copilot"] {
        if labels.iter().any(|l| l.to_ascii_lowercase() == agent) {
            return Some((agent, "label"));
        }
    }
    None
}

fn label_names(v: &Value) -> Vec<String> {
    v["labels"].as_array().map(|a| a.iter().filter_map(|l| l["name"].as_str()).take(20).map(String::from).collect()).unwrap_or_default()
}

fn commit_text(v: &Value) -> String {
    let mut out = String::new();
    for c in v["commits"].as_array().into_iter().flatten().take(60) {
        out.push_str(c["messageBody"].as_str().unwrap_or(""));
        out.push('\n');
        for a in c["authors"].as_array().into_iter().flatten().take(5) {
            out.push_str(a["email"].as_str().unwrap_or(""));
            out.push('\n');
        }
    }
    out
}

pub fn parse_prs(json: &str) -> Vec<Pr> {
    let Ok(Value::Array(list)) = serde_json::from_str::<Value>(json) else { return vec![] };
    list.iter()
        .take(MAX_PRS)
        .filter_map(|v| {
            let number = v["number"].as_u64()?;
            let created = instant(v, "createdAt")?;
            let author = text(&v["author"], "login", 80);
            let head = text(v, "headRefName", 100);
            let found = detect_agent(&author, &head, v["body"].as_str().unwrap_or(""), &label_names(v), &commit_text(v));
            let state = match v["state"].as_str()? {
                "MERGED" => "merged",
                "CLOSED" => "closed",
                _ => "open",
            };
            Some(Pr {
                number,
                title: text(v, "title", 140),
                url: github_url(v["url"].as_str().unwrap_or("")),
                state: state.into(),
                draft: v["isDraft"].as_bool().unwrap_or(false),
                bot: v["author"]["is_bot"].as_bool().unwrap_or(false),
                author,
                head,
                created,
                merged: instant(v, "mergedAt"),
                closed: instant(v, "closedAt"),
                additions: count(v, "additions"),
                deletions: count(v, "deletions"),
                files: count(v, "changedFiles"),
                agent: found.map(|f| f.0.into()),
                signal: found.map(|f| f.1.into()),
            })
        })
        .collect()
}

pub fn parse_issues(json: &str) -> Vec<Issue> {
    let Ok(Value::Array(list)) = serde_json::from_str::<Value>(json) else { return vec![] };
    list.iter()
        .take(MAX_ISSUES)
        .filter_map(|v| {
            Some(Issue {
                number: v["number"].as_u64()?,
                title: text(v, "title", 140),
                state: if v["state"].as_str()? == "CLOSED" { "closed" } else { "open" }.into(),
                author: text(&v["author"], "login", 80),
                created: instant(v, "createdAt")?,
                closed: instant(v, "closedAt"),
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preview_is_bounded_and_requires_a_known_pull_request() {
        let prs = parse_prs(r#"[{"number":7,"state":"OPEN","createdAt":"2026-06-01T10:00:00Z"}]"#);
        let stats = GithubStats { active: Some("primary".into()), repos: vec![RepoStats { repo: "example/project".into(), prs, account: Some("other".into()), ..Default::default() }], ..Default::default() };
        assert_eq!(preview_account(&stats, "example/project", 7).unwrap(), "other");
        assert!(preview_account(&stats, "example/project", 8).is_err());
        assert!(preview_account(&stats, "../project", 7).is_err());
        assert!(preview_account(&GithubStats { repos: vec![RepoStats { repo: "example/project".into(), prs: stats.repos[0].prs.clone(), ..Default::default() }], ..Default::default() }, "example/project", 7).is_err());
        let json = serde_json::json!([{"filename":"src/a.rs","status":"modified","additions":1,"deletions":0,"patch":"x".repeat(PREVIEW_CHARS + 1)}, {"filename":"image.png","status":"added","additions":0,"deletions":0}]).to_string();
        let files = preview_files(&json).unwrap();
        assert_eq!(files[0].patch.as_ref().unwrap().len(), PREVIEW_CHARS);
        assert!(files[0].truncated);
        assert!(files[1].patch.is_none());
        assert!(preview_files("{}").is_err());
        assert!(preview_files(r#"[{}]"#).is_err());
        let many = serde_json::json!((0..PREVIEW_FILES + 1).map(|_| serde_json::json!({"filename":"x","status":"modified","additions":0,"deletions":0,"patch":"é".repeat(PREVIEW_CHARS + 1)})).collect::<Vec<_>>()).to_string();
        let files = preview_files(&many).unwrap();
        assert_eq!(files.len(), PREVIEW_FILES);
        assert_eq!(files[0].patch.as_ref().unwrap().chars().count(), PREVIEW_CHARS);
        assert!(files[0].truncated);
    }

    #[test]
    fn invalid_commit_attribution_is_reported() {
        assert!(parse_commit_marks("[]").is_ok());
        assert!(parse_commit_marks("{}").is_err());
        assert!(parse_commit_marks("not json").is_err());
    }

    #[test]
    fn reads_the_origin_remote_in_every_url_shape() {
        let cfg = |url: &str| format!("[core]\n\turl = https://example.com/no/no\n[remote \"upstream\"]\n\turl = git@github.com:up/stream.git\n[remote \"origin\"]\n\turl = {url}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n");
        for url in ["https://github.com/acme/widget.git", "https://github.com/acme/widget", "git@github.com:acme/widget.git", "ssh://git@github.com/acme/widget.git", "https://user@github.com/acme/widget.git/"] {
            assert_eq!(repo_from_config(&cfg(url)).map(|r| r.repo).as_deref(), Some("acme/widget"), "{url}");
        }
        let aliased = repo_from_config(&cfg("git@personal:acme/widget.git")).unwrap();
        assert_eq!((aliased.repo.as_str(), aliased.alias.as_deref()), ("acme/widget", Some("personal")));
        assert_eq!(repo_from_config(&cfg("ssh://git@work-alias/acme/widget.git")).unwrap().alias.as_deref(), Some("work-alias"));
        assert_eq!(repo_from_config(&cfg("git@github.com:acme/widget.git")).unwrap().alias, None);
        for url in ["git@gitlab.com:acme/widget.git", "git@bitbucket.org:acme/widget.git", "https://gitlab.com/acme/widget.git", "https://github.com/acme", "https://github.com/-evil/x", "https://github.com/a/b/c", "file:///c/repo"] {
            assert_eq!(repo_from_config(&cfg(url)), None, "{url}");
        }
        assert_eq!(repo_from_config("[core]\n\tbare = false\n"), None);
    }

    #[test]
    fn repo_names_cannot_smuggle_flags_or_paths() {
        assert!(valid_repo("a-b/c_d.e"));
        for bad in ["", "a", "a/b/c", "-a/b", "a/-b", "a/..", "a b/c", "a/b;rm", "../x", "a/b\n"] {
            assert!(!valid_repo(bad), "{bad:?}");
        }
    }

    #[test]
    fn marks_identify_the_agent_and_absence_means_unknown() {
        let none: [String; 0] = [];
        assert_eq!(detect_agent("Copilot", "x", "", &none, ""), Some(("copilot", "author")));
        assert_eq!(detect_agent("me", "claude/fix-it", "", &none, ""), Some(("claude", "branch")));
        assert_eq!(detect_agent("me", "x", "🤖 Generated with [Claude Code](https://claude.com/claude-code)", &none, ""), Some(("claude", "footer")));
        assert_eq!(detect_agent("me", "x", "", &none, "Co-Authored-By: Claude <noreply@anthropic.com>"), Some(("claude", "co-author")));
        assert_eq!(detect_agent("me", "x", "", &["Codex".to_string()], ""), Some(("codex", "label")));
        assert_eq!(detect_agent("me", "feature/login", "plain", &none, "fix typo"), None);
    }

    #[test]
    fn commit_marks_fill_in_what_the_light_query_missed() {
        let pr = |number, agent: Option<&str>| Pr { number, title: String::new(), url: String::new(), state: "open".into(), draft: false, author: String::new(), bot: false, head: String::new(), created: "2026-06-01T10:00:00Z".into(), merged: None, closed: None, additions: 0, deletions: 0, files: 0, agent: agent.map(Into::into), signal: agent.map(|_| "co-author".into()) };
        let merged = merge_marks(vec![pr(1, None), pr(2, None), pr(3, Some("codex"))], &[pr(1, Some("claude")), pr(3, Some("claude"))]);
        assert_eq!(merged.iter().map(|p| p.agent.as_deref()).collect::<Vec<_>>(), [Some("claude"), None, Some("codex")]);
    }

    #[test]
    fn parses_gh_output_and_tolerates_junk() {
        let json = r#"[
          {"number":7,"title":"Add login","url":"https://github.com/a/b/pull/7","state":"MERGED","isDraft":false,"author":{"login":"me","is_bot":false},
           "headRefName":"feat/x","createdAt":"2026-06-01T10:00:00Z","mergedAt":"2026-06-01T12:30:00Z","closedAt":"2026-06-01T12:30:00Z",
           "additions":40,"deletions":5,"changedFiles":3,"labels":[],"body":"","commits":[{"messageBody":"Co-Authored-By: Claude <noreply@anthropic.com>","authors":[{"email":"me@x.dev"}]}]},
          {"number":8,"state":"OPEN","createdAt":"not a date"},
          {"title":"no number"}
        ]"#;
        let prs = parse_prs(json);
        assert_eq!(prs.len(), 1);
        assert_eq!((prs[0].state.as_str(), prs[0].agent.as_deref(), prs[0].signal.as_deref(), prs[0].additions), ("merged", Some("claude"), Some("co-author"), 40));
        assert!(parse_prs("nope").is_empty() && parse_prs("{}").is_empty());
        let evil = r#"[{"number":1,"state":"OPEN","createdAt":"2026-06-01T10:00:00Z","url":"javascript:alert(1)"}]"#;
        assert_eq!(parse_prs(evil)[0].url, "");
        let issues = parse_issues(r#"[{"number":3,"title":"Bug","state":"CLOSED","author":{"login":"u"},"createdAt":"2026-06-01T10:00:00Z","closedAt":"2026-06-02T10:00:00Z"},{"state":"OPEN"}]"#);
        assert_eq!((issues.len(), issues[0].state.as_str()), (1, "closed"));
    }
}
