import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  ReferenceLine,
} from "recharts";

interface ResultsChartProps {
  title: string;
  data?: Record<string, number>;
  reconstructionErrors?: number[];
  threshold?: number;
}

const ResultsChart = ({ title, data, reconstructionErrors, threshold }: ResultsChartProps) => {
  // Bar chart for events by type
  if (data) {
    const chartData = Object.entries(data).map(([name, value]) => ({
      name: name.length > 15 ? name.slice(0, 15) + "..." : name,
      fullName: name,
      count: value,
    }));

    return (
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-foreground text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
              <YAxis 
                type="category" 
                dataKey="name" 
                width={120} 
                stroke="hsl(var(--muted-foreground))"
                tick={{ fontSize: 12 }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px"
                }}
                labelFormatter={(_, payload) => payload[0]?.payload?.fullName || ""}
              />
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    );
  }

  // Line chart for reconstruction errors
  if (reconstructionErrors) {
    const chartData = reconstructionErrors.map((error, index) => ({
      index,
      error,
    }));

    return (
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-foreground text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="index" 
                stroke="hsl(var(--muted-foreground))"
                label={{ value: "Index", position: "bottom", fill: "hsl(var(--muted-foreground))" }}
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                label={{ value: "MSE", angle: -90, position: "insideLeft", fill: "hsl(var(--muted-foreground))" }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px"
                }}
              />
              <Line 
                type="monotone" 
                dataKey="error" 
                stroke="hsl(var(--primary))" 
                dot={false}
                strokeWidth={1}
              />
              {threshold && (
                <ReferenceLine 
                  y={threshold} 
                  stroke="hsl(var(--destructive))" 
                  strokeDasharray="5 5"
                  label={{ 
                    value: "Seuil", 
                    fill: "hsl(var(--destructive))",
                    position: "right"
                  }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    );
  }

  return null;
};

export default ResultsChart;
