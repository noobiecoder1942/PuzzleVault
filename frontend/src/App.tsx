import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { DashboardPage, LandingPage, SignInPage, AuthCallbackPage } from './pages'
import { ProtectedRoute } from './components/auth/ProtectedRoute'

export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="/auth/callback" element={<AuthCallbackPage />} />
                <Route
                    path="/app"
                    element={
                        <ProtectedRoute>
                            <DashboardPage />
                        </ProtectedRoute>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    )
}
