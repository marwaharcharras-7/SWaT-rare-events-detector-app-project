import type { DetectionResults } from "@/pages/Index";

export const generatePDFReport = (results: DetectionResults) => {
  // Create HTML content for the report
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Rapport de Détection d'Événements Rares</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 40px; color: #1a1a1a; }
        .header { text-align: center; margin-bottom: 40px; border-bottom: 3px solid #2563eb; padding-bottom: 20px; }
        .header h1 { color: #2563eb; font-size: 28px; margin-bottom: 8px; }
        .header p { color: #666; font-size: 14px; }
        .section { margin-bottom: 30px; }
        .section-title { font-size: 18px; color: #2563eb; margin-bottom: 15px; border-left: 4px solid #2563eb; padding-left: 10px; }
        .kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 20px; }
        .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; }
        .kpi-card .label { font-size: 12px; color: #64748b; text-transform: uppercase; }
        .kpi-card .value { font-size: 24px; font-weight: bold; color: #1e293b; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; }
        th { background: #f1f5f9; font-weight: 600; color: #475569; }
        .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 12px; }
        .confusion-matrix { width: auto; margin: 0 auto; }
        .confusion-matrix td { text-align: center; width: 120px; }
        .cm-correct { background: #dcfce7; color: #166534; font-weight: bold; }
        .cm-error { background: #fee2e2; color: #991b1b; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>Rapport de Détection d'Événements Rares</h1>
        <p>Système de surveillance industrielle - Dataset SWaT</p>
        <p>Généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}</p>
      </div>

      <div class="section">
        <h2 class="section-title">Indicateurs Clés de Performance (KPIs)</h2>
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="label">Accuracy Globale</div>
            <div class="value">${(results.accuracy * 100).toFixed(2)}%</div>
          </div>
          <div class="kpi-card">
            <div class="label">ROC-AUC Score</div>
            <div class="value">${results.roc_auc.toFixed(4)}</div>
          </div>
          <div class="kpi-card">
            <div class="label">Anomalies Détectées</div>
            <div class="value">${results.total_anomalies.toLocaleString()}</div>
          </div>
          <div class="kpi-card">
            <div class="label">Seuil de Détection</div>
            <div class="value">${results.threshold.toFixed(6)}</div>
          </div>
        </div>
      </div>

      <div class="section">
        <h2 class="section-title">Métriques de Classification</h2>
        <table>
          <thead>
            <tr>
              <th>Classe</th>
              <th>Precision</th>
              <th>Recall</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Normal</td>
              <td>${(results.precision_normal * 100).toFixed(2)}%</td>
              <td>${(results.recall_normal * 100).toFixed(2)}%</td>
            </tr>
            <tr>
              <td>Attack</td>
              <td>${(results.precision_attack * 100).toFixed(2)}%</td>
              <td>${(results.recall_attack * 100).toFixed(2)}%</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="section">
        <h2 class="section-title">Matrice de Confusion</h2>
        <table class="confusion-matrix">
          <thead>
            <tr>
              <th></th>
              <th>Prédit Normal</th>
              <th>Prédit Attack</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Réel Normal</strong></td>
              <td class="cm-correct">${results.confusion_matrix[0]?.[0]?.toLocaleString() ?? "N/A"}</td>
              <td class="cm-error">${results.confusion_matrix[0]?.[1]?.toLocaleString() ?? "N/A"}</td>
            </tr>
            <tr>
              <td><strong>Réel Attack</strong></td>
              <td class="cm-error">${results.confusion_matrix[1]?.[0]?.toLocaleString() ?? "N/A"}</td>
              <td class="cm-correct">${results.confusion_matrix[1]?.[1]?.toLocaleString() ?? "N/A"}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="section">
        <h2 class="section-title">Événements Rares par Type</h2>
        <table>
          <thead>
            <tr>
              <th>Type d'Événement</th>
              <th>Nombre</th>
              <th>Pourcentage</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(results.events_by_type)
              .sort(([, a], [, b]) => b - a)
              .map(([type, count]) => `
                <tr>
                  <td>${type}</td>
                  <td>${count.toLocaleString()}</td>
                  <td>${((count / results.total_anomalies) * 100).toFixed(2)}%</td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>

      <div class="footer">
        <p>Système de Détection d'Événements Rares - Dataset SWaT (Secure Water Treatment)</p>
        <p>Rapport généré automatiquement par le système de surveillance industrielle</p>
      </div>
    </body>
    </html>
  `;

  // Create a new window and print to PDF
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    
    // Wait for content to load then print
    setTimeout(() => {
      printWindow.print();
    }, 250);
  }
};
