import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lifePlanApi } from '@services/axios.service';

export type PlanMilestone = {
  id: string;
  planId: string;
  title: string;
  period: 'Monthly' | 'Quarterly' | 'Yearly' | 'Custom';
  due: string;
  current: number;
  target: number;
  successThreshold?: number;
  note: string;
  manualStatus: 'To Do' | 'In Progress' | 'Completed' | 'Failed' | null;
  status?: 'To Do' | 'In Progress' | 'Completed' | 'Failed';
  createdAt: string;
  updatedAt: string;
};
export type MilestoneInput = Pick<PlanMilestone, 'title' | 'period' | 'due' | 'target' | 'note'>;
const path = (planId: string) => `/plans/${encodeURIComponent(planId)}/milestones`;
const key = (planId: string) => ['plans', planId, 'milestones'] as const;

export function usePlanMilestones(planId: string) {
  return useQuery({
    queryKey: key(planId),
    queryFn: () => lifePlanApi.get<{ data: PlanMilestone[] }>(path(planId)),
    enabled: Boolean(planId),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}
export function useAllPlanMilestones(enabled: boolean) {
  return useQuery({
    queryKey: ['milestones', 'all'],
    queryFn: () => lifePlanApi.get<{ data: PlanMilestone[] }>('/milestones'),
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}
export function usePlanMilestoneActions(planId: string) {
  const client = useQueryClient();
  const invalidate = (_data: unknown, variables: { targetPlanId?: string }) =>
    Promise.all([
      client.invalidateQueries({ queryKey: key(variables.targetPlanId || planId) }),
      client.invalidateQueries({ queryKey: ['milestones', 'all'] }),
      client.invalidateQueries({ queryKey: ['plans'] }),
      client.invalidateQueries({ queryKey: ['goals'] }),
      client.invalidateQueries({ queryKey: ['reports'] }),
    ]);
  const create = useMutation({
    mutationFn: ({ input, targetPlanId }: { input: MilestoneInput; targetPlanId?: string }) =>
      lifePlanApi.post<{ data: PlanMilestone }, MilestoneInput>(path(targetPlanId || planId), input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({
      id,
      input,
      targetPlanId,
    }: {
      id: string;
      targetPlanId?: string;
      input: Partial<MilestoneInput & Pick<PlanMilestone, 'current' | 'manualStatus' | 'successThreshold' | 'planId'>>;
    }) => lifePlanApi.patch<{ data: PlanMilestone }, typeof input>(`${path(targetPlanId || planId)}/${encodeURIComponent(id)}`, input),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: ({ id, targetPlanId }: { id: string; targetPlanId?: string }) =>
      lifePlanApi.delete<void>(`${path(targetPlanId || planId)}/${encodeURIComponent(id)}`),
    onSuccess: invalidate,
  });
  const reorder = useMutation({
    mutationFn: (input: { id: string; targetId: string; position: 'before' | 'after' }) =>
      lifePlanApi.post<void, typeof input>('/milestones/reorder', input),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['plans'] }), client.invalidateQueries({ queryKey: ['milestones', 'all'] })]),
  });
  const reorderPeriod = useMutation({
    mutationFn: (input: { id: string; targetId: string; position: 'before' | 'after' }) =>
      lifePlanApi.post<void, typeof input>('/milestones/reorder-period', input),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['plans'] }), client.invalidateQueries({ queryKey: ['milestones', 'all'] })]),
  });
  return { create, update, remove, reorder, reorderPeriod };
}
