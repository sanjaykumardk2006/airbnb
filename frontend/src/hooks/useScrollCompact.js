import { useEffect, useState } from 'react';

export function useScrollCompact(enterThreshold = 120, exitThreshold = 24) {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    function handleScroll() {
      const y = window.scrollY;
      setIsCompact((prev) => {
        if (!prev && y > enterThreshold) return true;
        if (prev && y < exitThreshold) return false;
        return prev;
      });
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [enterThreshold, exitThreshold]);

  return isCompact;
}
