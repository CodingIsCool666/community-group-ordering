import { PropsWithChildren } from 'react';
import { assertAdminSession } from '@/lib/auth';
import { StaffNavigation } from './staff-navigation';

export default async function AdminLayout({ children }: PropsWithChildren) {
  await assertAdminSession();

  return (
    <main className="page-shell pt-4 pb-10 [overflow-wrap:anywhere] sm:pt-6">
      <StaffNavigation />
      {children}
    </main>
  );
}
