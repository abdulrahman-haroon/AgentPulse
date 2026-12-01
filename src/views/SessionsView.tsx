import { useEffect, useMemo, useState } from "react";
import { focusSession, handoff, openSession, readSession, searchConversations, sessionChanges, sessionHistory, setMarks, type Marks, type Message, type SessionRow } from "../api";
import { duration, money, tokens } from "../format";
import { SearchIcon } from "../components/Icons";
import { ProviderTag, providerName } from "../components/Agents";

const WHEN = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** Wraps each occurrence of any search word in <mark>. Text stays text: no HTML is built. */
function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length || !text) return <>{text}</>;
  const lower = text.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    let hit: { at: number; len: number } | null = null;
    for (const w of words) {
      const at = lower.indexOf(w, i);
      if (at !== -1 && (!hit || at < hit.at)) hit = { at, len: w.length };
    }
    if (!hit) break;
    if (hit.at > i) parts.push(text.slice(i, hit.at));
    parts.push(<mark key={hit.at}>{text.slice(hit.at, hit.at + hit.len)}</mark>);
    i = hit.at + hit.len;
  }
  parts.push(text.slice(i));
  return <>{parts}</>;
}

type Panel = "read" | "edit" | "handoff" | "files";

function ReadPanel({ id, words }: { id: string; words: string[] }) {
  const [data, setData] = useState<{ messages: Message[]; hidden: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { readSession(id).then(setData).catch((e) => setError(String(e))); }, [id]);
  if (error) return <p className="reply-error" role="alert">{error}</p>;
  if (!data) return <p className="muted">Reading…</p>;
  if (data.messages.length === 0) return <p className="muted">No conversation text found for this session.</p>;
  return (
    <>
      {data.hidden > 0 && <p className="muted">{data.hidden} older messages not shown.</p>}
      <ol className="chat">
        {data.messages.map((m, i) => (
          <li key={i} className={`chat-${m.role}`}>
            <span className="chat-who">{m.role === "you" ? "You" : "Agent"}</span>
            <p><Highlight text={m.text} words={words} /></p>
          </li>
        ))}
      </ol>
    </>
  );
}

function EditPanel({ s, onSaved }: { s: SessionRow; onSaved: (m: Marks) => void }) {
  const [name, setName] = useState(s.marks.name);
  const [tags, setTags] = useState(s.marks.tags.join(", "));
  const [note, setNote] = useState(s.marks.note);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="panel-form"
      onSubmit={(e) => {
        e.preventDefault();
        setMarks(s.id, { ...s.marks, name, note, tags: tags.split(",") }).then(onSaved).catch((err) => setError(String(err)));
      }}
    >
      <input className="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name for this session (empty = the agent's title)" aria-label="Name" maxLength={80} autoFocus />
      <input className="text" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Tags, separated by commas" aria-label="Tags" />
      <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes (included in handoffs)" aria-label="Notes" maxLength={4000} />
      <div className="confirm-actions"><button className="primary" type="submit">Save</button></div>
      {error && <p className="reply-error" role="alert">{error}</p>}
    </form>
  );
}

function HandoffPanel({ id }: { id: string }) {
  const [text, setText] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  useEffect(() => { handoff(id).then(setText).catch((e) => setStatus(String(e))); }, [id]);
  if (text === null) return <p className="muted">{status || "Writing the brief…"}</p>;
  return (
    <>
      <p className="muted">Check it for passwords or keys, edit if you like, then paste it into the other agent.</p>
      <textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} aria-label="Handoff brief" />
      <div className="confirm-actions">
        <span className="muted" role="status">{status}</span>
        <button className="primary" onClick={() => navigator.clipboard.writeText(text).then(() => setStatus("Copied."), () => setStatus("Couldn't copy. Select the text and press Ctrl+C."))}>Copy</button>
      </div>
    </>
  );
}

