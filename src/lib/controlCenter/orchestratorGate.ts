let panelOrchestratorStopRequested = false;

export function clearPanelOrchestratorStopRequest(): void {
  panelOrchestratorStopRequested = false;
}

export function requestPanelOrchestratorStop(): void {
  panelOrchestratorStopRequested = true;
}

export function isPanelOrchestratorStopRequested(): boolean {
  return panelOrchestratorStopRequested;
}
