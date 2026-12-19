'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Alert,
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  Pagination,
  Paper,
  Progress,
  Select,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconBriefcase,
  IconCalendarEvent,
  IconChevronDown,
  IconDotsVertical,
  IconGripVertical,
} from '@tabler/icons-react';
import { CmsPageLayout } from '@components/CmsPageLayout';
import { CmsDialog } from '@components/CmsDialog';
import { PlanDialog } from '../components/PlanDialog';
import { WeekDialog } from '../components/WeekDialog';
import { weekDateRange } from '../utils/weekDateRange';
import type { Week } from '@core/Plan/domain/plan.interface';
import {
  useListPlans,
  useListWeeks,
  useWeekPage,
  useDeletePlan,
  useDeleteWeek,
} from '@core/Plan/infrastructure/plan.hook';
import { useListGoals } from '@core/Goal/infrastructure/goal.hook';
import { useListTasks, useReorderTask, useTaskPage } from '@core/Task/infrastructure/task.hook';
import { taskStatus } from '@features/Task/views/data/tasks';
import { TaskCreateDialog } from '@features/Task/views/components/TaskCreateDialog';
import { TaskProgress, TaskStatusBadge } from '@features/Task/views/components/TaskProgress';
import { TaskActions } from '@features/Task/views/components/TaskActions';
import { PlanOverview } from '../components/PlanOverview';
import { PlanMilestones } from '../components/PlanMilestones';
import styles from './PlanDetail.module.css';