function Row({ s, words, snippet, onMarks }: { s: SessionRow; words: string[]; snippet?: string; onMarks: (m: Marks) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const vscode = s.entrypoint.includes("vscode");
  // Buttons wait for the reload: each change is built on the row's current marks.
  const [saving, setSaving] = useState(false);
  useEffect(() => setSaving(false), [s.marks]);
  const mark = (patch: Partial<Marks>) => {
    setSaving(true);
    setMarks(s.id, { ...s.marks, ...patch }).then(onMarks).catch((e) => { setSaving(false); setError(String(e)); });
  };
  const tab = (id: Panel, label: string) => (
    <button className={`ghost ${panel === id ? "seg-on" : ""}`} aria-expanded={panel === id} onClick={() => setPanel(panel === id ? null : id)}>{label}</button>
  );
  return (
    <li className="srow srow-open">
      <div className="srow-top">
        <div className="srow-main">
          <h3 className="srow-title"><ProviderTag provider={s.provider} /> <Highlight text={s.title} words={words} /></h3>
          {snippet ? (
            <p className="srow-prompt"><Highlight text={snippet} words={words} /></p>
          ) : s.last_prompt && s.last_prompt !== s.title && (
            <p className="srow-prompt" title={s.last_prompt}>
              <span className="muted">Last asked: </span><Highlight text={s.last_prompt} words={words} />
            </p>
          )}
          <p className="srow-meta">
            <span><Highlight text={s.project} words={words} /></span>
            <span>{WHEN.format(new Date(s.last_active))}</span>
            <span>{duration(s.active_secs * 1000)} active</span>
            {s.model && <span>{s.model.replace(/^claude-/, "")}</span>}
            <span>{s.requests} requests · {tokens(s.tokens)} tokens</span>
            {s.saved && <span>saved copy</span>}
            {s.marks.archived && <span>archived</span>}
          </p>
          {s.marks.tags.length > 0 && <p className="srow-meta">{s.marks.tags.map((t) => <span key={t} className="tag">{t}</span>)}</p>}
          {s.marks.note && <p className="srow-prompt" title={s.marks.note}><span className="muted">Note: </span>{s.marks.note}</p>}
          {error && <p className="reply-error" role="alert">{error}</p>}
        </div>
        <div className="srow-side">
          <span className="srow-cost">{s.provider === "copilot" ? "—" : money(s.cost)}</span>
          {!s.saved && (
            <button
              className="ghost"
              onClick={() => (s.provider === "claude" ? openSession(s.id) : focusSession(s.id)).then(() => setError(null)).catch((e) => setError(String(e)))}
            >
              {s.entrypoint === "visual-studio" ? "Open in Visual Studio" : vscode || s.provider !== "claude" ? "Open in VS Code" : "Resume in terminal"}
            </button>
          )}
        </div>
      </div>
      <div className="srow-buttons">
        <button className="ghost" disabled={saving} aria-pressed={s.marks.pinned} onClick={() => mark({ pinned: !s.marks.pinned })}>{s.marks.pinned ? "Unpin" : "Pin"}</button>
        <button className="ghost" disabled={saving} onClick={() => mark({ archived: !s.marks.archived })}>{s.marks.archived ? "Unarchive" : "Archive"}</button>
        {tab("edit", "Name, tags, notes")}
        {tab("read", "Read")}
        {tab("handoff", "Handoff")}
        {s.provider === "claude" && !s.saved && tab("files", "Files changed")}
      </div>
      {panel && (
        <div className="panel">
          {panel === "read" && <ReadPanel id={s.id} words={words} />}
          {panel === "edit" && <EditPanel s={s} onSaved={(m) => { onMarks(m); setPanel(null); }} />}
          {panel === "handoff" && <HandoffPanel id={s.id} />}
          {panel === "files" && <FilesPanel id={s.id} />}
        </div>
      )}
    </li>
  );
}

function FilesPanel({ id }: { id: string }) {
  const [files, setFiles] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { sessionChanges(id).then(setFiles).catch((e) => setError(String(e))); }, [id]);
  if (error) return <p className="reply-error" role="alert">{error}</p>;
  if (!files) return <div className="loading"><span className="loading-bar" /></div>;
  if (files.length === 0) return <p className="muted">No files edited with Claude's edit tools. Changes made by shell commands aren't tracked.</p>;
  return (
    <>
      <p className="muted">{files.length} file{files.length === 1 ? "" : "s"} Claude's edit tools touched or tried to. Shell commands aren't tracked.</p>
      <ul className="changed">{files.map((f) => <li key={f}><code>{f}</code></li>)}</ul>
    </>
  );
}

