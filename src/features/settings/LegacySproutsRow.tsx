/**
 * Settings → Your data: "Little Sprouts saved data — Remove from this device". Little Sprouts was retired (D-098), and
 * what it saved on this device (anonymous stars, stickers and the parent's settings) is never deleted by itself. This
 * row shows only while that data is here; it asks first, then removes just that, and everything else stays.
 */
import { useEffect, useState } from 'react';
import { Archive } from 'lucide-react';
import { Button, Dialog, toast } from '@/design-system';
import { LinkRow } from './chrome';
import { hasLegacySproutsData, LITTLE_SPROUTS_LEGACY_KEY, removeLegacySproutsData } from './dataTools';

export function LegacySproutsRow() {
  const [present, setPresent] = useState(() => hasLegacySproutsData());
  const [confirm, setConfirm] = useState(false);

  // Removed (or erased) in another tab: the row goes there too.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === LITTLE_SPROUTS_LEGACY_KEY) setPresent(hasLegacySproutsData());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (!present) return null;
  const remove = () => {
    const removed = removeLegacySproutsData();
    setConfirm(false);
    setPresent(hasLegacySproutsData());
    toast(
      removed
        ? { title: 'Little Sprouts data removed', body: 'Everything else is as it was.' }
        : { title: 'Nothing was removed', body: 'This browser isn’t letting Mallow Days change its storage right now.' },
    );
  };
  return (
    <>
      <LinkRow icon={<Archive size={20} />} label="Little Sprouts saved data" description="Remove from this device." onClick={() => setConfirm(true)} />
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Remove Little Sprouts saved data?"
        actions={
          <>
            <Button variant="danger" block onClick={remove}>
              Remove from this device
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </>
        }
      >
        Little Sprouts has been retired. This removes the stars, stickers and parent settings it saved on this device. Your
        habits, your companion and everything else stay as they are. This can’t be undone.
      </Dialog>
    </>
  );
}
