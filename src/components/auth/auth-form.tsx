"use client"

import { ArrowRight, Lock, Mail } from "lucide-react"
import { useActionState, useState } from "react"

import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { signIn, signUp, type AuthState } from "@/lib/actions/auth"

export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [signInState, signInAction, signingIn] = useActionState<AuthState, FormData>(signIn, null)
  const [signUpState, signUpAction, signingUp] = useActionState<AuthState, FormData>(signUp, null)

  const state = mode === "signin" ? signInState : signUpState
  const pending = signingIn || signingUp

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {mode === "signin" ? "Chào mừng trở lại" : "Tạo tài khoản"}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {mode === "signin"
            ? "Đăng nhập để tiếp tục hành trình từ vựng của bạn."
            : "Chỉ cần email và mật khẩu, đăng ký xong dùng được ngay."}
        </p>
      </div>

      <Tabs value={mode} onValueChange={(v) => setMode(v as typeof mode)} className="mb-6">
        <TabsList className="w-full">
          <TabsTrigger value="signin" className="flex-1">
            Đăng nhập
          </TabsTrigger>
          <TabsTrigger value="signup" className="flex-1">
            Đăng ký
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <form action={mode === "signin" ? signInAction : signUpAction} className="space-y-4" key={mode}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <InputGroup className="h-11">
            <InputGroupAddon>
              <Mail />
            </InputGroupAddon>
            <InputGroupInput id="email" name="email" type="email" autoComplete="email" placeholder="ban@email.com" required />
          </InputGroup>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Mật khẩu</Label>
          <InputGroup className="h-11">
            <InputGroupAddon>
              <Lock />
            </InputGroupAddon>
            <InputGroupInput
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder={mode === "signin" ? "••••••••" : "Ít nhất 6 ký tự"}
              required
              minLength={6}
            />
          </InputGroup>
        </div>

        {state?.error && (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
            {state.error}
          </p>
        )}
        {state?.message && (
          <p role="status" className="bg-success/12 text-success rounded-lg px-3 py-2 text-sm">
            {state.message}
          </p>
        )}

        <Button type="submit" size="lg" className="bg-brand-gradient h-11 w-full border-0 text-white shadow-lg shadow-violet-500/25 hover:opacity-95" disabled={pending}>
          {pending ? <Spinner /> : null}
          {mode === "signin" ? "Đăng nhập" : "Tạo tài khoản"}
          {!pending && <ArrowRight data-icon="inline-end" />}
        </Button>
      </form>
    </div>
  )
}
