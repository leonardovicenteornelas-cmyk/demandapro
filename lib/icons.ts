import * as LucideIcons from 'lucide-react';

/**
 * Converte um nome de ícone kebab-case (ex: "heart-pulse")
 * para o componente Lucide correspondente (ex: HeartPulse).
 * Retorna null se o ícone não for encontrado.
 */
export function getIconComponent(
  iconName: string
): React.ComponentType<{
  className?: string;
  style?: React.CSSProperties;
}> | null {
  const pascalCase = iconName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  const icons = LucideIcons as unknown as Record<
    string,
    React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  >;
  return icons[pascalCase] || null;
}
