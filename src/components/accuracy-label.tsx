import { ThemedText } from '@/components/themed-text';
import type { ThemeColor } from '@/constants/theme';
import { accuracyLevel, type AccuracyLevel } from '@/lib/position';

export const LEVELS: Record<AccuracyLevel, { label: string; color: ThemeColor }> = {
  high: { label: 'Precisión alta', color: 'ok' },
  medium: { label: 'Precisión media', color: 'warn' },
  low: { label: 'Precisión baja', color: 'bad' },
  unknown: { label: 'Precisión desconocida', color: 'textSecondary' },
};

export function AccuracyLabel({ accuracy }: { accuracy: number | null }) {
  const { label, color } = LEVELS[accuracyLevel(accuracy)];
  return (
    <ThemedText type="smallBold" themeColor={color}>
      {label}
      {accuracy === null ? '' : ` · ±${Math.round(accuracy)} m`}
    </ThemedText>
  );
}
