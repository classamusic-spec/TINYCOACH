/**
 * /memories — the Memory Jar (tiny lines as glowing papers) and the monthly Memory Book.
 * Everything here lives on this device. `?tab=book&month=YYYY-MM` opens a given page.
 */
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { X } from 'lucide-react';
import { IconButton, Segmented } from '@/design-system';
import { Page } from '@/app/AppShell';
import { todayKey } from '@/game/services/progression';
import { BondCard } from './BondCard';
import { MemoryBook } from './MemoryBook';
import { MemoryJar } from './MemoryJar';
import { isMonthKey, monthOf } from './recap';

type Tab = 'jar' | 'book';

export default function MemoriesScreen() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const tab: Tab = params.get('tab') === 'book' ? 'book' : 'jar';
  const monthParam = params.get('month');
  const month = isMonthKey(monthParam) ? monthParam : monthOf(todayKey());

  const go = (next: { tab?: Tab; month?: string }) => {
    const p = new URLSearchParams(params);
    if (next.tab) p.set('tab', next.tab);
    if (next.month) p.set('month', next.month);
    if ((next.tab ?? tab) === 'jar') p.delete('month');
    setParams(p, { replace: true });
  };

  return (
    <Page
      title="Memories"
      subtitle="Little papers and monthly pages, just for you."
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
          ]}
        />
        {tab === 'jar' ? (
          <>
            <MemoryJar />
            <BondCard />
          </>
        ) : (
          <MemoryBook month={month} onMonth={(m) => go({ month: m })} />
        )}
      </div>
    </Page>
  );
}
