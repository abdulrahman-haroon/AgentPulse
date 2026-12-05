export function PageSkeleton() {
  return (
    <div className="skeleton-page" role="status" aria-live="polite">
      <div className="skeleton-kpis">
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="sk sk-kpi" />)}
      </div>
      <span className="sk sk-card" />
      <span className="sk sk-row" />
      <span className="sk sk-row" />
      <p className="skeleton-note">
        <span className="skeleton-dot" aria-hidden="true" />
        Reading your agent history. A big history takes a few seconds the first time Jharoka starts; after that it is instant.
      </p>
    </div>
  );
}
