import { useTheme } from '../../theme/useTheme';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label="Toggle dark mode"
      className="theme-toggle-track ml-1"
    >
      <span className="theme-toggle-knob" data-checked={isDark}>
        {isDark ? '🌙' : '☀️'}
      </span>
    </button>
  );
}
