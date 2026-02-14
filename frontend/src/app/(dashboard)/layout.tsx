'use client';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { UserRole } from '@/lib/types/auth';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute
      roles={[UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.INSTRUCTOR]}
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </div>
    </ProtectedRoute>
  );
}
