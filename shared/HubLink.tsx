import { useLanguage } from './i18n';

/** Small fixed link back to the TD Fliperama hub, rendered by every game. */
export function HubLink() {
  const language = useLanguage();
  return (
    <a
      href={import.meta.env.BASE_URL}
      title={language === 'pt' ? 'Voltar ao TD Fliperama' : 'Back to TD Fliperama'}
      style={{
        position: 'fixed',
        left: 12,
        bottom: 12,
        zIndex: 2000,
        padding: '6px 12px',
        borderRadius: 999,
        background: 'rgba(20, 17, 31, 0.85)',
        color: '#eeeaf6',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        font: '500 13px/1.2 "Avenir Next", Avenir, "Segoe UI", sans-serif',
        textDecoration: 'none',
        backdropFilter: 'blur(4px)',
      }}
    >
      ← TD Fliperama
    </a>
  );
}
