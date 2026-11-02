/** The bar at the top of every page: title and meta on the left, actions on the right. */
export default function PageHeader({ title, meta, children }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1>{title}</h1>
        {meta && <p className="page-header-meta">{meta}</p>}
      </div>
      {children && <div className="page-header-actions">{children}</div>}
    </header>
  );
}
