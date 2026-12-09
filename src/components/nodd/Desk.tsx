'use client';

import { useNodd } from '@/lib/nodd/store';
import { ClientDash } from './dash/ClientDash';
import { EmployeeDash } from './dash/EmployeeDash';
import { OwnerDash } from './dash/OwnerDash';

/** Home page: each role gets its own dashboard. */
export function Desk() {
  const { people, meId } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  if (me.access === 'client' || me.access === 'client_viewer') return <ClientDash />;
  if (me.access === 'employee') return <EmployeeDash />;
  return <OwnerDash />;
}
