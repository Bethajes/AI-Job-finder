import { useQuery } from '@tanstack/react-query';

import { aboutApi } from '../api';

/** The terms, and where people can ask for help. */
export const useAbout = () => useQuery({ queryKey: ['about'], queryFn: aboutApi.get });
