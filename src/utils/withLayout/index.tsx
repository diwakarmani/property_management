import React from 'react';
import AppLayout from '@/components/layout/AppLayout';

export const withLayout = (Component: React.ComponentType<any>) => {
  const WithLayout = (props: any) => (
    <AppLayout>
      <Component {...props} />
    </AppLayout>
  );
  WithLayout.displayName = `withLayout(${Component.displayName ?? Component.name ?? 'Component'})`;
  return WithLayout;
};
