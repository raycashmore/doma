import { createFileRoute } from '@tanstack/react-router';

import { MealsTabsLayout } from '@/meals/components/MealsTabsLayout';

export const Route = createFileRoute('/meals/_tabs')({ component: MealsTabsLayout });
