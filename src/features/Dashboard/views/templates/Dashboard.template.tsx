'use client';

import { CmsBreadcrumbs } from '@components/CmsBreadcrumbs';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { taskStatus } from '@features/Task/views/data/tasks';
import { useTasks } from '@features/Task/views/data/taskStore';
import { TaskActions } from '@features/Task/views/components/TaskActions';
import { TaskProgress, TaskStatusBadge } from '@features/Task/views/components/TaskProgress';
import {
  Alert,
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  Paper,
  Pagination,
  Progress,
  RingProgress,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import {
  IconActivity,
  IconCheck,
  IconClock,
  IconGripVertical,
  IconTarget,
  IconStar,
  IconArrowRight,
} from '@tabler/icons-react';
import styles from './Dashboard.module.css';
import { DashboardSidebar } from '@components/DashboardSidebar';
import { DashboardNavbar } from '@components/DashboardNavbar';
import { useListGoals } from '@core/Goal/infrastructure/goal.hook';
import { useListPlans } from '@core/Plan/infrastructure/plan.hook';
import { useGetVision } from '@core/Vision/infrastructure/vision.hook';
import { useReorderTask } from '@core/Task/infrastructure/task.hook';

export function DashboardTemplate({
  userName,
  avatarSrc,
  avatarLabel,
}: {
  userName: string;
  avatarSrc?: string;
  avatarLabel: string;
}) {
  const [active, setActive] = useState('Dashboard');
  const [taskPage, setTaskPage] = useState(1);
  const router = useRouter();
  const [tasks, , tasksQuery] = useTasks();
  const reorder = useReorderTask();
  const drag = useRef<{ id: string; startY: number; moved: boolean } | null>(null);
  const suppressDragClick = useRef(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const goalsQuery = useListGoals({ archived: false });
  const plansQuery = useListPlans();
  const visionQuery = useGetVision();
  const goals = goalsQuery.data?.data ?? [];
  const plans = plansQuery.data?.data ?? [];
  const vision = visionQuery.data?.data;
  const completed = tasks.filter((task) => taskStatus(task) === 'Completed').length;
  const taskRate = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const goalProgress = goals.length
    ? Math.round(goals.reduce((sum, goal) => sum + goal.progress, 0) / goals.length)
    : 0;
  const completedPlans = plans.filter((plan) => plan.status === 'Completed').length;
  const activePlans = plans.filter((plan) => plan.status === 'In Progress');
  const pendingTasks = tasks.filter((task) => ['To Do', 'In Progress'].includes(taskStatus(task)));
  const today = new Date();
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const dashboardTasks = tasks.filter(
    (task) =>
      (!task.weekStart || task.weekStart <= localDate) &&
      (['To Do', 'In Progress'].includes(taskStatus(task)) ||
        (taskStatus(task) === 'Completed' && task.weekEnd && task.weekEnd >= localDate))
  );
  const taskPages = Math.max(1, Math.ceil(dashboardTasks.length / 8));
  const currentTaskPage = Math.min(taskPage, taskPages);
  const topGoals = [...goals].sort((a, b) => b.progress - a.progress).slice(0, 4);
  return (
    <Box className={styles.root}>
      <DashboardSidebar active={active} onNavigate={setActive} />
      <Box className={styles.content}>
        <DashboardNavbar userName={userName} avatarSrc={avatarSrc} avatarLabel={avatarLabel} />
        <main className={styles.main}>
          <CmsBreadcrumbs />
          {(tasksQuery.isError || goalsQuery.isError || plansQuery.isError || visionQuery.isError) && (
            <Alert color="red" mb="md">
              Unable to load some dashboard data. Refresh the page and try again.
            </Alert>
          )}
          {reorder.isError && (
            <Alert color="red" mb="md">
              Unable to change task order. Please try again.
            </Alert>
          )}
          {(tasksQuery.isLoading || goalsQuery.isLoading || plansQuery.isLoading || visionQuery.isLoading) && (
            <Text c="dimmed" mb="md">
              Loading dashboard…
            </Text>
          )}
          <Paper className={`${styles.upcoming} ${styles.primaryTasks}`}>
            <Group justify="space-between">
              <b>Tasks to follow</b>
              <Button variant="subtle" size="compact-sm" onClick={() => router.push('/tasks')}>
                View All
              </Button>
            </Group>
            {dashboardTasks.length === 0 && !tasksQuery.isLoading && (
              <Text>No tasks to follow right now.</Text>
            )}
            {dashboardTasks.slice((currentTaskPage - 1) * 8, currentTaskPage * 8).map((task, index) => (
              <Box
                key={task.id}
                data-dashboard-task={task.id}
                className={`${styles.task} ${dragging === String(task.id) ? styles.dragging : ''} ${dragTarget === String(task.id) && dragging !== String(task.id) ? styles.dropTarget : ''}`}
              >
                <Menu withinPortal position="bottom-start">
                  <Menu.Target>
                    <ActionIcon
                      variant="subtle"
                      className={styles.dragHandle}
                      aria-label={`Reorder ${task.title}`}
                      disabled={reorder.isPending || dashboardTasks.length < 2}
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
                            ?.closest<HTMLElement>('[data-dashboard-task]')?.dataset.dashboardTask ?? null
                        );
                      }}
                      onPointerUp={(event) => {
                        const active = drag.current;
                        suppressDragClick.current = Boolean(active?.moved);
                        const targetId = document
                          .elementFromPoint(event.clientX, event.clientY)
                          ?.closest<HTMLElement>('[data-dashboard-task]')?.dataset.dashboardTask;
                        drag.current = null;
                        setDragging(null);
                        setDragTarget(null);
                        if (!active?.moved || !targetId || targetId === active.id) return;
                        const from = dashboardTasks.findIndex((item) => String(item.id) === active.id);
                        const to = dashboardTasks.findIndex((item) => String(item.id) === targetId);
                        if (from >= 0 && to >= 0)
                          reorder.mutate({ id: active.id, targetId, position: from < to ? 'after' : 'before' });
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
                      <IconGripVertical size={16} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      disabled={(currentTaskPage - 1) * 8 + index === 0 || reorder.isPending}
                      onClick={() =>
                        reorder.mutate({
                          id: String(task.id),
                          targetId: String(dashboardTasks[(currentTaskPage - 1) * 8 + index - 1].id),
                          position: 'before',
                        })
                      }
                    >
                      Move up
                    </Menu.Item>
                    <Menu.Item
                      disabled={(currentTaskPage - 1) * 8 + index === dashboardTasks.length - 1 || reorder.isPending}
                      onClick={() =>
                        reorder.mutate({
                          id: String(task.id),
                          targetId: String(dashboardTasks[(currentTaskPage - 1) * 8 + index + 1].id),
                          position: 'after',
                        })
                      }
                    >
                      Move down
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
                <Box style={{ flex: 1, minWidth: 0 }}>
                  <Text size="xs" fw={600}>
                    {task.title}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {task.plan}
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
            {taskPages > 1 && (
              <Pagination mt="md" size="sm" total={taskPages} value={currentTaskPage} onChange={setTaskPage} />
            )}
          </Paper>
          <section className={styles.stats}>
            <Paper className={styles.stat}>
              <Text className={styles.label}>GOAL PROGRESS</Text>
              <Group justify="space-between">
                <Title order={2}>{goalProgress}%</Title>
                <RingProgress
                  size={62}
                  thickness={6}
                  sections={[{ value: goalProgress, color: 'blue' }]}
                  label={
                    <Text ta="center" size="xs" fw={700}>
                      {goalProgress}%
                    </Text>
                  }
                />
              </Group>
              <Text>
                <IconActivity size={14} /> {goals.length} active goals
              </Text>
            </Paper>
            <Paper className={styles.stat}>
              <Group justify="space-between">
                <Text className={styles.label}>PLANS COMPLETED</Text>
                <Badge>{plans.length ? Math.round((completedPlans / plans.length) * 100) : 0}%</Badge>
              </Group>
              <Title order={2}>
                {completedPlans} / {plans.length}
              </Title>
              <Progress value={plans.length ? (completedPlans / plans.length) * 100 : 0} />
              <Text>{plans.length - completedPlans} plans remaining</Text>
            </Paper>
            <Paper className={styles.stat}>
              <Group justify="space-between">
                <Text className={styles.label}>TASKS COMPLETED</Text>
                <Badge color="gray">{taskRate}%</Badge>
              </Group>
              <Title order={2}>
                {completed} / {tasks.length}
              </Title>
              <Progress value={taskRate} />
              <Text>{pendingTasks.length} tasks remaining</Text>
            </Paper>
            <Paper className={styles.stat}>
              <Group justify="space-between">
                <Text className={styles.label}>ACTIVE PLANS</Text>
                <Badge color="teal">{plans.filter((plan) => plan.status === 'On Hold').length} on hold</Badge>
              </Group>
              <Title order={2}>{activePlans.length}</Title>
              <Text>
                <IconCheck size={14} /> {plans.filter((plan) => plan.status === 'Not Started').length} not started
              </Text>
            </Paper>
          </section>
          <section className={styles.columns}>
            <Box className={styles.leftColumn}>
              <Paper className={styles.vision}>
                <Group className={styles.cardHeading} justify="space-between">
                  <b>
                    <IconTarget size={16} /> MY BIG VISION
                  </b>
                  {vision && (
                    <Badge
                      className={styles.visionTarget}
                      color="yellow"
                      variant="light"
                      leftSection={<IconStar size={13} />}
                    >
                      Target age {vision.targetAge} · {vision.targetYear}
                    </Badge>
                  )}
                </Group>
                <Box className={styles.landscape}>{vision && <span>{vision.style}</span>}</Box>
                <Title order={2}>{vision?.title ?? 'No life vision saved'}</Title>
                <Text>{vision?.description ?? 'Create a vision to connect your goals to a long-term direction.'}</Text>
                <Group className={styles.visionFooter} justify="space-between">
                  <Text>
                    <IconClock size={15} /> {vision ? `Target year ${vision.targetYear}` : 'Life vision'}
                  </Text>
                  <Button variant="light" onClick={() => router.push('/vision')}>
                    View Vision <IconArrowRight size={15} />
                  </Button>
                </Group>
              </Paper>
            </Box>
            <Box className={styles.rightColumn}>
              <Paper className={styles.weekCard}>
                <Group justify="space-between">
                  <b>Task Overview</b>
                  <Badge color="gray">{tasks.length} tasks</Badge>
                </Group>
                <Group justify="space-between">
                  <b>{taskRate}% completed</b>
                  <Text>
                    {completed} of {tasks.length} tasks
                  </Text>
                </Group>
                <Progress value={taskRate} />
                <Group className={styles.weekRow}>
                  <IconCheck size={16} />
                  <Text>{completed} completed</Text>
                </Group>
                <Group className={styles.weekRow}>
                  <IconClock size={16} />
                  <Text>
                    {pendingTasks.length} active / {tasks.filter((task) => taskStatus(task) === 'Failed').length} failed
                  </Text>
                </Group>
                <Button fullWidth onClick={() => router.push('/tasks')}>
                  View Tasks <IconArrowRight size={15} />
                </Button>
              </Paper>
              <Paper className={styles.weekly}>
                <Group justify="space-between" mb="md">
                  <b>Leading Goals</b>
                  <Button variant="subtle" size="compact-sm" onClick={() => router.push('/goals')}>
                    View All
                  </Button>
                </Group>
                <Stack gap="lg">
                  {topGoals.map((goal) => (
                    <Box key={goal.title}>
                      <Group justify="space-between" mb={8}>
                        <Text fw={600}>{goal.title}</Text>
                        <Text>{goal.progress}%</Text>
                      </Group>
                      <Progress value={goal.progress} />
                    </Box>
                  ))}
                </Stack>
              </Paper>
            </Box>
          </section>
        </main>
      </Box>
    </Box>
  );
}
