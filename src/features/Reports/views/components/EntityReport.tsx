import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Anchor,
  Badge,
  Box,
  Group,
  Pagination,
  Paper,
  Progress,
  Select,
  SimpleGrid,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { taskStatuses } from '@features/Task/views/data/tasks';
import { useTaskPage } from '@core/Task/infrastructure/task.hook';
import { useGetOverviewReport } from '@core/Report/infrastructure/report.hook';
import { TaskProgress, TaskStatusBadge } from '@features/Task/views/components/TaskProgress';
import { useListGoals } from '@core/Goal/infrastructure/goal.hook';
import { useListPlans } from '@core/Plan/infrastructure/plan.hook';

function statusColor(status: string) {
  switch (status.toLowerCase()) {
    case 'completed':
      return 'teal';
    case 'in progress':
      return 'blue';
    case 'on hold':
      return 'orange';
    case 'failed':
      return 'red';
    default:
      return 'gray';
  }
}

export function EntityReport({ category }: { category: string }) {
  const isTasks = category === 'Tasks';
  const [taskPage, setTaskPage] = useState(1);
  const [taskPageSize, setTaskPageSize] = useState('10');
  const tasksQuery = useTaskPage({ page: taskPage, limit: Number(taskPageSize) }, isTasks);
  const overviewQuery = useGetOverviewReport();
  const tasks = tasksQuery.data?.data ?? [];
  const totalTaskPages = tasksQuery.data?.meta.totalPages ?? 1;
  useEffect(() => {
    // A deletion can remove the last page; request the new last page from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isTasks && tasksQuery.data && taskPage > totalTaskPages) setTaskPage(totalTaskPages);
  }, [isTasks, tasksQuery.data, taskPage, totalTaskPages]);
  const goalsQuery = useListGoals({ archived: false });
  const plansQuery = useListPlans();
  const goals = goalsQuery.data?.data ?? [];
  const plans = plansQuery.data?.data ?? [];
  const isGoals = category === 'Goals';
  const entries = isGoals ? goals : plans;
  const total = isTasks ? (overviewQuery.data?.data.tasks.total ?? 0) : entries.length;
  const completed = isTasks
    ? (overviewQuery.data?.data.tasks.completed ?? 0)
    : entries.filter((entry) => entry.progress === 100).length;
  const average = isTasks
    ? total
      ? Math.round((completed / total) * 100)
      : 0
    : total
      ? Math.round(entries.reduce((sum, entry) => sum + entry.progress, 0) / total)
      : 0;
  const ranked = [...entries].sort((first, second) => second.progress - first.progress);
  const surface = { border: '1px solid #e5eaf1', background: '#fff' };

  return (
    <Box>
      {((isTasks && (tasksQuery.isError || overviewQuery.isError)) || goalsQuery.isError || plansQuery.isError) && (
        <Text c="red" mb="md">
          Unable to load this report. Refresh the page and try again.
        </Text>
      )}
      {((isTasks && (tasksQuery.isLoading || overviewQuery.isLoading)) ||
        goalsQuery.isLoading ||
        plansQuery.isLoading) && (
        <Text c="dimmed" mb="md">
          Loading report…
        </Text>
      )}
      <Group justify="space-between" mb="lg">
        <Box>
          <Title order={2} size={22}>
            {category} Report
          </Title>
          <Text c="dimmed" size="sm">
            {isTasks
              ? 'Review completion, priorities, and the plans behind your tasks.'
              : `See how your ${category.toLowerCase()} are progressing and where to focus next.`}
          </Text>
        </Box>
        <Badge variant="light">Current snapshot</Badge>
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        {[
          [`Total ${category.toLowerCase()}`, total],
          ...(isTasks
            ? taskStatuses.map((status) => [status, overviewQuery.data?.data.tasks.byStatus?.[status] ?? 0])
            : [['Completed', completed]]),
          [isTasks ? 'Completion rate' : 'Average progress', `${average}%`],
        ].map(([label, value]) => (
          <Paper key={label} p="lg" radius="lg" style={surface}>
            <Text c="dimmed" size="sm">
              {label}
            </Text>
            <Title order={2} size={28} mt="sm">
              {value}
            </Title>
          </Paper>
        ))}
      </SimpleGrid>
      <Paper p="lg" radius="lg" mt="lg" style={surface}>
        <Title size={20} order={3} mb="xs">
          {isTasks ? 'Task priorities' : `${category} progress comparison`}
        </Title>
        <Text c="dimmed" size="sm" mb="lg">
          {isTasks ? 'Outstanding work grouped by priority.' : 'Ordered from highest to lowest progress.'}
        </Text>
        {isTasks ? (
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            {(['High', 'Medium', 'Low'] as const).map((priority) => {
              const count = overviewQuery.data?.data.tasks.activeByPriority?.[priority] ?? 0;
              return (
                <Paper key={priority} withBorder p="md" radius="md">
                  <Badge
                    variant="light"
                    color={priority === 'High' ? 'red' : priority === 'Medium' ? 'orange' : 'gray'}
                  >
                    {priority}
                  </Badge>
                  <Title size={20} order={3} mt="sm">
                    {count} to do
                  </Title>
                </Paper>
              );
            })}
          </SimpleGrid>
        ) : (
          ranked.map((entry) => (
            <Box key={'title' in entry ? entry.title : entry.name} mb="md">
              <Group justify="space-between" mb={6}>
                <Text size="sm" fw={600}>
                  {'title' in entry ? entry.title : entry.name}
                </Text>
                <Text size="sm">{entry.progress}%</Text>
              </Group>
              <Progress value={entry.progress} color={entry.progress === 100 ? 'teal' : 'blue'} />
            </Box>
          ))
        )}
      </Paper>
      <Paper radius="lg" mt="lg" style={{ ...surface, overflow: 'hidden' }}>
        <Box p="lg">
          <Title size={20} order={3}>
            {category} breakdown
          </Title>
        </Box>
        <Table.ScrollContainer type="native" minWidth={isTasks ? 950 : 750}>
          <Table fz="sm" horizontalSpacing="lg" verticalSpacing="md" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                {(isTasks
                  ? ['Task', 'Plan', 'Priority', 'Due date', 'Progress', 'Status']
                  : isGoals
                    ? ['Goal', 'Progress', 'Status']
                    : ['Plan', 'Goal', 'Timeline', 'Progress', 'Status']
                ).map((column) => (
                  <Table.Th key={column}>{column}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {isTasks
                ? tasks.map((task) => (
                    <Table.Tr key={task.id}>
                      <Table.Td>{task.title}</Table.Td>
                      <Table.Td>{task.plan}</Table.Td>
                      <Table.Td>{task.priority}</Table.Td>
                      <Table.Td>{task.effectiveDue ?? task.due ?? 'No due date'}</Table.Td>
                      <Table.Td>
                        <TaskProgress task={task} />
                      </Table.Td>
                      <Table.Td>
                        <TaskStatusBadge task={task} />
                      </Table.Td>
                    </Table.Tr>
                  ))
                : ranked.map((entry) => {
                    const status =
                      'status' in entry
                        ? entry.status
                        : entry.progress === 100
                          ? 'Completed'
                          : entry.progress > 0
                            ? 'In progress'
                            : 'Not started';
                    return (
                      <Table.Tr key={'title' in entry ? entry.title : entry.name}>
                        <Table.Td>
                          <Anchor
                            component={Link}
                            href={
                              isGoals
                                ? `/goals/detail?id=${encodeURIComponent('id' in entry ? entry.id : '')}`
                                : `/plans/detail?id=${encodeURIComponent('id' in entry ? entry.id : '')}`
                            }
                            size="sm"
                          >
                            {'title' in entry ? entry.title : entry.name}
                          </Anchor>
                        </Table.Td>
                        {'goal' in entry && (
                          <>
                            <Table.Td>{entry.goal}</Table.Td>
                            <Table.Td>{entry.timeline}</Table.Td>
                          </>
                        )}
                        <Table.Td>{entry.progress}%</Table.Td>
                        <Table.Td>
                          <Badge variant="light" color={statusColor(status)}>
                            {status}
                          </Badge>
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {isTasks && total > 0 && (
          <Group justify="space-between" p="lg" gap="md">
            <Group gap="sm">
              <Text size="sm" c="dimmed">
                Showing {(taskPage - 1) * Number(taskPageSize) + 1}–{Math.min(taskPage * Number(taskPageSize), total)}{' '}
                of {total} tasks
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
            <Pagination total={totalTaskPages} value={Math.min(taskPage, totalTaskPages)} onChange={setTaskPage} />
          </Group>
        )}
        {!total &&
          !(
            (isTasks && (tasksQuery.isLoading || overviewQuery.isLoading)) ||
            goalsQuery.isLoading ||
            plansQuery.isLoading
          ) && (
            <Text p="lg" c="dimmed">
              No data available yet.
            </Text>
          )}
      </Paper>
    </Box>
  );
}
