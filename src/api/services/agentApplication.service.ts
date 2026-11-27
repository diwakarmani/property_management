import axiosClient from '@/api/client/axiosClient';
import type { ApiResponse } from '@/api/types/auth.types';
import type { components } from '@/api/generated/api';
import { US_STATES } from '@/utils/constants/usStates';

export type AgentApplicationDTO = components['schemas']['AgentApplicationDTO'];
export type AgentApplicationRequest = components['schemas']['AgentApplicationRequest'];

/** Applying to become an agent (ADR-0004). */
export const AgentApplicationService = {
  /** The caller's applications, newest first; empty means never applied. */
  mine: () =>
    axiosClient.get<ApiResponse<AgentApplicationDTO[]>>('/api/agent-applications/me', {
      skipErrorToast: true,
    }),
  apply: (body: AgentApplicationRequest) =>
    axiosClient.post<ApiResponse<AgentApplicationDTO>>('/api/agent-applications', body, {
      skipSuccessToast: true,
    }),
};

export type ApplicationFields = {
  licenseNumber: string;
  licenseState: string;
  brokerageName: string;
  yearsExperience: string;
  serviceAreas: string;
  bio: string;
};

const STATE_CODES = new Set(US_STATES.map(([code]) => code));

/** Same rules and wording as the web form (web lib/validation.ts). */
export const validateApplication = (
  f: ApplicationFields,
): Partial<Record<keyof ApplicationFields, string>> => {
  const e: Partial<Record<keyof ApplicationFields, string>> = {};
  const license = f.licenseNumber.trim();
  const brokerage = f.brokerageName.trim();
  if (!license) e.licenseNumber = 'Enter your real estate license number.';
  else if (license.length > 50) e.licenseNumber = 'Use 50 characters or fewer.';
  if (!STATE_CODES.has(f.licenseState))
    e.licenseState = 'Choose the state that issued your license.';
  if (!brokerage) e.brokerageName = 'Enter your brokerage.';
  else if (brokerage.length > 150) e.brokerageName = 'Use 150 characters or fewer.';
  const years = f.yearsExperience.trim();
  if (years && !/^\d{1,2}$/.test(years)) e.yearsExperience = 'Enter whole years, 0 to 99.';
  if (f.serviceAreas.trim().length > 500) e.serviceAreas = 'Use 500 characters or fewer.';
  if (f.bio.trim().length > 2000) e.bio = 'Use 2,000 characters or fewer.';
  return e;
};

export const applicationBody = (f: ApplicationFields): AgentApplicationRequest => {
  const years = f.yearsExperience.trim();
  return {
    licenseNumber: f.licenseNumber.trim(),
    licenseState: f.licenseState,
    brokerageName: f.brokerageName.trim(),
    yearsExperience: years ? Number(years) : undefined,
    serviceAreas: f.serviceAreas.trim() || undefined,
    bio: f.bio.trim() || undefined,
  };
};
