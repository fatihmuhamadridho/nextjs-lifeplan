import { GoalsTemplate } from '@features/Goal/views/templates/Goals.template';
import { Suspense } from 'react';

export default function GoalsPage() {
  return (
    <Suspense fallback={null}>
      <GoalsTemplate />
    </Suspense>
  );
}
