'use client'

import { requestEmailOtpAction, verifyEmailOtpAction } from '@/app/_actions/emailOtpAction'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/Auth'
import { AlertTriangle, ArrowLeft, Loader2, Mail } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { adminClient } from 'payload-auth-plugin/client'
import { useEffect, useState } from 'react'

const { signin } = adminClient()

type OAuthProvider = 'google' | 'discord' | 'facebook'

function detectInAppBrowser(userAgent: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|TikTok|BytedanceWebview|musical_ly|; wv\)/i.test(
    userAgent,
  )
}

function getActionErrorMessage(result: unknown, fallback: string): string {
  const res = result as {
    serverError?: string | { message?: string }
    validationErrors?: Record<string, { _errors?: string[] }>
  }
  if (typeof res?.serverError === 'string' && res.serverError) return res.serverError
  if (
    res?.serverError &&
    typeof res.serverError === 'object' &&
    typeof res.serverError.message === 'string'
  ) {
    return res.serverError.message
  }
  if (res?.validationErrors) {
    for (const fieldErr of Object.values(res.validationErrors)) {
      if (fieldErr?._errors?.[0]) return fieldErr._errors[0]
    }
  }
  return fallback
}

export default function NewAuthDialog({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [isInAppBrowser, setIsInAppBrowser] = useState(false)
  const [loadingGoogle, setLoadingGoogle] = useState(false)
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [error, setError] = useState('')
  const [infoMessage, setInfoMessage] = useState('')

  const { fetchMe } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsInAppBrowser(detectInAppBrowser(navigator.userAgent))
    }
  }, [])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  const resetDialogState = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      setError('')
      setInfoMessage('')
    }
  }

  const handleOAuthSignin = async (provider: OAuthProvider) => {
    setError('')
    setInfoMessage('')
    setLoadingGoogle(true)

    try {
      const { isSuccess, isError } = await signin().oauth(provider)
      if (isError) {
        setError('Đăng nhập bằng Google thất bại. Nếu bạn đang mở từ Facebook hoặc Zalo, hãy dùng mã xác thực qua Email.')
      }
      if (isSuccess) {
        setOpen(false)
        await fetchMe()
        router.refresh()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập bằng Google thất bại')
    } finally {
      setLoadingGoogle(false)
    }
  }

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      setError('Vui lòng nhập địa chỉ email')
      return
    }

    setError('')
    setInfoMessage('')
    setOtpLoading(true)

    try {
      const result = await requestEmailOtpAction({ email: normalizedEmail })
      if (result?.data?.success) {
        setEmail(normalizedEmail)
        setOtp('')
        setOtpStep('code')
        setResendCooldown(60)
        setInfoMessage(`Đã gửi mã 6 chữ số tới ${normalizedEmail}. Kiểm tra cả mục Spam nếu chưa thấy.`)
      } else {
        setError(getActionErrorMessage(result, 'Không thể gửi mã xác thực, vui lòng thử lại'))
      }
    } catch {
      setError('Không thể gửi mã xác thực, vui lòng thử lại')
    } finally {
      setOtpLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6)
    if (cleanOtp.length !== 6) {
      setError('Vui lòng nhập đủ 6 chữ số')
      return
    }

    setError('')
    setOtpLoading(true)

    try {
      const result = await verifyEmailOtpAction({ email, otp: cleanOtp })
      if (result?.data?.success) {
        setOpen(false)
        setOtpStep('email')
        setOtp('')
        await fetchMe()
        router.refresh()
      } else {
        setError(getActionErrorMessage(result, 'Mã xác thực không đúng hoặc đã hết hạn'))
      }
    } catch {
      setError('Xác thực thất bại, vui lòng thử lại')
    } finally {
      setOtpLoading(false)
    }
  }

  const googleButton = (
    <Button
      type="button"
      variant={isInAppBrowser ? 'outline' : 'default'}
      className="w-full flex items-center justify-center gap-2.5 h-10"
      onClick={() => handleOAuthSignin('google')}
      disabled={loadingGoogle || otpLoading}
    >
      <div className="w-4 h-4 flex items-center justify-center shrink-0">
        {loadingGoogle ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <svg
            className="w-full h-full"
            role="img"
            aria-hidden="true"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
          </svg>
        )}
      </div>
      <span>{loadingGoogle ? 'Đang đăng nhập...' : 'Tiếp tục với Google'}</span>
    </Button>
  )

  const emailOtpSection =
    otpStep === 'email' ? (
      <form onSubmit={handleRequestOtp} className="space-y-3">
        <div className="space-y-1.5">
          <label htmlFor="auth-otp-email" className="text-xs font-medium text-muted-foreground">
            Email nhận mã đăng nhập
          </label>
          <Input
            id="auth-otp-email"
            type="email"
            autoComplete="email"
            placeholder="ban@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={otpLoading || loadingGoogle}
            className="h-10"
            required
          />
        </div>
        <Button
          type="submit"
          variant={isInAppBrowser ? 'default' : 'secondary'}
          className="w-full h-10 flex items-center justify-center gap-2"
          disabled={otpLoading || loadingGoogle || !email.trim()}
        >
          {otpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
          <span>{otpLoading ? 'Đang gửi mã...' : 'Gửi mã xác thực 6 số'}</span>
        </Button>
      </form>
    ) : (
      <form onSubmit={handleVerifyOtp} className="space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setOtpStep('email')
              setError('')
              setInfoMessage('')
            }}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Đổi email</span>
          </button>
          <button
            type="button"
            disabled={resendCooldown > 0 || otpLoading}
            onClick={() => handleRequestOtp()}
            className="text-xs text-primary hover:underline disabled:opacity-50 disabled:no-underline"
          >
            {resendCooldown > 0 ? `Gửi lại sau ${resendCooldown}s` : 'Gửi lại mã'}
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="auth-otp-code" className="text-xs font-medium text-muted-foreground">
            Nhập mã 6 chữ số đã gửi tới {email}
          </label>
          <Input
            id="auth-otp-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            disabled={otpLoading}
            className="h-11 text-center text-lg font-semibold tracking-[0.4em] tabular-nums"
            autoFocus
            required
          />
        </div>

        <Button
          type="submit"
          className="w-full h-10 flex items-center justify-center gap-2"
          disabled={otpLoading || otp.length !== 6}
        >
          {otpLoading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{otpLoading ? 'Đang xác thực...' : 'Xác nhận và đăng nhập'}</span>
        </Button>
      </form>
    )

  return (
    <Dialog open={open} onOpenChange={resetDialogState}>
      <DialogTrigger asChild>
        {children ? children : <Button className={className}>Đăng nhập</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-xl">Đăng nhập SubGameZone</DialogTitle>
          <DialogDescription className="text-center">
            Dùng Google hoặc nhận mã 6 số qua Email, không cần tạo mật khẩu
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col space-y-4 py-2">
          {isInAppBrowser && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                Trình duyệt trong ứng dụng (Facebook, Zalo, TikTok) thường chặn đăng nhập Google. Hãy nhập Email bên dưới để nhận mã 6 số vào ngay.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 px-3 py-2.5 rounded-lg text-center"
            >
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-2.5 rounded-lg text-center">
              {infoMessage}
            </div>
          )}

          {isInAppBrowser ? (
            <>
              {emailOtpSection}
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border" />
                <span className="mx-3 shrink-0 text-xs text-muted-foreground">Hoặc</span>
                <div className="flex-grow border-t border-border" />
              </div>
              {googleButton}
            </>
          ) : (
            <>
              {googleButton}
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border" />
                <span className="mx-3 shrink-0 text-xs text-muted-foreground">
                  Hoặc đăng nhập bằng Email
                </span>
                <div className="flex-grow border-t border-border" />
              </div>
              {emailOtpSection}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
