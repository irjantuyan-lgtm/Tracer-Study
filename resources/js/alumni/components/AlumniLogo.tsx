export function AlumniLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? "logo--compact" : ""}`}>
      <div className="logo-images">
        <img
          src="/logo_uhn.png"
          alt="Logo Universitas I Gusti Bagus Sugriwa Denpasar"
          className="logo-img logo-uhn"
        />
        <img
          src="/logo_saintek.png"
          alt="Logo Fakultas Sains dan Teknologi"
          className="logo-img logo-saintek"
        />
      </div>
      {!compact && (
        <div className="logo-text">
          <strong>FAST UHN</strong>
          <small>Tracer Study</small>
        </div>
      )}
    </div>
  );
}
