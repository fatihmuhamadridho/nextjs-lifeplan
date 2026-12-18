import { ReportsTemplate } from '@features/Reports/views/templates/Reports.template';
import { Suspense } from 'react';

export default function ReportsPage() {
  return (
    <Suspense fallback={null}>
      <ReportsTemplate />
    </Suspense>
  );
}
