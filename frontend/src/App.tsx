import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from './components/app-shell'
import {
    LandingPage,
    LibraryPage,
    WishlistPage,
    TagsPage,
    AddPuzzlePage,
    ProfilePage,
    SignInPage,
    AuthCallbackPage,
} from './pages'
import { PuzzlePage } from './pages'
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
                            <AppShell />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<LibraryPage />} />
                    <Route path="add" element={<AddPuzzlePage />} />
                    <Route path="profile" element={<ProfilePage />} />
                    <Route path="wishlist" element={<WishlistPage />} />
                    <Route path="tags" element={<TagsPage />} />
                </Route>
                <Route path="/puzzles/:id" element={<PuzzlePage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    )
}
