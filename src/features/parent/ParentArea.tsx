/**
 * /parent — adult-only area for Little Sprouts. Protected by the parental gate
 * (press-and-hold + PIN or a worded times-table question). Arriving from child mode right after passing
 * the gate there skips the second gate once; the pass is spent on arrival.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button } from '@/design-system';
import { ParentGate } from '@/game/toddler/controls/ParentGate';
import { consumeParentPass } from '@/game/toddler/engine/gate';
import { ParentDashboard } from './ParentDashboard';

export default function ParentArea() {
  const navigate = useNavigate();
  // A gate pass is good for one arrival only: Back during play later meets the gate again.
  const [verified, setVerified] = useState(() => consumeParentPass());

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
