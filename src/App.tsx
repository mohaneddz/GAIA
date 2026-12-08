import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom"

import { AppShell } from "@/components/eir/AppShell"
import { EirProvider } from "@/context/EirContext"

import Home from "@/routes/Home"
import Patients from "@/routes/Patients"
import Signals from "@/routes/Signals"
import Imaging from "@/routes/Imaging"
import Risk from "@/routes/Risk"
import Chat from "@/routes/Chat"
import Models from "@/routes/Models"
import History from "@/routes/History"
import Settings from "@/routes/Settings"

export default function App() {
  return (
    <Router>
      <EirProvider>
        <AppShell>
          <Routes>
            {/* Primary EIR Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/patients" element={<Patients />} />
            <Route path="/signals" element={<Signals />} />
            <Route path="/imaging" element={<Imaging />} />
            <Route path="/risk" element={<Risk />} />
            <Route path="/assistant" element={<Chat />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/models" element={<Models />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />

            {/* Backwards-compatible specialty deep links */}
            <Route path="/dashboard/cardiology/ecg-ai" element={<Signals initialMode="ecg" />} />
            <Route path="/dashboard/neurology/eeg-ai" element={<Signals initialMode="eeg" />} />
            <Route path="/dashboard/cardiology/risk-prediction" element={<Risk initialModel="heart" />} />
            <Route path="/dashboard/neurology/stroke-risk" element={<Risk initialModel="stroke" />} />
            <Route path="/dashboard/neurology/scan-analyzer" element={<Imaging initialModality="brain" />} />
            <Route path="/dashboard/pulmonology/chest-xray" element={<Imaging initialModality="pneumonia" />} />
            <Route path="/dashboard/radiology/breast-ultrasound" element={<Imaging initialModality="breast" />} />
            <Route path="/dashboard/pathology/cell-classification" element={<Imaging initialModality="blood" />} />
            <Route path="/dashboard/dermatology/skin-lesion" element={<Imaging initialModality="skin" />} />

            {/* Catch-all fallback to Dashboard */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </EirProvider>
    </Router>
  )
}
