import { Navigate, Route, Routes } from "react-router-dom";
import { LoginScreen } from "./screens/LoginScreen.js";
import { MeetingsScreen } from "./screens/MeetingsScreen.js";
import { MeetingScreen } from "./screens/MeetingScreen.js";
import { useSession } from "./state/session.js";

export function App() {
  const session = useSession();

  if (!session.accessToken) {
    return (
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<MeetingsScreen />} />
      <Route path="/meetings/:id" element={<MeetingScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

