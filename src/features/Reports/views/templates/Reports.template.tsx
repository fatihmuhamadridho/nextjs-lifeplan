'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert, Badge, Box, Button, Group, Paper, Select, Text, Title } from '@mantine/core';
import { AreaChart, BarChart, LineChart } from '@mantine/charts';
import { CmsPageLayout } from '@components/CmsPageLayout';
import styles from './Reports.module.css';
import { EntityReport } from '../components/EntityReport';
import { useGetOverviewReport, useGetWeeklyReport } from '@core/Report/infrastructure/report.hook';
import { useAllPlanMilestones } from '@core/Plan/infrastructure/plan-milestone.hook';
import { exportWeeklyReport } from '../../utils/exportWeeklyReport';

export function ReportsTemplate() {
  const year = new Date().getFullYear();
  const { data: overviewResponse, isLoading: overviewLoading, isError: overviewError } = useGetOverviewReport();
  const { data: weeklyResponse, isLoading: weeklyLoading, isError: weeklyError } = useGetWeeklyReport(year);
  const {
    data: previousWeeklyResponse,
    isLoading: previousWeeklyLoading,
    isError: previousWeeklyError,
  } = useGetWeeklyReport(year - 1);
  const milestonesQuery = useAllPlanMilestones(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab =
    ['Goals', 'Plans', 'Tasks'].find((tab) => tab.toLowerCase() === searchParams.get('tab')) ?? 'Success Rate';
  const setActiveTab = (tab: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'Success Rate') params.delete('tab');
    else params.set('tab', tab.toLowerCase());
    const query = params.toString();
    router.replace(`${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`, { scroll: false });
  };
  const [period, setPeriod] = useState(`This Year (${year})`);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const overview = overviewResponse?.data;
  const completed = overview?.tasks.completed ?? 0;
  const failed = overview?.tasks.failed ?? 0;
  const totalTasks = overview?.tasks.total ?? 0;
  const rate = totalTasks ? Math.round((completed / totalTasks) * 100) : 0;
  const now = new Date();
  const periodStart =
    period === `This Year (${year})`
      ? new Date(year, 0, 1)
      : period === 'This Quarter'
        ? new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)
        : new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const periodEnd = period === `This Year (${year})` ? new Date(year, 11, 31, 23, 59, 59, 999) : now;
  const weeklyTrend = [
    ...(period === 'Last 12 Months' ? (previousWeeklyResponse?.data ?? []) : []),
    ...(weeklyResponse?.data ?? []),
  ]
    .map((entry) => ({ ...entry, date: new Date(`${entry.start}T00:00:00Z`) }))
    .filter(
      ({ start, end }) =>
        end >= periodStart.toLocaleDateString('en-CA') && start <= periodEnd.toLocaleDateString('en-CA')
    );
  const hasWeeklyData = weeklyTrend.some((week) => week.successRate !== null);
  const chartData = weeklyTrend.map((week) => ({
    ...week,
    chartWeek: `${week.week} (${week.date.getUTCFullYear()})`,
    hasTasks: week.successRate !== null,
    successRate: week.successRate ?? 0,
    failedRate: week.failedRate ?? 0,
  }));
  const monthGroups = weeklyTrend.reduce<{ label: string; count: number }[]>((groups, item) => {
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(
      item.date
    );
    const lastGroup = groups[groups.length - 1];
    if (lastGroup?.label === label) lastGroup.count += 1;
    else groups.push({ label, count: 1 });
    return groups;
  }, []);
  const milestoneData = Array.from({ length: 12 }, (_, month) => {
    const date =
      period === 'This Year (' + year + ')'
        ? new Date(year, month, 1)
        : new Date(periodStart.getFullYear(), periodStart.getMonth() + month, 1);
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      month: new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(date),
      Completed: 0,
      Failed: 0,
      Active: 0,
    };
  }).filter((item) => item.key <= `${periodEnd.getFullYear()}-${String(periodEnd.getMonth() + 1).padStart(2, '0')}`);
  for (const milestone of milestonesQuery.data?.data ?? []) {
    const bucket = milestoneData.find((item) => item.key === milestone.due.slice(0, 7));
    if (!bucket) continue;
    const status =
      milestone.status ?? milestone.manualStatus ?? (milestone.current >= milestone.target ? 'Completed' : 'To Do');
    if (status === 'Completed') bucket.Completed++;
    else if (status === 'Failed') bucket.Failed++;
    else bucket.Active++;
  }
  const groupMilestoneData = () => {
    const groups = new Map<string, { label: string; Completed: number; Failed: number; Active: number }>();
    for (const month of milestoneData) {
      const [targetYear, targetMonth] = month.key.split('-').map(Number);
      const label = `Q${Math.ceil(targetMonth / 3)} ${targetYear}`;
      const group = groups.get(label) ?? { label, Completed: 0, Failed: 0, Active: 0 };
      group.Completed += month.Completed;
      group.Failed += month.Failed;
      group.Active += month.Active;
      groups.set(label, group);
    }
    return Array.from(groups.values());
  };
  const yearlyMilestones = new Map<string, { label: string; Completed: number; Failed: number; Active: number }>();
  for (const milestone of milestonesQuery.data?.data ?? []) {
    const label = milestone.due.slice(0, 4);
    if (!/^\d{4}$/.test(label)) continue;
    const group = yearlyMilestones.get(label) ?? { label, Completed: 0, Failed: 0, Active: 0 };
    const status =
      milestone.status ?? milestone.manualStatus ?? (milestone.current >= milestone.target ? 'Completed' : 'To Do');
    if (status === 'Completed') group.Completed++;
    else if (status === 'Failed') group.Failed++;
    else group.Active++;
    yearlyMilestones.set(label, group);
  }
  const milestonePeriodCharts = [
    { title: 'Milestone Status by Target Quarter', unit: 'quarters', data: groupMilestoneData() },
    { title: 'Milestone Status by Target Year', unit: 'years', data: Array.from(yearlyMilestones.values()).sort((a, b) => a.label.localeCompare(b.label)) },
  ];

  return (
    <CmsPageLayout active="Reports">
      <Group justify="space-between" className={styles.tabsRow}>
        <Group className={styles.tabs}>
          {['Success Rate', 'Goals', 'Plans', 'Tasks'].map((tab) => (
            <Button
              key={tab}
              variant="subtle"
              className={activeTab === tab ? styles.activeTab : ''}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </Button>
          ))}
        </Group>
        {activeTab === 'Success Rate' && (
          <Select
            className={styles.periodSelect}
            value={period}
            onChange={(value) => setPeriod(value ?? `This Year (${year})`)}
            data={[`This Year (${year})`, 'Last 12 Months', 'This Quarter']}
            aria-label="Report period"
            allowDeselect={false}
            size="sm"
            radius="md"
            comboboxProps={{ shadow: 'md' }}
          />
        )}
      </Group>

      {activeTab !== 'Success Rate' ? (
        <EntityReport category={activeTab} />
      ) : (
        <>
          {(overviewError ||
            weeklyError ||
            (period === 'Last 12 Months' && previousWeeklyError) ||
            milestonesQuery.isError) && (
            <Alert color="red" title="Unable to load reports" mb="md">
              Refresh the page or try again later.
            </Alert>
          )}
          {(overviewLoading ||
            weeklyLoading ||
            (period === 'Last 12 Months' && previousWeeklyLoading) ||
            milestonesQuery.isLoading) && (
            <Text c="dimmed" mb="md">
              Loading report data…
            </Text>
          )}
          <Group className={styles.stats}>
            {[
              ['TASK SUCCESS', `${rate}%`, `${completed} of ${totalTasks} tasks completed`, 'Completed'],
              ['FAILED TASKS', `${failed}`, 'Marked failed or below the success target after the deadline', 'Failed'],
              [
                'ACTIVE TASKS',
                `${overview?.tasks.active ?? 0}`,
                'To do and in progress before their deadline',
                'Active',
              ],
            ].map(([label, value, caption, trendLabel]) => (
              <Paper className={styles.card} key={label}>
                <Group justify="space-between">
                  <Text c="dimmed">{label}</Text>
                  <Badge
                    color={trendLabel === 'Failed' ? 'red' : trendLabel === 'Active' ? 'blue' : 'teal'}
                    variant="light"
                  >
                    {trendLabel}
                  </Badge>
                </Group>
                <Title order={2}>{value}</Title>
                <Text c="dimmed">{caption}</Text>
              </Paper>
            ))}
          </Group>

          <Paper className={styles.card} mt="lg">
            <Group justify="space-between" align="flex-start">
              <Box>
                <Title order={3}>Weekly Task Success and Failed Rate</Title>
                <Text c="dimmed">Completed and failed tasks as a share of all tasks in each week.</Text>
              </Box>
              <Button
                variant="light"
                loading={exporting}
                disabled={!hasWeeklyData || weeklyLoading || weeklyError || (period === 'Last 12 Months' && (previousWeeklyLoading || previousWeeklyError))}
                onClick={async () => {
                  setExportError(false);
                  setExporting(true);
                  try {
                    await exportWeeklyReport(weeklyTrend, period);
                  } catch {
                    setExportError(true);
                  } finally {
                    setExporting(false);
                  }
                }}
              >
                Export to Excel
              </Button>
            </Group>
            {exportError && <Alert color="red" mt="md">Unable to export the report. Please try again.</Alert>}
            {!weeklyLoading && !weeklyError && !hasWeeklyData && (
              <Text c="dimmed" mt="md">
                No task data for this period. Assign tasks to a scheduled week or set a due date.
              </Text>
            )}
            <Box
              className={styles.chartScroll}
              tabIndex={0}
              role="region"
              aria-label="Weekly task success rate chart, scroll horizontally to see all months"
            >
              <Box style={{ minWidth: Math.max(weeklyTrend.length * 16, 280) }}>
                <AreaChart
                  className={styles.chart}
                  h="clamp(260px, 45vh, 360px)"
                  data={chartData}
                  dataKey="chartWeek"
                  series={[
                    { name: 'failedRate', label: 'Failed Rate', color: 'red.6' },
                    { name: 'successRate', label: 'Success Rate', color: 'teal.6' },
                  ]}
                  tooltipProps={{
                    content: ({ active, label }) => {
                      const week = chartData.find((entry) => entry.chartWeek === label);
                      if (!active || !week) return null;
                      return (
                        <Paper withBorder shadow="md" radius="md" p="md" miw={200}>
                          <Text fw={600} mb="xs">
                            {week.week}
                            <Text component="span" display="block" size="xs" c="dimmed" fw={400}>
                              {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(week.date)}
                            </Text>
                            {week.start && week.end && (
                              <Text component="span" display="block" size="xs" c="dimmed" fw={400}>
                                {new Intl.DateTimeFormat('en-GB', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  timeZone: 'UTC',
                                }).formatRange(new Date(week.start), new Date(week.end))}
                              </Text>
                            )}
                          </Text>
                          <Group justify="space-between" gap="lg">
                            <Text c="teal">Success Rate</Text>
                            <Text fw={600}>{week.hasTasks ? `${week.successRate.toFixed(0)}%` : 'No data'}</Text>
                          </Group>
                          <Group justify="space-between" gap="lg" mt={4}>
                            <Text c="red">Failed Rate</Text>
                            <Text fw={600}>{week.hasTasks ? `${week.failedRate.toFixed(0)}%` : 'No data'}</Text>
                          </Group>
                          <Group justify="space-between" gap="lg" mt={4}>
                            <Text>Successful tasks</Text>
                            <Text fw={600}>{week.successCount}</Text>
                          </Group>
                          <Group justify="space-between" gap="lg" mt={4}>
                            <Text>Failed tasks</Text>
                            <Text fw={600}>{week.failedCount}</Text>
                          </Group>
                        </Paper>
                      );
                    },
                  }}
                  curveType="monotone"
                  connectNulls={false}
                  withDots
                  dotProps={{ r: 4 }}
                  fillOpacity={0.18}
                  gridAxis="x"
                  tickLine="none"
                  strokeWidth={3}
                  withLegend
                  legendProps={{ itemSorter: (item) => (item.value === 'Success Rate' ? 0 : 1) }}
                  styles={{ legend: { justifyContent: 'flex-start' } }}
                  yAxisProps={{ domain: [0, 100], ticks: [0, 25, 50, 75, 100], tickFormatter: (value) => `${value}%` }}
                  valueFormatter={(value) => `${value.toFixed(0)}%`}
                  xAxisProps={{
                    interval: 'preserveStartEnd',
                    minTickGap: 20,
                    tickMargin: 8,
                    tickFormatter: (value) =>
                      String(value)
                        .replace('Week ', 'W')
                        .replace(/ \(\d{4}\)$/, ''),
                  }}
                />
                <Box
                  className={styles.monthLabels}
                  style={{ gridTemplateColumns: `repeat(${Math.max(weeklyTrend.length, 1)}, minmax(0, 1fr))` }}
                >
                  {monthGroups.map((group) => (
                    <Text key={group.label} style={{ gridColumn: `span ${group.count}` }}>
                      {group.label}
                    </Text>
                  ))}
                </Box>
              </Box>
            </Box>
          </Paper>
          <Paper className={styles.card} mt="lg">
            <Title order={3}>Weekly Task Counts</Title>
            <Text c="dimmed">Total, completed, and failed tasks in each week. Total includes active tasks.</Text>
            {!weeklyLoading && !weeklyError && !hasWeeklyData && (
              <Text c="dimmed" mt="md">
                No task data for this period. Assign tasks to a scheduled week or set a due date.
              </Text>
            )}
            <Box
              className={styles.chartScroll}
              tabIndex={0}
              role="region"
              aria-label="Weekly task counts chart, scroll horizontally to see all months"
            >
              <Box style={{ minWidth: Math.max(weeklyTrend.length * 16, 280) }}>
                <LineChart
                  className={styles.chart}
                  h="clamp(260px, 45vh, 360px)"
                  data={chartData}
                  dataKey="chartWeek"
                  series={[
                    { name: 'totalCount', label: 'Total Tasks', color: 'blue.6' },
                    { name: 'successCount', label: 'Completed Tasks', color: 'teal.6' },
                    { name: 'failedCount', label: 'Failed Tasks', color: 'red.6' },
                  ]}
                  curveType="linear"
                  withDots
                  dotProps={{ r: 4 }}
                  gridAxis="x"
                  tickLine="none"
                  strokeWidth={3}
                  withLegend
                  legendProps={{ itemSorter: null }}
                  styles={{ legend: { justifyContent: 'flex-start' } }}
                  yAxisProps={{ allowDecimals: false }}
                  xAxisProps={{
                    interval: 'preserveStartEnd',
                    minTickGap: 20,
                    tickMargin: 8,
                    tickFormatter: (value) =>
                      String(value)
                        .replace('Week ', 'W')
                        .replace(/ \(\d{4}\)$/, ''),
                  }}
                />
                <Box
                  className={styles.monthLabels}
                  style={{ gridTemplateColumns: `repeat(${Math.max(weeklyTrend.length, 1)}, minmax(0, 1fr))` }}
                >
                  {monthGroups.map((group) => (
                    <Text key={group.label} style={{ gridColumn: `span ${group.count}` }}>
                      {group.label}
                    </Text>
                  ))}
                </Box>
              </Box>
            </Box>
          </Paper>
          <Paper className={styles.card} mt="lg">
            <Title order={3}>Milestone Status by Target Month</Title>
            <Text c="dimmed">Milestones grouped by the starting month of their target period and current status.</Text>
            {!milestonesQuery.isLoading &&
              !milestonesQuery.isError &&
              !milestoneData.some((item) => item.Completed + item.Failed + item.Active > 0) && (
                <Text c="dimmed" mt="md">
                  No milestones for this period.
                </Text>
              )}
            <Box
              className={styles.chartScroll}
              mt="md"
              tabIndex={0}
              role="region"
              aria-label="Milestone status chart, scroll horizontally to see all months"
            >
              <Box style={{ minWidth: Math.max(milestoneData.length * 70, 280) }}>
                <BarChart
                  h={300}
                  data={milestoneData}
                  dataKey="month"
                  type="stacked"
                  series={[
                    { name: 'Completed', color: 'teal.6' },
                    { name: 'Failed', color: 'red.6' },
                    { name: 'Active', color: 'blue.6' },
                  ]}
                  withLegend
                  tickLine="none"
                  yAxisProps={{ allowDecimals: false }}
                />
              </Box>
            </Box>
          </Paper>
          {milestonePeriodCharts.map((chart) => (
            <Paper className={styles.card} mt="lg" key={chart.title}>
              <Title order={3}>{chart.title}</Title>
              <Text c="dimmed">
                {chart.unit === 'years'
                  ? 'All milestone target years, grouped by the start of their target period and current status.'
                  : 'Milestones grouped by the start of their target period and current status.'}
              </Text>
              {!milestonesQuery.isLoading && !milestonesQuery.isError &&
                !chart.data.some((item) => item.Completed + item.Failed + item.Active > 0) && (
                  <Text c="dimmed" mt="md">No milestones for this period.</Text>
                )}
              <Box className={styles.chartScroll} mt="md" tabIndex={0} role="region"
                aria-label={`Milestone status chart, scroll horizontally to see all ${chart.unit}`}>
                <Box style={{ minWidth: Math.max(chart.data.length * 100, 280) }}>
                  <BarChart
                    h={300}
                    data={chart.data}
                    dataKey="label"
                    type="stacked"
                    series={[
                      { name: 'Completed', color: 'teal.6' },
                      { name: 'Failed', color: 'red.6' },
                      { name: 'Active', color: 'blue.6' },
                    ]}
                    withLegend
                    tickLine="none"
                    yAxisProps={{ allowDecimals: false }}
                  />
                </Box>
              </Box>
            </Paper>
          ))}
        </>
      )}
    </CmsPageLayout>
  );
}
