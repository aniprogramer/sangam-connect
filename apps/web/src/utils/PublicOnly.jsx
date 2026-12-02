import { Navigate } from "react-router-dom";

export const hasSession = () =>
  Boolean(localStorage.getItem("accessToken") || localStorage.getItem("token"));

// Public pages (landing, sign in, register) send signed-in users to their dashboard.
export default function PublicOnly({ children }) {
  return hasSession() ? <Navigate to="/home" replace /> : children;
}
