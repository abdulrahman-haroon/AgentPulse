use crate::blueprint::{Diagram, Edge, Node, Shape};
use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

pub struct Files<'a> {
    pub read: &'a dyn Fn(&str) -> Option<String>,
    pub exists: &'a dyn Fn(&str) -> bool,
}

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
enum Layer {
    Frontend,
    Backend,
    Data,
}

const JS: [(&str, &str, Layer); 12] = [
    ("react", "React", Layer::Frontend),
    ("vue", "Vue", Layer::Frontend),
    ("svelte", "Svelte", Layer::Frontend),
    ("next", "Next.js", Layer::Frontend),
    ("@tauri-apps/api", "Tauri window", Layer::Frontend),
    ("electron", "Electron", Layer::Frontend),
    ("express", "Express", Layer::Backend),
    ("fastify", "Fastify", Layer::Backend),
    ("@nestjs/core", "NestJS", Layer::Backend),
    ("prisma", "Prisma", Layer::Data),
    ("mongoose", "MongoDB driver", Layer::Data),
    ("pg", "PostgreSQL driver", Layer::Data),
];
const RUST: [(&str, &str, Layer); 7] = [
    ("tauri", "Tauri backend", Layer::Backend),
    ("axum", "Axum server", Layer::Backend),
    ("actix-web", "Actix server", Layer::Backend),
    ("rocket", "Rocket server", Layer::Backend),
    ("sqlx", "SQL access", Layer::Data),
    ("diesel", "SQL access", Layer::Data),
    ("rusqlite", "SQLite", Layer::Data),
];
const PY: [(&str, &str, Layer); 4] = [
    ("django", "Django", Layer::Backend),
    ("flask", "Flask", Layer::Backend),
    ("fastapi", "FastAPI", Layer::Backend),
    ("sqlalchemy", "SQL access", Layer::Data),
];

fn toml_keys(text: &str) -> BTreeSet<String> {
    let mut in_deps = false;
    let mut keys = BTreeSet::new();
    for line in text.lines().map(str::trim) {
        if let Some(section) = line.strip_prefix('[') {
            in_deps = section.trim_end_matches(']').ends_with("dependencies");
        } else if in_deps {
            if let Some((k, _)) = line.split_once('=') {
                keys.insert(k.trim().to_string());
            }
        }
    }
    keys
}

fn requirement_names(text: &str) -> BTreeSet<String> {
    text.lines()
        .map(|l| l.trim().to_ascii_lowercase())
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
        .map(|l| l.split(|c: char| !(c.is_ascii_alphanumeric() || c == '-' || c == '_')).next().unwrap_or("").to_string())
        .collect()
}

fn compose_services(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut in_services = false;
    for line in text.lines() {
        let indent = line.len() - line.trim_start().len();
        let t = line.trim();
        if t.is_empty() || t.starts_with('#') {
            continue;
        }
        if indent == 0 {
            in_services = t == "services:";
        } else if in_services && indent <= 4 && t.ends_with(':') && !t.contains(' ') {
            out.push(t.trim_end_matches(':').chars().filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_')).take(30).collect());
        }
    }
    out.truncate(12);
    out
}

fn is_store(name: &str) -> bool {
    ["postgres", "mysql", "mariadb", "mongo", "redis", "db", "sqlite", "elastic"].iter().any(|s| name.to_ascii_lowercase().contains(s))
}

pub fn sketch(name: &str, files: &Files) -> Option<(Diagram, Vec<String>)> {
    let mut parts: Vec<(Layer, String, Shape)> = Vec::new();
    let mut detected: Vec<String> = Vec::new();
    let mut add = |layer: Layer, label: &str, shape: Shape, what: &str, parts: &mut Vec<(Layer, String, Shape)>| {
        if !parts.iter().any(|p| p.1 == label) {
            parts.push((layer, label.to_string(), shape));
        }
        detected.push(what.to_string());
    };

    if let Some(text) = (files.read)("package.json") {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) {
            let mut deps = BTreeSet::new();
            for key in ["dependencies", "devDependencies"] {
                if let Some(o) = v[key].as_object() {
                    deps.extend(o.keys().cloned());
                }
            }
            for (dep, label, layer) in JS {
                if deps.contains(dep) {
                    add(layer, label, Shape::Box, "package.json", &mut parts);
                }
            }
            if deps.is_empty() && !parts.iter().any(|p| p.0 == Layer::Frontend) {
                add(Layer::Backend, "Node.js app", Shape::Box, "package.json", &mut parts);
            }
        }
    }
    for path in ["src-tauri/Cargo.toml", "Cargo.toml"] {
        if let Some(text) = (files.read)(path) {
            let keys = toml_keys(&text);
            let mut matched = false;
            for (dep, label, layer) in RUST {
                if keys.contains(dep) {
                    add(layer, label, Shape::Box, path, &mut parts);
                    matched = true;
                }
            }
            if !matched {
                add(Layer::Backend, "Rust crate", Shape::Box, path, &mut parts);
            }
        }
    }
    let python: BTreeSet<String> = ["requirements.txt"]
        .iter()
        .filter_map(|p| (files.read)(p))
        .flat_map(|t| requirement_names(&t))
        .chain(
            (files.read)("pyproject.toml")
                .map(|t| t.lines().flat_map(|l| requirement_names(&l.replace(['"', '\'', ','], " "))).collect::<Vec<_>>())
                .unwrap_or_default(),
        )
        .collect();
    for (dep, label, layer) in PY {
        if python.contains(dep) {
            add(layer, label, Shape::Box, "Python requirements", &mut parts);
        }
    }
    if (files.exists)("pyproject.toml") && !parts.iter().any(|p| p.1.contains("Python")) && python.is_empty() {
        add(Layer::Backend, "Python app", Shape::Box, "pyproject.toml", &mut parts);
    }
    for (file, label) in [("go.mod", "Go service"), ("pom.xml", "Java service"), ("build.gradle", "Java service"), ("Gemfile", "Ruby app")] {
        if (files.exists)(file) {
            add(Layer::Backend, label, Shape::Box, file, &mut parts);
        }
    }
    for file in ["docker-compose.yml", "docker-compose.yaml", "compose.yaml", "compose.yml"] {
        if let Some(text) = (files.read)(file) {
            for service in compose_services(&text) {
                let layer = if is_store(&service) { Layer::Data } else { Layer::Backend };
                let shape = if layer == Layer::Data { Shape::Store } else { Shape::Box };
                add(layer, &service, shape, file, &mut parts);
            }
        }
    }
    if parts.is_empty() {
        return None;
    }

    detected.sort();
    detected.dedup();
    parts.sort_by_key(|p| p.0);
    let root_label: String = name.chars().take(40).collect();
    let mut nodes = vec![Node { id: "repo".into(), label: root_label, shape: Shape::Round, external: false, group: None }];
    let mut edges = Vec::new();
    let mut last_layer: Vec<String> = vec!["repo".into()];
    let mut current: Option<Layer> = None;
    let mut layer_ids: Vec<String> = Vec::new();
    for (i, (layer, label, shape)) in parts.iter().enumerate() {
        if current != Some(*layer) {
            if current.is_some() {
                last_layer = std::mem::take(&mut layer_ids);
            }
            current = Some(*layer);
        }
        let id = format!("n{i}");
        for from in &last_layer {
            edges.push(Edge { from: from.clone(), to: id.clone(), label: None });
        }
        nodes.push(Node { id: id.clone(), label: label.clone(), shape: *shape, external: false, group: None });
        layer_ids.push(id);
    }
    Some((Diagram { direction: "LR".into(), nodes, edges, groups: Vec::new() }, detected))
}

