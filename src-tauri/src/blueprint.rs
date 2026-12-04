use serde::Serialize;
use std::collections::{HashMap, HashSet};

const MAX_NODES: usize = 200;
const MAX_EDGES: usize = 400;
const MAX_LABEL: usize = 60;
const MAX_ROWS: usize = 100;

#[derive(Serialize, Debug, PartialEq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Shape {
    Box,
    Round,
    Store,
}

#[derive(Serialize, Debug, PartialEq, Clone)]
pub struct Node {
    pub id: String,
    pub label: String,
    pub shape: Shape,
    pub external: bool,
    pub group: Option<String>,
}

#[derive(Serialize, Debug, PartialEq, Clone)]
pub struct Edge {
    pub from: String,
    pub to: String,
    pub label: Option<String>,
}

#[derive(Serialize, Debug, PartialEq, Clone)]
pub struct Group {
    pub id: String,
    pub title: String,
}

#[derive(Serialize, Debug, PartialEq, Default)]
pub struct Diagram {
    pub direction: String,
    pub nodes: Vec<Node>,
    pub edges: Vec<Edge>,
    pub groups: Vec<Group>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct StackRow {
    pub tool: String,
    pub version: String,
    pub why: String,
    pub source: String,
    pub date: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Decision {
    pub file: String,
    pub number: u32,
    pub title: String,
    pub status: String,
    pub date: String,
}

fn clean(text: &str) -> String {
    let text: String = text.chars().filter(|c| !c.is_control()).collect();
    let text = text.trim();
    let text = text
        .strip_prefix('"')
        .and_then(|t| t.strip_suffix('"'))
        .unwrap_or(text);
    text.trim().chars().take(MAX_LABEL).collect()
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn valid_date(date: &str) -> bool {
    let b = date.as_bytes();
    b.len() == 10
        && b.iter()
            .enumerate()
            .all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() })
}

fn mermaid_block(markdown: &str) -> Option<String> {
    let mut lines = markdown.lines();
    lines.by_ref().find(|l| l.trim() == "```mermaid")?;
    let mut body = Vec::new();
    for line in lines {
        if line.trim() == "```" {
            return Some(body.join("\n"));
        }
        body.push(line);
    }
    None
}

struct Token {
    id: String,
    declared: Option<(String, Shape)>,
    external: bool,
}

fn token(raw: &str) -> Option<Token> {
    let raw = raw.trim();
    let (raw, external) = match raw.strip_suffix(":::external") {
        Some(r) => (r, true),
        None => (raw, false),
    };
    let end = raw
        .find(|c: char| !(c.is_ascii_alphanumeric() || c == '_'))
        .unwrap_or(raw.len());
    let (id, rest) = raw.split_at(end);
    if !valid_id(id) {
        return None;
    }
    let declared = if rest.is_empty() {
        None
    } else if let Some(inner) = rest.strip_prefix("[(").and_then(|r| r.strip_suffix(")]")) {
        Some((clean(inner), Shape::Store))
    } else if let Some(inner) = rest.strip_prefix('[').and_then(|r| r.strip_suffix(']')) {
        Some((clean(inner), Shape::Box))
    } else if let Some(inner) = rest.strip_prefix('(').and_then(|r| r.strip_suffix(')')) {
        Some((clean(inner), Shape::Round))
    } else {
        return None;
    };
    Some(Token { id: id.to_string(), declared, external })
}

pub fn parse_diagram(markdown: &str) -> Result<Diagram, String> {
    let block = mermaid_block(markdown).ok_or("no mermaid block")?;
    let mut lines = block.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with("%%"));
    let head = lines.next().ok_or("empty diagram")?;
    let direction = head
        .strip_prefix("flowchart ")
        .map(str::trim)
        .filter(|d| ["TD", "TB", "LR", "RL"].contains(d))
        .ok_or("not a flowchart")?
        .to_string();

    let mut diagram = Diagram { direction, ..Default::default() };
    let mut index: HashMap<String, usize> = HashMap::new();
    let mut declared: HashSet<String> = HashSet::new();
    let mut group: Option<String> = None;

