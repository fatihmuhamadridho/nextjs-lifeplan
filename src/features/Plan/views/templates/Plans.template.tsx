'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  Pagination,
  Select,
  Progress,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconChevronDown, IconDotsVertical, IconGripVertical, IconSearch } from '@tabler/icons-react';
import { CmsPageLayout } from '@components/CmsPageLayout';
import type { Plan as PlanItem, PlanStatus } from '@core/Plan/domain/plan.interface';
import { PlanDialog } from '../components/PlanDialog';
import { CmsDialog } from '@components/CmsDialog';
import { useDeletePlan, useListPlans, useReorderPlan, useUpdatePlan } from '@core/Plan/infrastructure/plan.hook';
import { useListGoals } from '@core/Goal/infrastructure/goal.hook';
import styles from './Plans.module.css';

const statusFilters = ['All Plans', 'In Progress', 'Completed', 'On Hold'] as const;
const planStatuses: PlanStatus[] = ['Not Started', 'In Progress', 'Completed', 'On Hold'];

export function PlansTemplate() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const plansQuery = useListPlans();
  const goalsQuery = useListGoals({ archived: false });
  const deletePlan = useDeletePlan();
  const reorderPlan = useReorderPlan();
  const updatePlan = useUpdatePlan();
  const plans = useMemo(() => plansQuery.data?.data ?? [], [plansQuery.data?.data]);
  const goalNames = goalsQuery.data?.data.map((item) => item.title) ?? [];
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState('10');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<PlanItem | null>(null);
  const drag = useRef<{ id: string; startY: number; moved: boolean } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const status =
    statusFilters.find((filter) => filter.toLowerCase().replaceAll(' ', '-') === searchParams.get('tab')) ??
    'All Plans';
  const setStatus = (value: (typeof statusFilters)[number]) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === 'All Plans') params.delete('tab');
    else params.set('tab', value.toLowerCase().replaceAll(' ', '-'));
    const query = params.toString();
    router.replace(`${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`, { scroll: false });
  };
  const [search, setSearch] = useState('');
  const [goal, setGoal] = useState('All Goals');
  const [sortByProgress, setSortByProgress] = useState(false);
  const visiblePlans = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = plans.filter((plan) => {
      const matchesStatus = status === 'All Plans' || plan.status === (status as PlanStatus);
      const matchesGoal = goal === 'All Goals' || plan.goal === goal;
      const matchesSearch = !query || `${plan.name} ${plan.goal}`.toLowerCase().includes(query);
      return matchesStatus && matchesGoal && matchesSearch;
    });
    return sortByProgress ? [...filtered].sort((first, second) => second.progress - first.progress) : filtered;
  }, [goal, plans, search, sortByProgress, status]);

  const rowsPerPage = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(visiblePlans.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedPlans = visiblePlans.slice(startIndex, startIndex + rowsPerPage);

  return (
    <CmsPageLayout active="Plans">
      <Group justify="space-between" align="center" className={styles.heading}>
        <Box>
          <Title order={1}>Plans</Title>
          <Text c="dimmed">
            All plans from all goals, organized in one place. Track progress, see what’s next, and stay on top of your
            execution.
          </Text>
        </Box>
        <Box className={styles.toolbar}>
          <TextInput
            className={styles.search}
            size="sm"
            radius="md"
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search plans..."
            aria-label="Search plans"
          />
          <Button radius="md" onClick={() => setDialogOpen(true)}>
            Add Plan
          </Button>
        </Box>
      </Group>

      <Group justify="space-between" mt="lg" className={styles.filters}>
        <Group>
          {statusFilters.map((filter, index) => (
            <Button
              key={filter}
              variant={status === filter ? 'light' : 'subtle'}
              onClick={() => {
                setStatus(filter);
                setPage(1);
              }}
            >
              {filter} ({index === 0 ? plans.length : plans.filter((plan) => plan.status === filter).length})
            </Button>
          ))}
        </Group>
        <Group>
          <Select
            className={styles.goalFilter}
            value={goal}
            onChange={(value) => {
              setGoal(value ?? 'All Goals');
              setPage(1);
            }}
            data={['All Goals', ...goalNames]}
            aria-label="Filter by goal"
            searchable
            nothingFoundMessage="No goals found"
            allowDeselect={false}
            radius="md"
            size="sm"
            comboboxProps={{ shadow: 'md' }}
          />
          <Select
            className={styles.sortFilter}
            value={sortByProgress ? 'progress' : 'updated'}
            onChange={(value) => {
              setSortByProgress(value === 'progress');
              setPage(1);
            }}
            data={[
              { value: 'updated', label: 'Custom order' },
              { value: 'progress', label: 'Sort by Progress' },
            ]}
            aria-label="Sort plans"
            allowDeselect={false}
            radius="md"
            size="sm"
            comboboxProps={{ shadow: 'md' }}
          />
        </Group>
      </Group>

      {plansQuery.isError && (
        <Text c="red" mb="md">
          Unable to load plans. Refresh and try again.
        </Text>
      )}
      {deletePlan.isError && (
        <Text c="red" mb="md">
          Unable to delete the selected plan.
        </Text>
      )}
      {reorderPlan.isError && (
        <Text c="red" mb="md">
          Unable to change plan order. Please try again.
        </Text>
      )}
      {updatePlan.isError && (
        <Text c="red" mb="md">
          Unable to update plan status. Please try again.
        </Text>
      )}
      {plansQuery.isLoading && (
        <Text c="dimmed" mb="md">
          Loading plans…
        </Text>
      )}
      <Box className={styles.tableWrap}>
        <Box className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                {['PLAN NAME', 'GOAL', 'TIMELINE', 'PROGRESS', 'MILESTONES', 'WEEKLY PLANS', 'TASKS', 'STATUS', ''].map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedPlans.map((plan) => {
                return (
                  <tr
                    key={plan.id}
                    data-plan-row={plan.id}
                    className={`${draggingId === plan.id ? styles.dragging : ''} ${dragTarget === plan.id && draggingId !== plan.id ? styles.dropTarget : ''}`}
                    onClick={(event) => {
                      if (
                        event.target instanceof Element &&
                        event.target.closest('button, a, input, select, [role="menu"]')
                      ) {
                        return;
                      }
                      router.push(`/plans/detail?id=${encodeURIComponent(plan.id)}`);
                    }}
                  >
                    <td data-label="Plan name">
                      <Box className={styles.planName}>
                        <ActionIcon
                          variant="subtle"
                          className={styles.dragHandle}
                          aria-label={`Drag to reorder ${plan.name}. Use the plan menu to move it with the keyboard.`}
                          disabled={sortByProgress || reorderPlan.isPending || paginatedPlans.length < 2}
                          onPointerDown={(event) => {
                            if (event.button !== 0) return;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            drag.current = { id: plan.id, startY: event.clientY, moved: false };
                          }}
                          onPointerMove={(event) => {
                            if (!drag.current || Math.abs(event.clientY - drag.current.startY) <= 5) return;
                            drag.current.moved = true;
                            setDraggingId(drag.current.id);
                            const row = document
                              .elementFromPoint(event.clientX, event.clientY)
                              ?.closest<HTMLElement>('[data-plan-row]');
                            setDragTarget(row?.dataset.planRow ?? null);
                          }}
                          onPointerUp={(event) => {
                            const active = drag.current;
                            const targetId = document
                              .elementFromPoint(event.clientX, event.clientY)
                              ?.closest<HTMLElement>('[data-plan-row]')?.dataset.planRow;
                            drag.current = null;
                            setDraggingId(null);
                            setDragTarget(null);
                            if (!active?.moved || !targetId || targetId === active.id) return;
                            const from = visiblePlans.findIndex((item) => item.id === active.id);
                            const to = visiblePlans.findIndex((item) => item.id === targetId);
                            if (from >= 0 && to >= 0)
                              reorderPlan.mutate({ id: active.id, targetId, position: from < to ? 'after' : 'before' });
                          }}
                          onPointerCancel={() => {
                            drag.current = null;
                            setDraggingId(null);
                            setDragTarget(null);
                          }}
                        >
                          <IconGripVertical size={18} />
                        </ActionIcon>
                        <span>{plan.name}</span>
                      </Box>
                    </td>
                    <td data-label="Goal">{plan.goal}</td>
                    <td data-label="Timeline">{plan.timeline}</td>
                    <td data-label="Progress">
                      <b>{plan.progress}%</b>
                      <Progress value={plan.progress} size="sm" color="teal" />
                    </td>
                    <td data-label="Milestones">{plan.milestoneCount ?? '—'}</td>
                    <td data-label="Weekly plans">{plan.weeks}</td>
                    <td data-label="Tasks">{plan.tasks}</td>
                    <td data-label="Status">
                      <Menu position="bottom-start" shadow="md" withinPortal>
                        <Menu.Target>
                          <Badge
                            component="button"
                            type="button"
                            aria-label={`Change status for ${plan.name}`}
                            disabled={updatePlan.isPending}
                            rightSection={<IconChevronDown size={12} />}
                            className={styles.statusBadge}
                            color={
                              plan.status === 'Completed'
                                ? 'green'
                                : plan.status === 'On Hold'
                                  ? 'orange'
                                  : plan.status === 'Not Started'
                                    ? 'gray'
                                    : 'blue'
                            }
                          >
                            {plan.status}
                          </Badge>
                        </Menu.Target>
                        <Menu.Dropdown>
                          {planStatuses.map((value) => (
                            <Menu.Item
                              key={value}
                              onClick={() => updatePlan.mutate({ id: plan.id, input: { manualStatus: value } })}
                            >
                              {value}
                            </Menu.Item>
                          ))}
                          <Menu.Divider />
                          <Menu.Item onClick={() => updatePlan.mutate({ id: plan.id, input: { manualStatus: null } })}>
                            Automatic from milestones
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </td>
                    <td className={styles.rowActions} data-label="Actions" onClick={(event) => event.stopPropagation()}>
                      <Menu position="bottom-end" shadow="md" withinPortal>
                        <Menu.Target>
                          <Button
                            variant="subtle"
                            size="compact-sm"
                            aria-label={`Actions for ${plan.name}`}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <IconDotsVertical size={16} />
                          </Button>
                        </Menu.Target>
                        <Menu.Dropdown onClick={(event) => event.stopPropagation()}>
                          <Menu.Item
                            disabled={
                              sortByProgress ||
                              reorderPlan.isPending ||
                              visiblePlans.findIndex((item) => item.id === plan.id) === 0
                            }
                            onClick={() => {
                              const index = visiblePlans.findIndex((item) => item.id === plan.id);
                              if (index > 0)
                                reorderPlan.mutate({
                                  id: plan.id,
                                  targetId: visiblePlans[index - 1].id,
                                  position: 'before',
                                });
                            }}
                          >
                            Move up
                          </Menu.Item>
                          <Menu.Item
                            disabled={
                              sortByProgress ||
                              reorderPlan.isPending ||
                              visiblePlans.findIndex((item) => item.id === plan.id) === visiblePlans.length - 1
                            }
                            onClick={() => {
                              const index = visiblePlans.findIndex((item) => item.id === plan.id);
                              if (index < visiblePlans.length - 1)
                                reorderPlan.mutate({
                                  id: plan.id,
                                  targetId: visiblePlans[index + 1].id,
                                  position: 'after',
                                });
                            }}
                          >
                            Move down
                          </Menu.Item>
                          <Menu.Item onClick={() => setEditingPlan(plan)}>Edit Plan</Menu.Item>
                          <Menu.Item color="red" onClick={() => setDeletingPlan(plan)}>
                            Delete Plan
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Box>
        <Group justify="space-between" p="md" gap="md" className={styles.paginationFooter}>
          <Group gap="sm">
            <Text size="sm" c="dimmed">
              Showing {visiblePlans.length ? startIndex + 1 : 0}–
              {Math.min(startIndex + rowsPerPage, visiblePlans.length)} of {visiblePlans.length} plans
            </Text>
            <Select
              aria-label="Plans per page"
              value={pageSize}
              data={['5', '10', '20', '50']}
              onChange={(value) => {
                setPageSize(value || '10');
                setPage(1);
              }}
              w={80}
              allowDeselect={false}
            />
            <Text size="sm" c="dimmed">
              per page
            </Text>
          </Group>
          <Pagination
            total={totalPages}
            value={currentPage}
            onChange={setPage}
            disabled={!visiblePlans.length}
            size="sm"
          />
        </Group>
      </Box>

      {dialogOpen && <PlanDialog mode="add-plan" onClose={() => setDialogOpen(false)} />}
      {editingPlan && <PlanDialog mode="edit-plan" plan={editingPlan} onClose={() => setEditingPlan(null)} />}
      {deletingPlan && (
        <CmsDialog
          title="Delete Plan"
          description={`Delete ${deletingPlan.name}?`}
          actionLabel="Delete Plan"
          onClose={() => setDeletingPlan(null)}
          onSubmit={() => {
            deletePlan.mutate(deletingPlan.id, { onSuccess: () => setDeletingPlan(null) });
          }}
        >
          <Text size="sm">This plan will be removed, and its tasks will remain without a plan assignment.</Text>
        </CmsDialog>
      )}
    </CmsPageLayout>
  );
}
