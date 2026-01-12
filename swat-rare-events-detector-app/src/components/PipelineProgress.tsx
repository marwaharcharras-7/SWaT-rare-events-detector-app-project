import { CheckCircle, Circle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PipelineStep {
  id: number;
  label: string;
  status: "pending" | "running" | "completed";
}

interface PipelineProgressProps {
  steps: PipelineStep[];
  currentStep: number;
}

const PipelineProgress = ({ steps, currentStep }: PipelineProgressProps) => {
  return (
    <div className="w-full max-w-2xl mx-auto">
      <h3 className="text-lg font-semibold text-foreground mb-6 text-center">
        Pipeline de Détection
      </h3>
      <div className="space-y-3">
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={cn(
              "flex items-center gap-4 p-3 rounded-lg transition-all duration-300",
              step.status === "running" && "bg-primary/10 border border-primary/30",
              step.status === "completed" && "bg-green-500/10",
              step.status === "pending" && "opacity-50"
            )}
          >
            {/* Icon */}
            <div className="flex-shrink-0">
              {step.status === "completed" ? (
                <CheckCircle className="h-6 w-6 text-green-500" />
              ) : step.status === "running" ? (
                <Loader2 className="h-6 w-6 text-primary animate-spin" />
              ) : (
                <Circle className="h-6 w-6 text-muted-foreground" />
              )}
            </div>

            {/* Step number */}
            <div
              className={cn(
                "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
                step.status === "completed" && "bg-green-500 text-white",
                step.status === "running" && "bg-primary text-primary-foreground",
                step.status === "pending" && "bg-muted text-muted-foreground"
              )}
            >
              {step.id}
            </div>

            {/* Label */}
            <span
              className={cn(
                "text-sm font-medium",
                step.status === "completed" && "text-green-600 dark:text-green-400",
                step.status === "running" && "text-primary",
                step.status === "pending" && "text-muted-foreground"
              )}
            >
              {step.label}
            </span>

            {/* Progress indicator for running step */}
            {step.status === "running" && (
              <div className="ml-auto">
                <span className="text-xs text-primary animate-pulse">En cours...</span>
              </div>
            )}
          </div>
        ))}
      </div>


      
    </div>
  );
};

export default PipelineProgress;
