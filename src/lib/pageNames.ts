export const pageNames: Record<string, string> = {
  "/": "Dashboard",
  "/patients": "Patient Management",
  "/signals": "Signal Analysis",
  "/imaging": "Medical Imaging",
  "/risk": "Risk Prediction",
  "/assistant": "EIR Assistant",
  "/chat": "EIR Assistant",
  "/models": "Model Registry",
  "/history": "Analysis History",
  "/settings": "Settings",
  "/dashboard/cardiology/ecg-ai": "ECG Signal Analysis",
  "/dashboard/cardiology/risk-prediction": "Heart Disease Risk",
  "/dashboard/pulmonology/chest-xray": "Chest X-ray Pneumonia",
  "/dashboard/neurology/eeg-ai": "EEG Signal Analysis",
  "/dashboard/neurology/scan-analyzer": "Brain MRI Classifier",
  "/dashboard/neurology/stroke-risk": "Stroke Risk",
  "/dashboard/radiology/breast-ultrasound": "Breast Ultrasound",
  "/dashboard/pathology/cell-classification": "Blood Cell Classifier",
  "/dashboard/dermatology/skin-lesion": "Skin Lesion Classifier",
}

export const pageName = (path: string) => pageNames[path] ?? path
