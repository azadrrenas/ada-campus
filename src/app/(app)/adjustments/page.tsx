import { StockPage } from '@/components/StockPage';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <StockPage kind="ADJUSTMENT" searchParams={await searchParams} />;
}