    for line in lines {
        if let Some(rest) = line.strip_prefix("subgraph ") {
            if group.is_some() {
                return Err("nested subgraph".into());
            }
            let t = token(rest).ok_or("bad subgraph")?;
            let title = t.declared.map(|d| d.0).unwrap_or_else(|| t.id.clone());
            diagram.groups.push(Group { id: t.id.clone(), title });
            group = Some(t.id);
            continue;
        }
        if line == "end" {
            group = None;
            continue;
        }
        let (left, right, label) = match line.split_once("-->") {
            Some((l, r)) => {
                let r = r.trim_start();
                match r.strip_prefix('|').and_then(|x| x.split_once('|')) {
                    Some((lab, rest)) => (l, rest, Some(clean(lab)).filter(|s| !s.is_empty())),
                    None => (l, r, None),
                }
            }
            None => (line, "", None),
        };
        let is_edge = line.contains("-->");
        let mut tokens = Vec::new();
        for raw in if is_edge { vec![left, right] } else { vec![left] } {
            match token(raw) {
                Some(t) => tokens.push(t),
                None => {
                    tokens.clear();
                    break;
                }
            }
        }
        if tokens.is_empty() || (is_edge && tokens.len() != 2) {
            continue;
        }
        let mut ids = Vec::new();
        for t in tokens {
            let at = match index.get(&t.id) {
                Some(i) => *i,
                None => {
                    if diagram.nodes.len() >= MAX_NODES {
                        return Err("too many nodes".into());
                    }
                    let (label, shape) = t.declared.clone().unwrap_or((t.id.clone(), Shape::Box));
                    diagram.nodes.push(Node {
                        id: t.id.clone(),
                        label,
                        shape,
                        external: t.external,
                        group: group.clone(),
                    });
                    index.insert(t.id.clone(), diagram.nodes.len() - 1);
                    diagram.nodes.len() - 1
                }
            };
            if let Some((label, shape)) = &t.declared {
                if declared.insert(t.id.clone()) {
                    diagram.nodes[at].label = label.clone();
                    diagram.nodes[at].shape = *shape;
                }
            }
            if t.external {
                diagram.nodes[at].external = true;
            }
            ids.push(t.id);
        }
        if is_edge {
            if diagram.edges.len() >= MAX_EDGES {
                return Err("too many edges".into());
            }
            diagram.edges.push(Edge { from: ids[0].clone(), to: ids[1].clone(), label });
        }
    }
    Ok(diagram)
}

pub fn parse_stack(markdown: &str) -> Vec<StackRow> {
    let mut rows = Vec::new();
    let mut in_table = false;
    for line in markdown.lines().map(str::trim) {
        if !line.starts_with('|') {
            if in_table {
                break;
            }
            continue;
        }
        let cells: Vec<&str> = line.trim_matches('|').split('|').map(str::trim).collect();
        if !in_table {
            in_table = cells.len() == 5 && cells[0].eq_ignore_ascii_case("tool");
            continue;
        }
        if cells.len() != 5 || cells[0].chars().all(|c| c == '-' || c == ':') {
            continue;
        }
        if rows.len() >= MAX_ROWS {
            break;
        }
        rows.push(StackRow {
            tool: clean(cells[0]),
            version: clean(cells[1]),
            why: clean(cells[2]),
            source: if cells[3].starts_with("https://") && !cells[3].contains(char::is_whitespace) {
                cells[3].chars().take(300).collect()
            } else {
                String::new()
            },
            date: if valid_date(cells[4]) { cells[4].to_string() } else { String::new() },
        });
    }
    rows
}