pub fn for_folder(root: &Path, name: &str) -> Option<(Diagram, Vec<String>)> {
    let read = |rel: &str| crate::projectfiles::read_text(root, &root.join(rel));
    let exists = |rel: &str| root.join(rel).canonicalize().is_ok_and(|p| p.starts_with(root) && fs::metadata(p).is_ok());
    sketch(name, &Files { read: &read, exists: &exists })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn run(files: &[(&str, &str)]) -> Option<(Diagram, Vec<String>)> {
        let map: HashMap<String, String> = files.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect();
        let read = |p: &str| map.get(p).cloned();
        let exists = |p: &str| map.contains_key(p);
        sketch("demo", &Files { read: &read, exists: &exists })
    }

    #[test]
    fn nothing_recognised_gives_no_sketch() {
        assert!(run(&[]).is_none());
        assert!(run(&[("package.json", "not json")]).is_none());
    }

    #[test]
    fn web_app_with_database() {
        let (d, found) = run(&[
            ("package.json", r#"{"dependencies":{"react":"19","express":"4"},"devDependencies":{"vite":"8"}}"#),
            ("docker-compose.yml", "services:\n  api:\n    image: x\n  postgres:\n    image: pg\nvolumes:\n  data:\n"),
        ])
        .unwrap();
        let labels: Vec<&str> = d.nodes.iter().map(|n| n.label.as_str()).collect();
        assert_eq!(labels, vec!["demo", "React", "Express", "api", "postgres"]);
        assert_eq!(d.nodes[4].shape, Shape::Store);
        let has = |a: &str, b: &str| d.edges.iter().any(|e| e.from == a && e.to == b);
        assert!(has("repo", "n0") && has("n0", "n1") && has("n0", "n2") && has("n1", "n3") && has("n2", "n3"));
        assert!(!has("n1", "n2"));
        assert_eq!(found, vec!["docker-compose.yml", "package.json"]);
    }

    #[test]
    fn tauri_app() {
        let (d, _) = run(&[
            ("package.json", r#"{"dependencies":{"react":"19","@tauri-apps/api":"2"}}"#),
            ("src-tauri/Cargo.toml", "[package]\nname = \"x\"\n\n[dependencies]\ntauri = { version = \"2\" }\nserde = \"1\"\n"),
        ])
        .unwrap();
        let labels: Vec<&str> = d.nodes.iter().map(|n| n.label.as_str()).collect();
        assert!(labels.contains(&"Tauri backend") && labels.contains(&"React"));
    }

    #[test]
    fn python_requirements_and_go() {
        let (d, _) = run(&[("requirements.txt", "# web\nDjango>=5\nrequests\n"), ("go.mod", "module x")]).unwrap();
        let labels: Vec<&str> = d.nodes.iter().map(|n| n.label.as_str()).collect();
        assert!(labels.contains(&"Django") && labels.contains(&"Go service"));
    }

    #[test]
    fn every_edge_points_at_a_real_node() {
        let (d, _) = run(&[("package.json", r#"{"dependencies":{"react":"1","prisma":"1","express":"1"}}"#)]).unwrap();
        for e in &d.edges {
            assert!(d.nodes.iter().any(|n| n.id == e.from) && d.nodes.iter().any(|n| n.id == e.to));
        }
    }

    #[test]
    fn long_names_are_capped() {
        let read = |p: &str| (p == "go.mod").then(|| "x".to_string());
        let exists = |p: &str| p == "go.mod";
        let (d, _) = sketch(&"n".repeat(300), &Files { read: &read, exists: &exists }).unwrap();
        assert_eq!(d.nodes[0].label.chars().count(), 40);
    }
}
