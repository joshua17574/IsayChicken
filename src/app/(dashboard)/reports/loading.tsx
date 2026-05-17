import {
  PageHeaderSkeleton,
  StatCardGridSkeleton,
  TableSkeleton,
} from "@/components/layout/page-skeletons";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReportsLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <StatCardGridSkeleton count={4} />
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-3 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
      <TableSkeleton rows={6} columns={3} />
    </div>
  );
}
