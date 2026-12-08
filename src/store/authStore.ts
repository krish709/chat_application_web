import { create } from "zustand";
import type { User } from "../types";

interface AuthState {
  token: string | null;
  user: User | null;
  setSession: (token: string, user: User) => void;
  logout: () => void;
}

const storedToken = localStorage.getItem("accessToken");
export const useAuthStore = create<AuthState>((set) => ({
  token: storedToken,
  user: null,
  setSession: (token, user) => {
    localStorage.setItem("accessToken", token);
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem("accessToken");
    set({ token: null, user: null });
  }
}));