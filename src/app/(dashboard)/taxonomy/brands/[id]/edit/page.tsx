import ResourceEditor from '@/features/resources/ResourceEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ResourceEditor kind="brands" id={(await params).id} />;
}
