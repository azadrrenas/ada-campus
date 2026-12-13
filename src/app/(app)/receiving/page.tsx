import { StockPage } from '@/components/StockPage';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <StockPage kind="RECEIPT" searchParams={await searchParams} />;
}
