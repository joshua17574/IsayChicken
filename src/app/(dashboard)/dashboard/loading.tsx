import {
  PageHeaderSkeleton,
  StatCardGridSkeleton,
} from "@/components/layout/page-skeletons";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <PageHeaderSkeleton />
        </CardContent>
      </Card>
      <StatCardGridSkeleton count={6} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4" />
              <Skeleton className="h-4" />
              <Skeleton className="h-4" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
