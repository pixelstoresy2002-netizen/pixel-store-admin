import ResourceEditor from '@/features/resources/ResourceEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ResourceEditor kind="categories" id={(await params).id} />;
}
