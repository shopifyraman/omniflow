'use client';

import { use } from 'react';
import { ClientProfile } from '@/components/nodd/ClientProfile';
import { Shell } from '@/components/nodd/Shell';

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Shell>
      <ClientProfile id={id} />
    </Shell>
  );
}
