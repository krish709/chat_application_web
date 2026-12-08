import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import ChatPage from "./pages/ChatPage";
import { useAuthStore } from "./store/authStore";

export default function App() {
  const token = useAuthStore((state) => state.token);
  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/chat" replace /> : <Login />} />
      <Route path="/chat" element={token ? <ChatPage /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to={token ? "/chat" : "/login"} replace />} />
    </Routes>
  );
}