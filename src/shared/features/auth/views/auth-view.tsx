"use client"

import * as React from "react"
import { Store } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import LoginView from "@/src/shared/features/auth/views/login-view"
import RegisterView from "@/src/shared/features/auth/views/register-view"

type AuthMode = "login" | "register"

interface AuthViewProps {
  initialMode?: AuthMode
}

export function AuthView({ initialMode = "login" }: AuthViewProps) {
  const [mode, setMode] = React.useState<AuthMode>(initialMode)

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-sky-600 text-white shadow-sm ring-1 ring-blue-500/20">
          <Store className="size-5" />
        </div>
        <div className="leading-tight">
          <p className="text-base font-semibold tracking-tight text-foreground">
            POS System
          </p>
          <p className="text-xs text-muted-foreground">SMALL Operation</p>
        </div>
      </div>

      <Tabs
        value={mode}
        onValueChange={(value) => setMode(value as AuthMode)}
        className="w-full max-w-md gap-4"
      >
        <TabsList className="grid h-9 w-full grid-cols-2">
          <TabsTrigger value="login">Sign In</TabsTrigger>
          <TabsTrigger value="register">Register</TabsTrigger>
        </TabsList>

        <TabsContent value="login">
          <LoginView onSwitchToRegister={() => setMode("register")} />
        </TabsContent>

        <TabsContent value="register">
          <RegisterView onSwitchToLogin={() => setMode("login")} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default AuthView