export function PlanDetailTemplate() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPlanId = searchParams.get('id');
  const plansQuery = useListPlans();
  const goalsQuery = useListGoals();
  const deletePlan = useDeletePlan();
  const deleteWeek = useDeleteWeek();
  const reorderTask = useReorderTask();
  const drag = useRef<{ id: string; startY: number; moved: boolean } | null>(null);
  const suppressDragClick = useRef(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const plans = plansQuery.data?.data ?? [];
  const activePlan = plans.find((plan) => plan.id === requestedPlanId) ?? plans[0];
  const goal = goalsQuery.data?.data.find((item) => item.title === activePlan?.goal);
  const requestedTab = searchParams.get('tab');
  const tab =
    requestedTab === 'milestones'
      ? 'Milestones'
      : requestedTab === 'weekly-plans'
        ? 'Weekly Plans'
        : requestedTab === 'tasks'
          ? 'Tasks'
          : 'Overview';
  const [taskPage, setTaskPage] = useState(1);
  const [taskPageSize, setTaskPageSize] = useState('10');
  const [weekPage, setWeekPage] = useState(1);
  const [weekPageSize, setWeekPageSize] = useState('10');
  const [expandedWeek, setExpandedWeek] = useState<string | null>(null);
  const weeksQuery = useListWeeks(
    { planId: activePlan?.id },
    Boolean(activePlan) && (tab === 'Overview' || tab === 'Tasks')
  );
  const weekPageQuery = useWeekPage(
    { planId: activePlan?.id, page: weekPage, limit: Number(weekPageSize), order: 'newest' },
    Boolean(activePlan) && tab === 'Weekly Plans'
  );
  const weeks = (weeksQuery.data?.data ?? []).filter((week) => week.planId === activePlan?.id);
  const sortedWeeks = [...weeks].sort((first, second) => Number(second.week.slice(5)) - Number(first.week.slice(5)));
  const visibleWeeks = weekPageQuery.data?.data ?? [];
  const totalWeeks = weekPageQuery.data?.meta.totalItems ?? 0;
  const totalWeekPages = weekPageQuery.data?.meta.totalPages ?? 1;
  const expanded = visibleWeeks.find((week) => week.id === expandedWeek);
  const weekTasksQuery = useListTasks(
    { plan: activePlan?.name, week: expanded?.week, weekId: expanded?.id },
    Boolean(activePlan) && Boolean(expanded) && tab === 'Weekly Plans'
  );
  useEffect(() => {
    // A deletion can remove the last page; request the new last page from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (weekPageQuery.data && weekPage > totalWeekPages) setWeekPage(totalWeekPages);
  }, [weekPageQuery.data, weekPage, totalWeekPages]);
  const planTasksQuery = useListTasks({ plan: activePlan?.name }, Boolean(activePlan) && tab === 'Overview');
  const pagedTasksQuery = useTaskPage(
    { plan: activePlan?.name, page: taskPage, limit: Number(taskPageSize), order: 'week-desc' },
    Boolean(activePlan) && tab === 'Tasks'
  );
  const tasks =
    (tab === 'Tasks'
      ? pagedTasksQuery.data?.data
      : tab === 'Weekly Plans'
        ? weekTasksQuery.data?.data
        : planTasksQuery.data?.data) ?? [];
  const totalTasks = pagedTasksQuery.data?.meta.totalItems ?? 0;
  const totalTaskPages = pagedTasksQuery.data?.meta.totalPages ?? 1;
  useEffect(() => {
    // A deletion can remove the last page; request the new last page from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pagedTasksQuery.data && taskPage > totalTaskPages) setTaskPage(totalTaskPages);
  }, [pagedTasksQuery.data, taskPage, totalTaskPages]);
  const setTab = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === 'Overview') params.delete('tab');
    else params.set('tab', value.toLowerCase().replaceAll(' ', '-'));
    const query = params.toString();
    router.replace(`${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`, { scroll: false });
  };
  const [addWeekOpen, setAddWeekOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);
  const [deletePlanOpen, setDeletePlanOpen] = useState(false);
  const [taskWeek, setTaskWeek] = useState<string | null>(null);
  const [weekAction, setWeekAction] = useState<{ type: 'edit' | 'delete' | 'duplicate'; week: Week } | null>(null);

  const renderTasks = (week: string, preview = false) => {
    const weekTasks = tasks
      .filter(
        (task) =>
          ((task.week ?? '') === week ||
            (tab === 'Weekly Plans' && task.week === expanded?.id) ||
            (tab === 'Tasks' && weeks.some((item) => item.id === task.week && item.week === week))) &&
          (!preview || taskStatus(task) !== 'Completed')
      )
      .slice(0, preview ? 3 : undefined);
    const canReorder = (tab === 'Weekly Plans' || tab === 'Tasks') && weekTasks.length > 1;
    return (
      <Box className={styles.taskList}>
        {(tab === 'Weekly Plans' || tab === 'Tasks') && reorderTask.isError && (
          <Alert color="red">Unable to reorder tasks. Please try again.</Alert>
        )}
        {weekTasks.map((task, index) => (
          <Box
            key={task.id}
            data-week-task-row={task.id}
            className={`${styles.taskRow} ${dragging === String(task.id) ? styles.dragging : ''} ${dragTarget === String(task.id) && dragging !== String(task.id) ? styles.dropTarget : ''}`}
          >
            <Box className={styles.taskTitle}>
              {canReorder && (
                <Menu withinPortal position="bottom-start">
                  <Menu.Target>
                    <ActionIcon
                      variant="subtle"
                      className={styles.dragHandle}
                      aria-label={`Reorder ${task.title}`}
                      disabled={reorderTask.isPending}
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        suppressDragClick.current = false;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        drag.current = { id: String(task.id), startY: event.clientY, moved: false };
                      }}
                      onPointerMove={(event) => {
                        if (!drag.current || Math.abs(event.clientY - drag.current.startY) <= 5) return;
                        drag.current.moved = true;
                        setDragging(drag.current.id);
                        setDragTarget(
                          document
                            .elementFromPoint(event.clientX, event.clientY)
                            ?.closest<HTMLElement>('[data-week-task-row]')?.dataset.weekTaskRow ?? null
                        );
                      }}
                      onPointerUp={(event) => {
                        const active = drag.current;
                        suppressDragClick.current = Boolean(active?.moved);
                        const targetId = document
                          .elementFromPoint(event.clientX, event.clientY)
                          ?.closest<HTMLElement>('[data-week-task-row]')?.dataset.weekTaskRow;
                        drag.current = null;
                        setDragging(null);
                        setDragTarget(null);
                        if (!active?.moved || !targetId || targetId === active.id) return;
                        const from = weekTasks.findIndex((item) => String(item.id) === active.id);
                        const to = weekTasks.findIndex((item) => String(item.id) === targetId);
                        if (from >= 0 && to >= 0)
                          reorderTask.mutate({ id: active.id, targetId, position: from < to ? 'after' : 'before' });
                      }}
                      onPointerCancel={() => {
                        drag.current = null;
                        setDragging(null);
                        setDragTarget(null);
                      }}
                      onClickCapture={(event) => {
                        if (suppressDragClick.current) {
                          event.preventDefault();
                          event.stopPropagation();
                          suppressDragClick.current = false;
                        }
                      }}
                    >
                      <IconGripVertical size={17} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      disabled={index === 0 || reorderTask.isPending}
                      onClick={() =>
                        reorderTask.mutate({
                          id: String(task.id),
                          targetId: String(weekTasks[index - 1].id),
                          position: 'before',
                        })
                      }
                    >
                      Move up
                    </Menu.Item>
                    <Menu.Item
                      disabled={index === weekTasks.length - 1 || reorderTask.isPending}
                      onClick={() =>
                        reorderTask.mutate({
                          id: String(task.id),
                          targetId: String(weekTasks[index + 1].id),
                          position: 'after',
                        })
                      }
                    >
                      Move down
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              )}
              <Text
                size="13px"
                td={taskStatus(task) === 'Completed' ? 'line-through' : undefined}
                c={taskStatus(task) === 'Completed' ? 'dimmed' : undefined}
              >
                {task.title}
              </Text>
            </Box>
            <Box className={styles.taskProgress}>
              <TaskProgress task={task} />
            </Box>
            <Box className={styles.taskStatus}>
              <TaskStatusBadge task={task} />
            </Box>
            <Box className={styles.taskActions}>
              <TaskActions task={task} />
            </Box>
          </Box>
        ))}
      </Box>
    );
  };

  const renderWeekActions = (week: Week) => (
    <Box onClick={(event) => event.stopPropagation()}>
      <Menu position="bottom-end" shadow="md" withinPortal>
        <Menu.Target>
          <Button variant="subtle" size="compact-sm" aria-label={`More options for ${week.week}`}>
            <IconDotsVertical size={16} />
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={() => setWeekAction({ type: 'edit', week })}>Edit Week</Menu.Item>
          <Menu.Item onClick={() => setWeekAction({ type: 'duplicate', week })}>Duplicate Week</Menu.Item>
          <Menu.Item color="red" onClick={() => setWeekAction({ type: 'delete', week })}>
            Delete Week
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Box>
  );

  const isLoading =
    plansQuery.isLoading ||
    (tab === 'Weekly Plans'
      ? weekPageQuery.isLoading
      : (tab === 'Overview' || tab === 'Tasks') && weeksQuery.isLoading) ||
    goalsQuery.isLoading;
  const hasError =
    plansQuery.isError || (tab === 'Weekly Plans' ? weekPageQuery.isError : weeksQuery.isError) || goalsQuery.isError;

  return (
    <CmsPageLayout
      active="Plans"
      breadcrumbs={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Goals', href: goal ? `/goals/detail?id=${encodeURIComponent(goal.id)}` : '/goals' },
        ...(goal ? [{ label: goal.title, href: `/goals/detail?id=${encodeURIComponent(goal.id)}` }] : []),
        { label: 'Plans', href: '/plans' },
        ...(activePlan ? [{ label: activePlan.name }] : []),
        ...(tab === 'Tasks' ? [{ label: 'Tasks' }] : []),
      ]}
    >
      {hasError && (
        <Alert color="red" mb="md">
          Unable to load plan details. Refresh the page and try again.
        </Alert>
      )}
      {isLoading && (
        <Text c="dimmed" mb="md">
          Loading plan details…
        </Text>
      )}
      {!isLoading && !activePlan && (
        <Paper className={styles.card} p="lg">
          <Title order={2}>No plans yet</Title>
          <Text c="dimmed" mt="sm">
            Create a plan from one of your active goals.
          </Text>
          <Button component={Link} href="/plans" mt="md">
            View plans
          </Button>
        </Paper>
      )}
      {activePlan && (
        <>
          <Paper className={styles.header}>
            <Group justify="space-between" align="center" className={styles.headerTop}>
              <Group className={styles.titleGroup}>
                <Box className={styles.icon}>
                  <IconBriefcase size={24} />
                </Box>
                <Box className={styles.titleInfo}>
                  <Title order={2}>{activePlan.name}</Title>
                  <Text className={styles.timeline}>
                    <IconCalendarEvent size={15} />
                    <span>
                      Timeline <strong>{activePlan.timeline}</strong>
                    </span>
                  </Text>
                </Box>
              </Group>
              <Group>
                <Button variant="default" onClick={() => setEditPlanOpen(true)}>
                  Edit Plan
                </Button>
                <Button variant="subtle" color="red" onClick={() => setDeletePlanOpen(true)}>
                  Delete Plan
                </Button>
              </Group>
            </Group>
            <Group className={styles.progressRow} wrap="nowrap">
              <Progress value={activePlan.progress} color="teal" />
              <b>{activePlan.progress}%</b>
            </Group>
            <Text size="xs" c="dimmed" mb="sm">
              Plan progress is based on milestones.
            </Text>
            {activePlan.focus && (
              <Text c="dimmed" mb="md">
                Focus: {activePlan.focus}
              </Text>
            )}
            <Group className={styles.tabs}>
              {['Overview', 'Milestones', 'Weekly Plans', 'Tasks'].map((name) => (
                <Button
                  key={name}
                  variant="subtle"
                  className={tab === name ? styles.activeTab : ''}
                  onClick={() => setTab(name)}
                >
                  {name}
                </Button>
              ))}
            </Group>
          </Paper>

          {tab === 'Overview' && (
            <PlanOverview
              tasks={tasks}
              weeks={weeks}
              renderTasks={renderTasks}
              onViewWeeks={() => setTab('Weekly Plans')}
              renderWeekActions={renderWeekActions}
            />
          )}
          {tab === 'Milestones' && <PlanMilestones key={activePlan.id} planId={activePlan.id} />}
          {tab === 'Weekly Plans' && (
            <>
              <Group justify="space-between" mt="lg" mb="md">
                <Box>
                  <Title order={3}>Weekly plans</Title>
                  <Text c="dimmed" size="sm">
                    Schedule work into weeks for this plan.
                  </Text>
                </Box>
                {totalWeeks > 0 && <Button onClick={() => setAddWeekOpen(true)}>Add Week</Button>}
              </Group>
              {!isLoading && !hasError && !totalWeeks && (
                <Paper className={styles.emptyWeeks}>
                  <Box className={styles.emptyWeeksIcon}>
                    <IconCalendarEvent size={28} stroke={1.5} aria-hidden="true" />
                  </Box>
                  <Title order={4}>Plan your first week</Title>
                  <Text>Set a date range, then add tasks to turn this plan into weekly progress.</Text>
                  <Button onClick={() => setAddWeekOpen(true)}>Add First Week</Button>
                </Paper>
              )}
              <Box className={styles.weeks}>
                {visibleWeeks.map((week) => {
                  const completed = week.completedTaskCount ?? 0;
                  const total = week.taskCount ?? 0;
                  const today = new Date().toISOString().slice(0, 10);
                  const isCurrent = week.start <= today && week.end >= today;
                  const isExpanded = expandedWeek === week.id;
                  const progress = total ? Math.round((completed / total) * 100) : 0;
                  return (
                    <Paper key={week.id} className={styles.week}>
                      <Box className={styles.weekHeader}>
                        <UnstyledButton
                          className={styles.weekToggle}
                          aria-expanded={isExpanded}
                          aria-controls={`week-tasks-${week.id}`}
                          onClick={() => setExpandedWeek(isExpanded ? null : week.id)}
                        >
                          <Box className={styles.weekInfo}>
                            <Group gap="sm">
                              <Text fw={600}>{week.week}</Text>
                              {isCurrent && (
                                <Badge variant="light" size="sm">
                                  Current
                                </Badge>
                              )}
                            </Group>
                            <Text className={styles.weekDates}>
                              <IconCalendarEvent size={15} aria-hidden="true" />
                              {weekDateRange(week)}
                            </Text>
                          </Box>
                          <Box className={styles.weekProgress}>
                            <Group justify="space-between" mb={7} gap="sm">
                              <Text size="xs" c="dimmed">
                                {completed}/{total} tasks completed
                              </Text>
                              <Text size="sm" fw={600}>
                                {progress}%
                              </Text>
                            </Group>
                            <Progress value={progress} color="teal" size="sm" />
                          </Box>
                          <IconChevronDown
                            size={18}
                            className={styles.weekChevron}
                            style={{ transform: isExpanded ? 'rotate(180deg)' : undefined }}
                            aria-hidden="true"
                          />
                        </UnstyledButton>
                        {renderWeekActions(week)}
                      </Box>
                      {isExpanded && (
                        <Box id={`week-tasks-${week.id}`} className={styles.focus}>
                          <Group justify="space-between" mb="sm">
                            <Text fw={600} size="sm">
                              Tasks: {completed}/{total} completed
                            </Text>
                            <Button size="xs" variant="light" onClick={() => setTaskWeek(week.week)}>
                              Add Task
                            </Button>
                          </Group>
                          {weekTasksQuery.isLoading ? (
                            <Text size="sm" c="dimmed">
                              Loading tasks…
                            </Text>
                          ) : weekTasksQuery.isError ? (
                            <Alert color="red">Unable to load tasks. Please try again.</Alert>
                          ) : total ? (
                            renderTasks(week.week)
                          ) : (
                            <Text size="sm" c="dimmed">
                              No tasks for this week yet.
                            </Text>
                          )}
                        </Box>
                      )}
                    </Paper>
                  );
                })}
              </Box>
              {totalWeeks > 0 && (
                <Group justify="space-between" mt="lg" gap="md">
                  <Group gap="sm">
                    <Text size="sm" c="dimmed">
                      Showing {(weekPage - 1) * Number(weekPageSize) + 1}–
                      {Math.min(weekPage * Number(weekPageSize), totalWeeks)} of {totalWeeks} weeks
                    </Text>
                    <Select
                      aria-label="Weeks per page"
                      value={weekPageSize}
                      data={['10', '20', '50']}
                      w={80}
                      allowDeselect={false}
                      onChange={(value) => {
                        setWeekPageSize(value ?? '10');
                        setWeekPage(1);
                        setExpandedWeek(null);
                      }}
                    />
                    <Text size="sm" c="dimmed">
                      per page
                    </Text>
                  </Group>
                  <Pagination
                    total={totalWeekPages}
                    value={Math.min(weekPage, totalWeekPages)}
                    onChange={(page) => {
                      setWeekPage(page);
                      setExpandedWeek(null);
                    }}
                  />
                </Group>
              )}
            </>
          )}
          {tab === 'Tasks' && (
            <Paper className={styles.card} mt="lg">
              <Group justify="space-between" mb="md">
                <Box>
                  <Title order={3}>Tasks</Title>
                  <Text size="sm" c="dimmed">
                    Tasks assigned to {activePlan.name}.
                  </Text>
                </Box>
                <Button onClick={() => setTaskWeek('')}>Add Task</Button>
              </Group>
              {pagedTasksQuery.isLoading && <Text c="dimmed">Loading tasks…</Text>}
              {pagedTasksQuery.isError && <Alert color="red">Unable to load tasks. Please try again.</Alert>}
              {!pagedTasksQuery.isLoading && !pagedTasksQuery.isError && totalTasks === 0 && (
                <Text c="dimmed">No tasks assigned to this plan yet.</Text>
              )}
              {sortedWeeks
                .filter((week) => tasks.some((task) => task.week === week.week || task.week === week.id))
                .map((week) => (
                  <Box key={week.id} mb="lg">
                    <Group justify="space-between" mb="sm">
                      <Text fw={600}>{week.week}</Text>
                      <Text size="sm" c="dimmed">
                        {weekDateRange(week)}
                      </Text>
                    </Group>
                    {renderTasks(week.week)}
                  </Box>
                ))}
              {Array.from(
                new Set(
                  tasks
                    .map((task) => task.week)
                    .filter(
                      (week): week is string =>
                        Boolean(week) && !sortedWeeks.some((item) => item.week === week || item.id === week)
                    )
                )
              ).map((week) => (
                <Box key={week} mb="lg">
                  <Text fw={600} mb="sm">
                    {week}
                  </Text>
                  {renderTasks(week)}
                </Box>
              ))}
              {tasks.some((task) => !task.week) && (
                <Box mb="lg">
                  <Text fw={600} mb="sm">
                    Unassigned tasks
                  </Text>
                  {renderTasks('')}
                </Box>
              )}
              {totalTasks > 0 && (
                <Group justify="space-between" mt="lg" gap="md">
                  <Group gap="sm">
                    <Text size="sm" c="dimmed">
                      Showing {(taskPage - 1) * Number(taskPageSize) + 1}–
                      {Math.min(taskPage * Number(taskPageSize), totalTasks)} of {totalTasks} tasks
                    </Text>
                    <Select
                      aria-label="Tasks per page"
                      value={taskPageSize}
                      data={['10', '20', '50']}
                      w={80}
                      allowDeselect={false}
                      onChange={(value) => {
                        setTaskPageSize(value ?? '10');
                        setTaskPage(1);
                      }}
                    />
                    <Text size="sm" c="dimmed">
                      per page
                    </Text>
                  </Group>
                  <Pagination
                    total={totalTaskPages}
                    value={Math.min(taskPage, totalTaskPages)}
                    onChange={setTaskPage}
                  />
                </Group>
              )}
            </Paper>
          )}
        </>
      )}

      {editPlanOpen && activePlan && (
        <PlanDialog mode="edit-plan" plan={activePlan} onClose={() => setEditPlanOpen(false)} />
      )}
      {deletePlanOpen && activePlan && (
        <CmsDialog
          title="Delete Plan"
          description={`Delete ${activePlan.name}?`}
          actionLabel="Delete Plan"
          onClose={() => setDeletePlanOpen(false)}
          onSubmit={() => deletePlan.mutate(activePlan.id, { onSuccess: () => router.replace('/plans') })}
        >
          <Text size="sm">This removes its generated milestone and leaves its tasks unassigned.</Text>
          {deletePlan.isError && (
            <Alert color="red" mt="md">
              Unable to delete this plan.
            </Alert>
          )}
        </CmsDialog>
      )}
      {taskWeek !== null && activePlan && (
        <TaskCreateDialog linkedPlan={activePlan.name} week={taskWeek || undefined} onClose={() => setTaskWeek(null)} />
      )}
      {addWeekOpen && activePlan && <WeekDialog planId={activePlan.id} onClose={() => setAddWeekOpen(false)} />}
      {weekAction?.type === 'edit' && (
        <WeekDialog planId={weekAction.week.planId} week={weekAction.week} onClose={() => setWeekAction(null)} />
      )}
      {weekAction?.type === 'duplicate' && (
        <WeekDialog
          planId={weekAction.week.planId}
          week={weekAction.week}
          duplicate
          onClose={() => setWeekAction(null)}
        />
      )}
      {weekAction?.type === 'delete' && (
        <CmsDialog
          title="Delete Week"
          description={`Delete ${weekAction.week.week}?`}
          actionLabel="Delete Week"
          onClose={() => setWeekAction(null)}
          onSubmit={() =>
            deleteWeek.mutate(weekAction.week.id, {
              onSuccess: () => {
                setExpandedWeek(null);
                setWeekAction(null);
              },
            })
          }
        >
          <Text size="sm">Tasks in this week will remain in the plan without a week assignment.</Text>
          {deleteWeek.isError && (
            <Alert color="red" mt="md">
              Unable to delete this week.
            </Alert>
          )}
        </CmsDialog>
      )}
    </CmsPageLayout>
  );
}
