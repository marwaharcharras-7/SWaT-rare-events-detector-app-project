import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Activity, AlertTriangle, CheckCircle, Download, Play, ExternalLink, TrendingUp, Loader2, Rocket } from "lucide-react";
import KPICard from "@/components/KPICard";
import ResultsChart from "@/components/ResultsChart";
import AnomaliesTable from "@/components/AnomaliesTable";
import PipelineProgress, { PipelineStep } from "@/components/PipelineProgress";
import { generatePDFReport } from "@/lib/pdfGenerator";

const PIPELINE_STEPS: Omit<PipelineStep, "status">[] = [
  { id: 1, label: "Initialisation de l'environnement" },
  { id: 2, label: "Téléchargement du dataset SWaT" },
  { id: 3, label: "Nettoyage et Prétraitement des données" },
  { id: 4, label: "Normalisation (MinMaxScaler)" },
  { id: 5, label: "Construction de l'Autoencoder (Deep Learning)" },
  { id: 6, label: "Phase d'Entraînement (50 Époques)" },
  { id: 7, label: "Calcul de l'erreur de reconstruction (MSE)" },
  { id: 8, label: "Détection des anomalies et Classification" },
];

export interface DetectionResults {
  accuracy: number;
  precision_normal: number;
  recall_normal: number;
  precision_attack: number;
  recall_attack: number;
  roc_auc: number;
  total_anomalies: number;
  threshold: number;
  events_by_type: Record<string, number>;
  reconstruction_errors: number[];
  anomalies_indices: number[];
  confusion_matrix: number[][];
}

