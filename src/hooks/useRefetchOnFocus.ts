import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Tab screens stay mounted, so coming back to one does not refetch. This does, for changes made
 * elsewhere (an admin approving a listing). The first focus is skipped: mounting already fetches.
 */
export const useRefetchOnFocus = (refetch: () => unknown) => {
  const first = useRef(true);
  const latest = useRef(refetch);
  useEffect(() => {
    latest.current = refetch;
  }, [refetch]);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      void latest.current();
    }, []),
  );
};
