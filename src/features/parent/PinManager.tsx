import { useState } from 'react';
import { Lock } from 'lucide-react';
import { Button, Dialog, TextField, toast } from '@/design-system';
import { hashPin, isValidPin, makeSalt } from '@/game/toddler/engine/gate';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';

/** Set or change the 4-digit parent PIN. Only a salted hash is stored. */
export function PinDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const setPin = useLittleSprouts((s) => s.setPin);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const close = () => {
    setFirst('');
    setSecond('');
    setError(null);
    onClose();
  };

  const save = async () => {
    if (!isValidPin(first)) {
      setError('Use exactly 4 digits.');
      return;
    }
    if (first !== second) {
      setError('The two PINs don’t match.');
      return;
    }
    setSaving(true);
    const salt = makeSalt();
    const hash = await hashPin(first, salt);
    setPin(hash, salt);
    setSaving(false);
    toast({ title: 'Parent PIN saved', body: 'You’ll use it to leave Little Sprouts.', icon: <Lock size={22} className="block" /> });
    close();
  };

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Parent PIN"
      actions={
        <>
          <Button onClick={() => void save()} disabled={saving} block>
            Save PIN
          </Button>
          <Button variant="ghost" onClick={close} block>
            Cancel
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm">Pick 4 digits a child wouldn’t guess. It’s stored on this device as a scrambled code, never as the PIN itself.</p>
      <div className="flex flex-col gap-3">
        <TextField
          label="New PIN"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={first}
          onChange={(e) => {
            setFirst(digits(e.target.value));
            setError(null);
          }}
        />
        <TextField
          label="Type it again"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={second}
          onChange={(e) => {
            setSecond(digits(e.target.value));
            setError(null);
          }}
        />
        {error && (
          <p className="text-sm font-semibold text-[#a34b3f]" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
