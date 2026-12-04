use crate::blueprint::{self, Decision, Diagram, StackRow};
use serde::Serialize;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

const MAX_FILE: u64 = 256 * 1024;
const MAX_DECISIONS: usize = 200;

#[derive(Serialize, Debug, Default, PartialEq)]
pub struct Blueprint {
    pub folder_found: bool,
    pub has_blueprint: bool,
    pub diagram: Option<Diagram>,
    pub diagram_error: Option<String>,
    pub stack: Vec<StackRow>,
    pub decisions: Vec<Decision>,
    pub mapping: bool,
    pub sketch: Option<Diagram>,
    pub detected: Vec<String>,
}

fn inside(root: &Path, path: &Path) -> Option<PathBuf> {
    let real = path.canonicalize().ok()?;
    real.starts_with(root).then_some(real)
}

pub fn read_text(root: &Path, path: &Path) -> Option<String> {
    let real = inside(root, path)?;
    let meta = fs::metadata(&real).ok()?;
    if !meta.is_file() || meta.len() > MAX_FILE {
        return None;
    }
    let mut text = String::new();
    fs::File::open(real).ok()?.take(MAX_FILE).read_to_string(&mut text).ok()?;
    Some(text)
}

pub fn read_blueprint(folder: &Path) -> Blueprint {
    let mut out = read_parts(folder);
    if out.folder_found && !out.has_blueprint {
        let Ok(root) = folder.canonicalize() else { return out };
        let name = crate::logs::project_name(&folder.to_string_lossy());
        if let Some((diagram, detected)) = crate::scan::for_folder(&root, &name) {
            out.sketch = Some(diagram);
            out.detected = detected;
        }
    }
    out
}

