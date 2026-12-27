import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/lists/l/$publicId/{-$slug}')({ component: () => null });
