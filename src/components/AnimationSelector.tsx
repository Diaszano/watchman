import { filterAnimations, previews, type AnimationCategory } from '@/lib/animations/previews';
import { useSettings } from '@/stores/settingsStore';
import { useI18n } from '@/hooks/useI18n';
import { AnimationPreviewCard } from './AnimationPreviewCard';
import { EmptyState } from './ui/EmptyState';
import { Button } from './Button';

interface Props {
  searchQuery?: string;
  category?: AnimationCategory | 'all';
  onClearSearch?: () => void;
}

export const AnimationSelector = ({ searchQuery = '', category = 'all', onClearSearch }: Props) => {
  const { t, lang } = useI18n();
  const animationId = useSettings((s) => s.animationId);
  const set = useSettings((s) => s.set);

  const filtered = filterAnimations(searchQuery, category, lang);

  if (filtered.length === 0) {
    return (
      <EmptyState
        title={t('home.noResults')}
        description={t('home.noResultsDesc')}
        action={
          onClearSearch ? (
            <Button size="sm" variant="secondary" onClick={onClearSearch}>
              {t('home.clearSearch')}
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <fieldset aria-label={t('home.animation')} className="animation-grid border-0 p-0 m-0">
      {filtered.map((a) => (
        <AnimationPreviewCard
          key={a.id}
          previewId={a.id}
          title={t(`anim.${a.id}`)}
          category={t(`home.category.${previews[a.id]?.[1] ?? 'effects'}`)}
          icon={previews[a.id]?.[0] ?? '✦'}
          selected={animationId === a.id}
          onSelect={() => {
            set('animationId', a.id);
            window.location.hash = '/play';
          }}
        />
      ))}
    </fieldset>
  );
};
