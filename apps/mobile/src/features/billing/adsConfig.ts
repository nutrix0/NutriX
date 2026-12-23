import { useQuery } from '@tanstack/react-query';
import { fetchAdsConfig } from './api';

export function useAdsConfig(enabled: boolean) {
  return useQuery({ queryKey: ['ads', 'config'], queryFn: fetchAdsConfig, enabled, staleTime: 30 * 60_000 });
}
