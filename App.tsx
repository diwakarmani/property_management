import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useDispatch } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { store } from './src/store';
import type { AppDispatch } from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import { loadSavedLocation } from '@/store/slices/locationSlice';
import { queryClient } from '@/api/queryClient';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import GlobalLoader from '@/components/common/GlobalLoader';
import Toast from 'react-native-toast-message';
import { setSessionExpiredHandler } from '@/api/client/axiosClient';
import { sessionExpired } from '@/store/slices/authSlice';
import { toast } from '@/utils/toast';

// A refused token refresh means the session is over: carry on as a guest (ADR-0010 Am. 3).
setSessionExpiredHandler(() => {
  if (!store.getState().auth.isAuthenticated) return;
  store.dispatch(sessionExpired());
  toast.info('Your session ended. Sign in again to continue.');
});

/**
 * Inner App that can use Redux hooks
 */
function AppContent() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    dispatch(loadSavedLocation());
  }, [dispatch]);

  return <AppNavigator />;
}

/**
 * Root App
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary>
            <AppContent />
            <GlobalLoader />
            <Toast />
          </ErrorBoundary>
        </QueryClientProvider>
      </Provider>
    </SafeAreaProvider>
  );
}