export function SessionsView({ initialProject = "", initialQuery = "" }: { initialProject?: string; initialQuery?: string }) {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [project, setProject] = useState(initialProject);
  const [agent, setAgent] = useState("");
  const [tag, setTag] = useState("");
  const [archived, setArchived] = useState(false);
  const [sort, setSort] = useState<"recent" | "cost">("recent");
  // Matches inside conversations, for the query they were searched with.
  const [deep, setDeep] = useState<{ query: string; hits: Map<string, string> } | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const load = () => sessionHistory().then(setRows).catch((e) => setError(String(e)));
  useEffect(() => { load(); }, []);

  const projects = useMemo(() => {
    const count = new Map<string, number>();
    rows?.forEach((r) => count.set(r.project, (count.get(r.project) ?? 0) + 1));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  }, [rows]);
  const agents = useMemo(() => [...new Set((rows ?? []).map((r) => r.provider))], [rows]);
  const tags = useMemo(() => [...new Set((rows ?? []).flatMap((r) => r.marks.tags))].sort(), [rows]);

  // Removing the last use of the picked tag must not leave an invisible filter behind.
  useEffect(() => { if (tag && rows && !tags.includes(tag)) setTag(""); }, [tag, tags, rows]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = deep?.query === query ? deep.hits : null;
  const shown = (rows ?? [])
    .filter((r) => {
      if (project && r.project !== project) return false;
      if (agent && r.provider !== agent) return false;
      if (tag && !r.marks.tags.includes(tag)) return false;
      if (r.marks.archived && !archived) return false;
      const hay = `${r.title} ${r.project} ${r.last_prompt} ${r.marks.tags.join(" ")} ${r.marks.note}`.toLowerCase();
      return words.every((w) => hay.includes(w)) || !!hits?.has(r.id); // every word must match somewhere
    })
    // Pinned first; the rows already arrive newest first.
    .sort((a, b) => Number(b.marks.pinned) - Number(a.marks.pinned) || (sort === "cost" ? b.cost - a.cost : 0));

  const searchInside = () => {
    if (!words.length || searching) return;
    setSearching(true);
    setSearchError("");
    searchConversations(query)
      .then((found) => setDeep({ query, hits: new Map(found.map((h) => [h.id, h.snippet])) }))
      .catch((e) => setSearchError(String(e)))
      .finally(() => setSearching(false));
  };

  if (error) return <p className="callout callout-error" role="alert">Couldn't load sessions: {error}</p>;
  if (!rows) return <div className="loading"><span className="loading-bar" /></div>;

  return (
    <>
      <div className="session-filters">
        <label className="search">
          <SearchIcon />
          <input
            autoFocus
            type="search"
            placeholder="Search… Enter looks inside chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && searchInside()}
            aria-label="Search sessions"
          />
        </label>
        <button className="ghost" disabled={!words.length || searching} onClick={searchInside}>{searching ? "Searching…" : "Search inside"}</button>
        <select className="select" value={project} onChange={(e) => setProject(e.target.value)} aria-label="Project">
          <option value="">All projects</option>
          {projects.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        {agents.length > 1 && (
          <select className="select" value={agent} onChange={(e) => setAgent(e.target.value)} aria-label="Agent">
            <option value="">All agents</option>
            {agents.map((a) => <option key={a} value={a}>{providerName(a)}</option>)}
          </select>
        )}
        {tags.length > 0 && (
          <select className="select" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag">
            <option value="">All tags</option>
            {tags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
        <div className="filters" role="group" aria-label="Sort">
          <button className={`seg ${sort === "recent" ? "seg-on" : ""}`} aria-pressed={sort === "recent"} onClick={() => setSort("recent")}>Recent</button>
          <button className={`seg ${sort === "cost" ? "seg-on" : ""}`} aria-pressed={sort === "cost"} onClick={() => setSort("cost")}>Most expensive</button>
        </div>
        <label className="check-line muted"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Show archived</label>
      </div>

      {searchError && <p className="reply-error" role="alert">Search failed: {searchError}</p>}

      <p className="muted" role="status">
        {shown.length} of {rows.length} sessions · {money(shown.reduce((s, r) => s + r.cost, 0))} · last 30 days and saved copies
        {hits && ` · ${hits.size} matched inside conversations`}
      </p>

      {shown.length === 0 ? (
        <div className="empty">
          <h3>No sessions match</h3>
          <p className="muted">Try fewer words, "Search inside", or a different project.</p>
        </div>
      ) : (
        <ul className="srows">
          {shown.map((s) => (
            <Row
              key={s.id}
              s={s}
              words={words}
              snippet={hits?.get(s.id)}
              // Reload after a change: a cleared name must fall back to the agent's title.
              onMarks={() => load()}
            />
          ))}
        </ul>
      )}
    </>
  );
}
