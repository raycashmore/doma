export function BoardLoading() {
  return (
    <div className="home-active-board" role="status" aria-label="Loading noticeboard">
      <span className="sr-only">Loading noticeboard…</span>
      <div className="home-board-card home-today-card home-board-skeleton" />
      <div className="home-board-card home-meals-card home-board-skeleton" />
    </div>
  );
}
