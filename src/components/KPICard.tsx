import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface KPICardProps {
  title: string;
  value: string;
  icon: ReactNode;
  status: "success" | "warning" | "alert" | "info";
}

const statusStyles = {
  success: "border-l-green-500 bg-green-500/5",
  warning: "border-l-yellow-500 bg-yellow-500/5",
  alert: "border-l-red-500 bg-red-500/5",
  info: "border-l-blue-500 bg-blue-500/5",
};

const iconStyles = {
  success: "text-green-500",
  warning: "text-yellow-500",
  alert: "text-red-500",
  info: "text-blue-500",
};

const KPICard = ({ title, value, icon, status }: KPICardProps) => {
  return (
    <Card className={cn("border-l-4 border-border", statusStyles[status])}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground font-medium">{title}</p>
            <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
          </div>
          <div className={cn("p-3 rounded-full bg-background", iconStyles[status])}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default KPICard;
