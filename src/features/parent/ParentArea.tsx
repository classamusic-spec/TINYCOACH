/**
 * /parent — adult-only area for Little Sprouts. Protected by the parental gate
 * (press-and-hold + PIN or worded arithmetic). Arriving from child mode after
 * passing the gate there skips the second gate for a few minutes.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button } from '@/design-system';
import { ParentGate } from '@/game/toddler/controls/ParentGate';
import { isParentVerified } from '@/game/toddler/engine/gate';
import { ParentDashboard } from './ParentDashboard';

export default function ParentArea() {
  const navigate = useNavigate();
  const [verified, setVerified] = useState(() => isParentVerified());

  if (verified) return <ParentDashboard />;

  return (
    <Page
      title="Parent area"
      subtitle="Little Sprouts controls for grown-ups"
      actions={
        <Button variant="soft" size="sm" icon={<ArrowLeft size={18} />} onClick={() => navigate('/')}>
          Back
        </Button>
      }
    >
      <div className="flex justify-center">
        <ParentGate
          open
          variant="page"
          title="Grown-ups only"
          subtitle="Press and hold, then answer the question."
          onPass={() => setVerified(true)}
        />
      </div>
    </Page>
  );
}
