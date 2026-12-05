'use client';

import { useParams } from 'next/navigation';
import { ReviewRoom } from '@/components/nodd/ReviewRoom';
import { useSession } from '@/components/nodd/Shell';
import { Welcome } from '@/components/nodd/Welcome';
import { Splash } from '@/components/nodd/ui';
import { useNodd } from '@/lib/nodd/store';

export default function AssetPage() {
  const { id } = useParams<{ id: string }>();
  const phase = useSession();
  const meId = useNodd((s) => s.meId);
  if (phase === 'loading') return <Splash />;
  if (phase !== 'ready' || !meId) return <Welcome />;
  return <ReviewRoom assetId={id} actor={meId} />;
}
