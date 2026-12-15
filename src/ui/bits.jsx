export function Px({ px, size, w, h, vb = '0 0 8 8', rect = 1, label, style }) {
  return (
    <svg width={w || size} height={h || size} viewBox={vb} shapeRendering="crispEdges" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={style}>
      {px.map((p, i) => <rect key={i} x={p.x} y={p.y} width={rect} height={rect} fill={p.f} />)}
    </svg>
  );
}
// Sprites de personaje usan viewBox -1 -1 28 28 y rects de 1.02 (evita rendijas)
export const Guy = ({ px, size, label, style }) => <Px px={px} size={size} vb="-1 -1 28 28" rect={1.02} label={label} style={style} />;

export function Win({ id, title, color, className = "", style, children }) {
  return (
    <section id={id} className={`win ${className}`} style={style}>
      <div className="titlebar" style={{ backgroundColor: color }}>
        <span className="tb-box" />
        <span className="px tb-title">{title}</span>
        <span style={{ width: 16 }} />
      </div>
      {children}
    </section>
  );
}
