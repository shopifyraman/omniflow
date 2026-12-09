'use client';

import { use } from 'react';
import { MemberProfile } from '@/components/nodd/MemberProfile';
import { Shell } from '@/components/nodd/Shell';

export default function MemberPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  return (
    <Shell>
      <MemberProfile userId={userId} />
    </Shell>
  );
}
