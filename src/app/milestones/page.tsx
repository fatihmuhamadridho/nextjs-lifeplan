'use client';

import { Alert, Text } from '@mantine/core';
import { CmsPageLayout } from '@components/CmsPageLayout';
import { useListPlans } from '@core/Plan/infrastructure/plan.hook';
import { PlanMilestones } from '@features/Plan/views/components/PlanMilestones';

export default function MilestonesPage() {
  const plans = useListPlans();
  return (
    <CmsPageLayout
      active="Milestones"
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Milestones' }]}
    >
      {plans.isLoading && <Text c="dimmed">Loading plans...</Text>}
      {plans.isError && <Alert color="red">Unable to load plans. Refresh the page and try again.</Alert>}
      {plans.data && <PlanMilestones plans={plans.data.data} />}
    </CmsPageLayout>
  );
}
