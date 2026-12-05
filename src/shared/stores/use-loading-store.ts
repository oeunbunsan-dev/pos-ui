"use client"

import { create } from "zustand"

export interface LoadingState {
  isLoading: boolean
  loadingCount: number
  message: string | null
  startLoading: (message?: string) => void
  dismissLoading: () => void
  /** Alias for `dismissLoading` */
  dimissLoading: () => void
  resetLoading: () => void
}

export const useLoadingStore = create<LoadingState>((set) => {
  const dismiss = () =>
    set((state) => {
      const nextCount = Math.max(0, state.loadingCount - 1)
      return {
        loadingCount: nextCount,
        isLoading: nextCount > 0,
        message: nextCount > 0 ? state.message : null,
      }
    })

  return {
    isLoading: false,
    loadingCount: 0,
    message: null,

    startLoading: (message?: string) =>
      set((state) => ({
        loadingCount: state.loadingCount + 1,
        isLoading: true,
        message: message ?? state.message,
      })),

    dismissLoading: dismiss,
    dimissLoading: dismiss,

    resetLoading: () =>
      set({
        loadingCount: 0,
        isLoading: false,
        message: null,
      }),
  }
})
