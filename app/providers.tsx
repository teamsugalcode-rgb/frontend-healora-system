'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { Toaster } from 'react-hot-toast';

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 15_000,
            retry: (count, err) => {
              const status = err instanceof AxiosError ? err.response?.status : undefined;
              if (status && status >= 400 && status < 500) return false;
              return count < 2;
            },
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          style: { borderRadius: '14px', border: '1px solid #FFC6DD', color: '#2B1420', fontSize: '14px' },
          success: { iconTheme: { primary: '#B0175C', secondary: '#fff' } },
        }}
      />
    </QueryClientProvider>
  );
}