const Index = () => {
  const [spaceUrl, setSpaceUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<DetectionResults | null>(null);
  const [executionTime, setExecutionTime] = useState<number | null>(null);
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([]);
  const [currentPipelineStep, setCurrentPipelineStep] = useState(0);
  const pipelineIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  // Simulate pipeline progress during loading
  useEffect(() => {
    if (isLoading) {
      // Initialize pipeline steps
      setPipelineSteps(PIPELINE_STEPS.map(step => ({ ...step, status: "pending" as const })));
      setCurrentPipelineStep(0);

      // Estimate ~20s per step for 50 epochs training
      const stepDuration = 15000; // 15 seconds per step average
      let currentStep = 0;

      const advanceStep = () => {
        if (currentStep < PIPELINE_STEPS.length) {
          setPipelineSteps(prev => prev.map((step, index) => ({
            ...step,
            status: index < currentStep ? "completed" : index === currentStep ? "running" : "pending"
          })));
          setCurrentPipelineStep(currentStep);
          currentStep++;
        }
      };

      // Start first step immediately
      advanceStep();

      // Advance steps progressively
      pipelineIntervalRef.current = setInterval(advanceStep, stepDuration);

      return () => {
        if (pipelineIntervalRef.current) {
          clearInterval(pipelineIntervalRef.current);
        }
      };
    } else {
      // When loading finishes, mark all as completed
      if (pipelineSteps.length > 0 && results) {
        setPipelineSteps(prev => prev.map(step => ({ ...step, status: "completed" as const })));
        setCurrentPipelineStep(PIPELINE_STEPS.length);
      }
      if (pipelineIntervalRef.current) {
        clearInterval(pipelineIntervalRef.current);
      }
    }
  }, [isLoading]);

  const handleExecuteDetection = async () => {
    if (!spaceUrl.trim()) {
      toast({
        title: "URL manquante",
        description: "Veuillez entrer l'URL de votre Hugging Face Space",
        variant: "destructive",
      });
      return;
    }

    // Normalize URL
    let apiUrl = spaceUrl.trim();
    if (!apiUrl.startsWith("http")) {
      apiUrl = `https://${apiUrl}`;
    }
    // Remove trailing slash
    apiUrl = apiUrl.replace(/\/$/, "");
    
    // Flask API endpoint
    const flaskApiUrl = `${apiUrl}/run-detection`;

    setIsLoading(true);
    setExecutionTime(null);
    const startTime = Date.now();

    try {
      toast({
        title: "Détection en cours",
        description: "L'analyse peut prendre 2-5 minutes...",
      });

      const response = await fetch(flaskApiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`);
      }

      const jsonData = await response.json();

      // Validate required fields
      if (jsonData.accuracy === undefined || !jsonData.events_by_type) {
        throw new Error("Données de résultats incomplètes");
      }

      const endTime = Date.now();
      setExecutionTime(Math.round((endTime - startTime) / 1000));
      setResults(jsonData);

      toast({
        title: "Détection terminée",
        description: `${jsonData.total_anomalies} événements rares détectés`,
      });
    } catch (error) {
      console.error("Erreur lors de l'exécution:", error);
      toast({
        title: "Erreur d'exécution",
        description: error instanceof Error ? error.message : "Impossible de contacter le serveur Hugging Face",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateReport = () => {
    if (!results) {
      toast({
        title: "Aucun résultat",
        description: "Exécutez d'abord la détection avant de générer le rapport",
        variant: "destructive",
      });
      return;
    }

    generatePDFReport(results);
    toast({
      title: "Rapport généré",
      description: "Le rapport PDF a été téléchargé",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary rounded-lg">
              <Activity className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                Détection d'Événements Rares
              </h1>
              <p className="text-sm text-muted-foreground">
                Système de surveillance industrielle - SWaT Dataset
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        {/* Configuration et Exécution */}
        <Card className="border-border mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Rocket className="h-5 w-5" />
              Exécution Automatique
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
     

            {/* URL Input et Bouton */}
            <div className="space-y-4">
              <div>
                <Label htmlFor="space-url" className="text-foreground">URL du Hugging Face Space</Label>
                <Input
                  id="space-url"
                  value={spaceUrl}
                  onChange={(e) => setSpaceUrl(e.target.value)}
                  placeholder="https://votre-username-swat-detection.hf.space"
                  className="mt-1"
                  disabled={isLoading}
                />
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleExecuteDetection}
                  disabled={isLoading || !spaceUrl.trim()}
                  className="flex-1 gap-2 bg-primary hover:bg-primary/90"
                  size="lg"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Analyse en cours...
                    </>
                  ) : (
                    <>
                      <Play className="h-5 w-5" />
                      Exécuter la Détection
                    </>
                  )}
                </Button>


                <Button
                  onClick={handleGenerateReport}
                  variant="outline"
                  className="gap-2"
                  disabled={!results}
                >
                  <Download className="h-4 w-4" />
                  Rapport PDF
                </Button>
              </div>

              {executionTime && (
                <p className="text-sm text-muted-foreground">
                  ✓ Exécution terminée en {executionTime} secondes
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <KPICard
            title="Accuracy Globale"
            value={results ? `${(results.accuracy * 100).toFixed(2)}%` : "--"}
            icon={<TrendingUp className="h-5 w-5" />}
            status={results && results.accuracy > 0.9 ? "success" : "warning"}
          />
          <KPICard
            title="ROC-AUC Score"
            value={results ? results.roc_auc.toFixed(4) : "--"}
            icon={<Activity className="h-5 w-5" />}
            status={results && results.roc_auc > 0.85 ? "success" : "warning"}
          />
          <KPICard
            title="Anomalies Détectées"
            value={results ? results.total_anomalies.toLocaleString() : "--"}
            icon={<AlertTriangle className="h-5 w-5" />}
            status="alert"
          />
          <KPICard
            title="Seuil de Détection"
            value={results ? results.threshold.toFixed(6) : "--"}
            icon={<CheckCircle className="h-5 w-5" />}
            status="info"
          />
        </div>

        {/* Métriques détaillées */}
        {results && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <KPICard
              title="Precision (Normal)"
              value={`${(results.precision_normal * 100).toFixed(2)}%`}
              icon={<CheckCircle className="h-5 w-5" />}
              status="success"
            />
            <KPICard
              title="Recall (Normal)"
              value={`${(results.recall_normal * 100).toFixed(2)}%`}
              icon={<CheckCircle className="h-5 w-5" />}
              status="success"
            />
            <KPICard
              title="Precision (Attack)"
              value={`${(results.precision_attack * 100).toFixed(2)}%`}
              icon={<AlertTriangle className="h-5 w-5" />}
              status="warning"
            />
            <KPICard
              title="Recall (Attack)"
              value={`${(results.recall_attack * 100).toFixed(2)}%`}
              icon={<AlertTriangle className="h-5 w-5" />}
              status="warning"
            />
          </div>
        )}

        {/* Graphiques et Résultats */}
        {results && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <ResultsChart
              title="Distribution des Événements Rares"
              data={results.events_by_type}
            />
            <ResultsChart
              title="Erreur de Reconstruction (Échantillon)"
              reconstructionErrors={results.reconstruction_errors.slice(0, 500)}
              threshold={results.threshold}
            />
          </div>
        )}

        {/* Table des anomalies */}
        {results && (
          <AnomaliesTable
            eventsbyType={results.events_by_type}
            confusionMatrix={results.confusion_matrix}
          />
        )}

        {/* État initial */}
        {!results && !isLoading && (
          <Card className="border-border">
            <CardContent className="py-16 text-center">
              <Activity className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold text-foreground mb-2">
                Prêt pour la Détection
              </h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Cliquez sur "Exécuter la Détection"
                pour lancer l'analyse automatique du dataset SWaT avec l'autoencoder.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Loading state with Pipeline Progress */}
        {isLoading && (
          <Card className="border-border">
            <CardContent className="py-8">
              <PipelineProgress 
                steps={pipelineSteps} 
                currentStep={currentPipelineStep} 
              />
             
            </CardContent>
          </Card>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card mt-auto">
        <div className="container mx-auto px-6 py-4 text-center text-sm text-muted-foreground">
          Système de Détection d'Événements Rares - Dataset SWaT (Secure Water Treatment)
        </div>
      </footer>
    </div>
  );
};

export default Index;