pub fn parse_decision(file: &str, text: &str) -> Option<Decision> {
    let stem = file.strip_suffix(".md")?.strip_prefix("ADR-")?;
    let (digits, _) = stem.split_once('-')?;
    if digits.len() < 3 || !digits.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let number: u32 = digits.parse().ok()?;
    let mut title = String::new();
    let (mut status, mut date) = (String::new(), String::new());
    for line in text.lines().map(str::trim) {
        if title.is_empty() {
            if let Some(h) = line.strip_prefix("# ") {
                title = clean(h.split_once(": ").map_or(h, |(_, t)| t));
            }
        }
        if let Some(s) = line.strip_prefix("Status:") {
            if status.is_empty() {
                status = clean(s);
            }
        } else if let Some(d) = line.strip_prefix("Date:") {
            let d = d.trim();
            if date.is_empty() && valid_date(d) {
                date = d.to_string();
            }
        }
    }
    if title.is_empty() {
        return None;
    }
    Some(Decision { file: file.to_string(), number, title, status, date })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wrap(body: &str) -> String {
        format!("# Arch\n\n```mermaid\n{body}\n```\n")
    }

    #[test]
    fn parses_nodes_edges_groups_and_externals() {
        let d = parse_diagram(&wrap(
            "flowchart LR\nsubgraph app[App]\nui[UI]\napi(API)\nend\ndb[(Store)]\nui -->|calls| api\napi --> db\nx[Mail]:::external\napi --> x",
        ))
        .unwrap();
        assert_eq!(d.direction, "LR");
        assert_eq!(d.groups, vec![Group { id: "app".into(), title: "App".into() }]);
        let ui = &d.nodes[0];
        assert_eq!((ui.label.as_str(), ui.shape, ui.group.as_deref()), ("UI", Shape::Box, Some("app")));
        assert_eq!(d.nodes[1].shape, Shape::Round);
        assert_eq!(d.nodes[2].shape, Shape::Store);
        assert_eq!(d.nodes[2].group, None);
        assert!(d.nodes[3].external);
        assert_eq!(d.edges.len(), 3);
        assert_eq!(d.edges[0].label.as_deref(), Some("calls"));
    }

    #[test]
    fn first_declaration_wins_and_crlf_is_fine() {
        let d = parse_diagram(&wrap("flowchart TD\r\na[One]\r\na[Two]\r\na --> b")).unwrap();
        assert_eq!(d.nodes.len(), 2);
        assert_eq!(d.nodes[0].label, "One");
        assert_eq!(d.nodes[1].label, "b");
    }

    #[test]
    fn late_declaration_fills_in_an_implicit_node() {
        let d = parse_diagram(&wrap("flowchart TD\na --> b\nb(Real)\nb[Other]")).unwrap();
        assert_eq!((d.nodes[1].label.as_str(), d.nodes[1].shape), ("Real", Shape::Round));
    }

    #[test]
    fn first_status_and_date_win() {
        let d = parse_decision("ADR-001-x.md", "# T\nStatus: accepted\nDate: 2026-01-01\nbody\nStatus: rejected\nDate: 2030-01-01").unwrap();
        assert_eq!((d.status.as_str(), d.date.as_str()), ("accepted", "2026-01-01"));
    }

    #[test]
    fn edge_with_inline_declarations() {
        let d = parse_diagram(&wrap("flowchart TD\na[A] --> b[B]")).unwrap();
        assert_eq!(d.nodes.len(), 2);
        assert_eq!(d.nodes[1].label, "B");
    }

    #[test]
    fn rejects_bad_input() {
        assert!(parse_diagram("no block here").is_err());
        assert!(parse_diagram(&wrap("graph TD\na --> b")).is_err());
        assert!(parse_diagram(&wrap("flowchart XX\na --> b")).is_err());
        assert!(parse_diagram(&wrap("flowchart TD\nsubgraph a\nsubgraph b\nend\nend")).is_err());
        let mut unterminated = String::from("```mermaid\nflowchart TD\na --> b");
        assert!(parse_diagram(&unterminated).is_err());
        unterminated.push_str("\n```");
        assert!(parse_diagram(&unterminated).is_ok());
    }

    #[test]
    fn ignores_unknown_lines_and_chains() {
        let d = parse_diagram(&wrap(
            "flowchart TD\nclassDef x fill:#f00\na --> b --> c\nstyle a fill:#fff\n%% note\nclick a href \"javascript:alert(1)\"\nb --> c",
        ))
        .unwrap();
        assert_eq!(d.edges.len(), 1);
        assert_eq!(d.nodes.len(), 2);
    }

    #[test]
    fn labels_are_plain_short_text() {
        let long = "x".repeat(200);
        let d = parse_diagram(&wrap(&format!("flowchart TD\na[\"<b>hi</b>\u{7}\"]\nb[{long}]"))).unwrap();
        assert_eq!(d.nodes[0].label, "<b>hi</b>");
        assert_eq!(d.nodes[1].label.chars().count(), MAX_LABEL);
    }

    #[test]
    fn size_limits_hold() {
        let many: String = (0..=MAX_NODES).map(|i| format!("n{i}[N]\n")).collect();
        assert!(parse_diagram(&wrap(&format!("flowchart TD\n{many}"))).is_err());
    }

    #[test]
    fn stack_table_keeps_only_https_sources_and_real_dates() {
        let md = "# Stack\n\n| Tool | Version | Why | Source | Date |\n|---|---|---|---|---|\n| Vite | 7.1.0 | fast | https://vite.dev/blog | 2026-12-01 |\n| Odd | 1 | x | javascript:alert(1) | soon |\n\ntext\n| Tool | Version | Why | Source | Date |\n| Later | 1 | x | https://a.b | 2026-01-01 |\n";
        let rows = parse_stack(md);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].source, "https://vite.dev/blog");
        assert_eq!(rows[1].source, "");
        assert_eq!(rows[1].date, "");
    }

    #[test]
    fn stack_without_table_is_empty() {
        assert!(parse_stack("nothing").is_empty());
        assert!(parse_stack("| a | b |\n|---|---|\n| 1 | 2 |").is_empty());
    }

    #[test]
    fn decision_records() {
        let text = "# ADR-007: Use SQLite\n\nStatus: accepted\nDate: 2026-12-02\n\n## Context\n";
        let d = parse_decision("ADR-007-use-sqlite.md", text).unwrap();
        assert_eq!((d.number, d.title.as_str(), d.status.as_str(), d.date.as_str()), (7, "Use SQLite", "accepted", "2026-12-02"));
        assert!(parse_decision("notes.md", text).is_none());
        assert!(parse_decision("ADR-7-x.md", text).is_none());
        assert!(parse_decision("ADR-007-x.md", "no heading").is_none());
        assert_eq!(parse_decision("ADR-008-x.md", "# T\nDate: bad").unwrap().date, "");
    }
}
