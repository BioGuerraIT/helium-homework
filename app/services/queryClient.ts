"use client";

import { QueryClient } from '@tanstack/react-query';

let qc: QueryClient | null = null;
export const getQueryClient = (): QueryClient => {
  if (!qc) qc = new QueryClient();
  return qc;
};


