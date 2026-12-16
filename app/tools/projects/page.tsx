import type { Metadata } from 'next';
import { ProjectsView } from '@/components/ToolsProjects';

export const metadata: Metadata = { title: 'Projects · MyPaperDay' };

export default function Page() {
  return <ProjectsView />;
}
