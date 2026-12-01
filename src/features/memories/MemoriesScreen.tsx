/**
 * /memories — the Memory Jar (tiny lines as glowing papers), the monthly Memory Book and Our year (the time together
 * on one page, loaded on its own). Everything here lives on this device. `?tab=book&month=YYYY-MM` opens a given
 * page, `?tab=year` the year.
 */
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { X } from 'lucide-react';
import { IconButton, Segmented } from '@/design-system';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { Page } from '@/app/AppShell';
import { todayKey } from '@/game/services/progression';
import { BondCard } from './BondCard';
import { MemoryBook } from './MemoryBook';
import { MemoryJar } from './MemoryJar';
import { isMonthKey, monthOf } from './recap';

type Tab = 'jar' | 'book' | 'year';

/** Our year rides in its own chunk (it's read now and then, not every visit). */
const yearPage = lazyModule(() => import('./YearPage'));
function Year() {
  const m = yearPage.use();
  return m ? <m.YearPage /> : <div className="h-96 rounded-[1.75rem] bg-surface-2/60" aria-busy="true" aria-label="Loading our year" />;
}

export default function MemoriesScreen() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const tabParam = params.get('tab');
  const tab: Tab = tabParam === 'book' || tabParam === 'year' ? tabParam : 'jar';
  const monthParam = params.get('month');
  const month = isMonthKey(monthParam) ? monthParam : monthOf(todayKey());

  const go = (next: { tab?: Tab; month?: string }) => {
    const p = new URLSearchParams(params);
    if (next.tab) p.set('tab', next.tab);
    if (next.month) p.set('month', next.month);
    if ((next.tab ?? tab) !== 'book') p.delete('month');
    setParams(p, { replace: true });
  };

  return (
    <Page
      title="Memories"
      subtitle="Little papers, monthly pages and our year, just for you."
      actions={
        <IconButton label="Close memories" tone="surface" onClick={() => (location.key !== 'default' ? navigate(-1) : navigate('/garden?tab=keepsakes'))}>
          <X size={22} />
        </IconButton>
      }
    >
      <div className="flex flex-col gap-4">
        <Segmented
          label="Memories section"
          value={tab}
          onChange={(t) => go({ tab: t })}
          options={[
            { value: 'jar', label: 'Memory Jar' },
            { value: 'book', label: 'Memory Book' },
            { value: 'year', label: 'Our year' },
          ]}
        />
        {tab === 'jar' ? (
          <>
            <MemoryJar />
            <BondCard />
          </>
        ) : tab === 'book' ? (
          <MemoryBook month={month} onMonth={(m) => go({ month: m })} />
        ) : (
          <Year />
        )}
      </div>
    </Page>
  );
}
