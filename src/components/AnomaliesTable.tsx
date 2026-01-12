import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertTriangle } from "lucide-react";

interface AnomaliesTableProps {
  eventsbyType: Record<string, number>;
  confusionMatrix: number[][];
}

const AnomaliesTable = ({ eventsbyType, confusionMatrix }: AnomaliesTableProps) => {
  const totalEvents = Object.values(eventsbyType).reduce((a, b) => a + b, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Events by Type */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Événements Rares par Type
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-muted-foreground">Type d'Événement</TableHead>
                <TableHead className="text-right text-muted-foreground">Nombre</TableHead>
                <TableHead className="text-right text-muted-foreground">%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(eventsbyType)
                .sort(([, a], [, b]) => b - a)
                .map(([type, count]) => (
                  <TableRow key={type}>
                    <TableCell className="font-medium text-foreground">{type}</TableCell>
                    <TableCell className="text-right text-foreground">
                      {count.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {((count / totalEvents) * 100).toFixed(2)}%
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Confusion Matrix */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Matrice de Confusion</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-muted-foreground"></TableHead>
                  <TableHead className="text-center text-muted-foreground">Prédit Normal</TableHead>
                  <TableHead className="text-center text-muted-foreground">Prédit Attack</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium text-foreground">Réel Normal</TableCell>
                  <TableCell className="text-center bg-green-500/10 text-green-600 font-bold">
                    {confusionMatrix[0]?.[0]?.toLocaleString() ?? "--"}
                  </TableCell>
                  <TableCell className="text-center bg-red-500/10 text-red-500">
                    {confusionMatrix[0]?.[1]?.toLocaleString() ?? "--"}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium text-foreground">Réel Attack</TableCell>
                  <TableCell className="text-center bg-red-500/10 text-red-500">
                    {confusionMatrix[1]?.[0]?.toLocaleString() ?? "--"}
                  </TableCell>
                  <TableCell className="text-center bg-green-500/10 text-green-600 font-bold">
                    {confusionMatrix[1]?.[1]?.toLocaleString() ?? "--"}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 text-sm text-muted-foreground">
            <p><span className="text-green-600 font-medium">Vert</span> : Prédictions correctes</p>
            <p><span className="text-red-500 font-medium">Rouge</span> : Erreurs de classification</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AnomaliesTable;