fn read_parts(folder: &Path) -> Blueprint {
    let raw = folder.to_string_lossy();
    if !folder.is_absolute() || raw.starts_with(r"\\") || raw.starts_with("//") {
        return Blueprint::default();
    }
    let Ok(root) = folder.canonicalize() else { return Blueprint::default() };
    if !root.is_dir() || root.to_string_lossy().starts_with(r"\?\UNC\") {
        return Blueprint::default();
    }
    let dir = root.join("blueprint");
    let mut out = Blueprint { folder_found: true, mapping: root.join(crate::starter::BRIEF_FILE).is_file(), ..Default::default() };

    if let Some(text) = read_text(&root, &dir.join("architecture.md")) {
        out.has_blueprint = true;
        match blueprint::parse_diagram(&text) {
            Ok(d) => out.diagram = Some(d),
            Err(e) => out.diagram_error = Some(e),
        }
    }
    if let Some(text) = read_text(&root, &dir.join("stack.md")) {
        out.has_blueprint = true;
        out.stack = blueprint::parse_stack(&text);
    }
    if let Some(decisions) = inside(&root, &dir.join("decisions")).and_then(|d| fs::read_dir(d).ok()) {
        let names = decisions
            .flatten()
            .filter_map(|e| Some((e.file_name().to_str()?.to_string(), e.path())))
            .filter(|(n, _)| n.starts_with("ADR-") && n.ends_with(".md"))
            .take(MAX_DECISIONS);
        for (name, path) in names {
            if let Some(d) = read_text(&root, &path).and_then(|t| blueprint::parse_decision(&name, &t)) {
                out.has_blueprint = true;
                out.decisions.push(d);
            }
        }
        out.decisions.sort_by_key(|d| d.number);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Dir(PathBuf);
    impl Dir {
        fn new(name: &str) -> Dir {
            let p = std::env::temp_dir().join(format!("jharoka-test-{}-{name}", std::process::id()));
            let _ = fs::remove_dir_all(&p);
            fs::create_dir_all(&p).unwrap();
            Dir(p)
        }
        fn write(&self, rel: &str, text: &str) {
            let p = self.0.join(rel);
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, text).unwrap();
        }
    }
    impl Drop for Dir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn this_repos_own_blueprint_is_valid() {
        let b = read_blueprint(&Path::new(env!("CARGO_MANIFEST_DIR")).join(".."));
        assert!(b.diagram_error.is_none());
        let d = b.diagram.expect("diagram");
        assert!(d.nodes.len() > 8 && d.nodes.iter().any(|n| n.external));
        assert!(d.edges.iter().all(|e| d.nodes.iter().any(|n| n.id == e.from) && d.nodes.iter().any(|n| n.id == e.to)));
        assert!(b.stack.iter().all(|r| r.source.starts_with("https://") && !r.date.is_empty()));
        assert!(b.decisions.iter().enumerate().all(|(i, d)| d.number as usize == i + 1));
    }

    #[test]
    fn relative_and_network_folders_are_refused() {
        assert!(!read_blueprint(Path::new("relative/dir")).folder_found);
        assert!(!read_blueprint(Path::new(r"\server\share\app")).folder_found);
        assert!(!read_blueprint(Path::new("//server/share/app")).folder_found);
    }

    #[test]
    fn mapping_is_true_while_the_brief_file_exists() {
        let d = Dir::new("mapping");
        assert!(!read_blueprint(&d.0).mapping);
        d.write(crate::starter::BRIEF_FILE, "x");
        assert!(read_blueprint(&d.0).mapping);
    }

    #[test]
    fn missing_folder_and_empty_folder() {
        assert!(!read_blueprint(Path::new("Z:/definitely/not/here")).folder_found);
        let d = Dir::new("empty");
        let b = read_blueprint(&d.0);
        assert!(b.folder_found && !b.has_blueprint);
    }

    #[test]
    fn reads_all_three_parts_in_order() {
        let d = Dir::new("full");
        d.write("blueprint/architecture.md", "```mermaid\nflowchart TD\na --> b\n```");
        d.write("blueprint/stack.md", "| Tool | Version | Why | Source | Date |\n|---|---|---|---|---|\n| X | 1 | y | https://x.dev | 2026-01-02 |");
        d.write("blueprint/decisions/ADR-002-b.md", "# ADR-002: Second\n");
        d.write("blueprint/decisions/ADR-001-a.md", "# ADR-001: First\n");
        d.write("blueprint/decisions/notes.md", "# ignored\n");
        let b = read_blueprint(&d.0);
        assert!(b.has_blueprint);
        assert_eq!(b.diagram.unwrap().edges.len(), 1);
        assert_eq!(b.stack.len(), 1);
        assert_eq!(b.decisions.iter().map(|x| x.number).collect::<Vec<_>>(), vec![1, 2]);
    }

    #[test]
    fn bad_diagram_is_reported_not_fatal() {
        let d = Dir::new("bad");
        d.write("blueprint/architecture.md", "no block");
        let b = read_blueprint(&d.0);
        assert!(b.has_blueprint && b.diagram.is_none() && b.diagram_error.is_some());
    }

    #[test]
    fn oversized_files_are_skipped() {
        let d = Dir::new("big");
        d.write("blueprint/architecture.md", &"x".repeat(MAX_FILE as usize + 1));
        assert!(!read_blueprint(&d.0).has_blueprint);
    }

    #[cfg(unix)]
    #[test]
    fn symlink_out_of_the_folder_is_refused() {
        let outside = Dir::new("outside");
        outside.write("secret.md", "```mermaid\nflowchart TD\na --> b\n```");
        let d = Dir::new("link");
        fs::create_dir_all(d.0.join("blueprint")).unwrap();
        std::os::unix::fs::symlink(outside.0.join("secret.md"), d.0.join("blueprint/architecture.md")).unwrap();
        assert!(!read_blueprint(&d.0).has_blueprint);
    }

    #[test]
    fn inside_rejects_paths_outside_root() {
        let a = Dir::new("a");
        let b = Dir::new("b");
        b.write("f.md", "x");
        let root = a.0.canonicalize().unwrap();
        assert!(inside(&root, &b.0.join("f.md")).is_none());
    }
}
