'use server'

import crypto from 'node:crypto'
import { config } from '@/config'
import { createDefaultResendEmailProvider, createEmailOtpMessage } from '@/services/email'
import { checkRateLimit, RATE_LIMITS } from '@/utilities/rateLimit'
import { actionClient, ServerNotification } from '@/utilities/safe-action'
import payloadConfig from '@payload-config'
import * as jose from 'jose'
import { cookies, headers } from 'next/headers'
import { getPayload } from 'payload'
import { z } from 'zod'

const OTP_COOKIE_NAME = 'sgz_otp_challenge'
const OTP_TTL_MS = 10 * 60 * 1000
const OTP_MAX_ATTEMPTS = 5
const SESSION_TOKEN_EXPIRATION_SECONDS = 60 * 60 * 24 * 30 // 30 days (matches Users.auth.tokenExpiration)

type ChallengeState = {
  attempts: number
  used: boolean
  expiresAt: number
}

const challengeStore = new Map<string, ChallengeState>()

setInterval(() => {
  const now = Date.now()
  for (const [id, entry] of challengeStore) {
    if (now > entry.expiresAt) {
      challengeStore.delete(id)
    }
  }
}, 5 * 60 * 1000).unref?.()

function signOtpChallenge(challengeId: string, email: string, expiresAt: number, otp: string): string {
  return crypto
    .createHmac('sha256', `${config.PAYLOAD_SECRET}:email-otp`)
    .update(`${challengeId}:${email}:${expiresAt}:${otp}`)
    .digest('hex')
}

async function getClientIp(): Promise<string> {
  const hdrs = await headers()
  const forwarded = hdrs.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown'
  }
  return hdrs.get('x-real-ip')?.trim() || 'unknown'
}

const RequestEmailOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Vui lòng nhập địa chỉ email hợp lệ'),
})

const VerifyEmailOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Vui lòng nhập địa chỉ email hợp lệ'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Mã xác thực phải gồm đúng 6 chữ số'),
})

export const requestEmailOtpAction = actionClient
  .schema(RequestEmailOtpSchema)
  .action(async ({ parsedInput: { email } }) => {
    const clientIp = await getClientIp()

    const ipRl = checkRateLimit(clientIp, RATE_LIMITS.emailOtpRequestIp)
    if (!ipRl.allowed) {
      throw new ServerNotification(
        `Bạn yêu cầu mã quá nhanh, vui lòng thử lại sau ${Math.ceil(ipRl.retryAfterMs / 1000)} giây`,
      )
    }

    const emailRl = checkRateLimit(email, RATE_LIMITS.emailOtpRequestEmail)
    if (!emailRl.allowed) {
      throw new ServerNotification(
        `Vui lòng chờ ${Math.ceil(emailRl.retryAfterMs / 1000)} giây trước khi yêu cầu mã mới cho email này`,
      )
    }

    const otp = crypto.randomInt(100000, 1000000).toString()
    const challengeId = crypto.randomBytes(16).toString('hex')
    const expiresAt = Date.now() + OTP_TTL_MS
    const hmac = signOtpChallenge(challengeId, email, expiresAt, otp)

    challengeStore.set(challengeId, {
      attempts: 0,
      used: false,
      expiresAt,
    })

    const emailProvider = createDefaultResendEmailProvider()
    const emailMessage = createEmailOtpMessage({
      email,
      otp,
      expiresMinutes: Math.round(OTP_TTL_MS / 60_000),
    })

    try {
      await emailProvider.send(emailMessage)
    } catch (error) {
      challengeStore.delete(challengeId)
      console.error('[requestEmailOtpAction] Failed to send OTP email:', error)
      throw new ServerNotification('Không thể gửi mã xác thực lúc này, vui lòng thử lại sau')
    }

    const cookieStore = await cookies()
    cookieStore.set(OTP_COOKIE_NAME, `${challengeId}.${expiresAt}.${hmac}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: Math.floor(OTP_TTL_MS / 1000),
    })

    return {
      success: true,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    }
  })

export const verifyEmailOtpAction = actionClient
  .schema(VerifyEmailOtpSchema)
  .action(async ({ parsedInput: { email, otp } }) => {
    const clientIp = await getClientIp()
    const rl = checkRateLimit(`${clientIp}:${email}`, RATE_LIMITS.emailOtpVerify)
    if (!rl.allowed) {
      throw new ServerNotification(
        `Bạn nhập sai quá nhiều lần, vui lòng thử lại sau ${Math.ceil(rl.retryAfterMs / 1000)} giây`,
      )
    }

    const cookieStore = await cookies()
    const rawCookie = cookieStore.get(OTP_COOKIE_NAME)?.value
    if (!rawCookie) {
      throw new ServerNotification('Phiên xác thực đã hết hạn, vui lòng yêu cầu mã mới')
    }

    const parts = rawCookie.split('.')
    if (parts.length !== 3) {
      throw new ServerNotification('Phiên xác thực không hợp lệ, vui lòng yêu cầu mã mới')
    }

    const [challengeId, expiresAtRaw, expectedHmac] = parts
    const expiresAt = Number(expiresAtRaw)
    if (!challengeId || !Number.isFinite(expiresAt) || Date.now() > expiresAt || !expectedHmac) {
      cookieStore.delete(OTP_COOKIE_NAME)
      throw new ServerNotification('Mã xác thực đã hết hạn, vui lòng yêu cầu mã mới')
    }

    const state = challengeStore.get(challengeId)
    if (state) {
      if (state.used) {
        cookieStore.delete(OTP_COOKIE_NAME)
        throw new ServerNotification('Mã xác thực đã được sử dụng, vui lòng yêu cầu mã mới')
      }
      if (state.attempts >= OTP_MAX_ATTEMPTS) {
        cookieStore.delete(OTP_COOKIE_NAME)
        throw new ServerNotification('Bạn đã nhập sai quá số lần quy định, vui lòng yêu cầu mã mới')
      }
    }

    const actualHmac = signOtpChallenge(challengeId, email, expiresAt, otp)
    const expectedBuf = Buffer.from(expectedHmac, 'utf8')
    const actualBuf = Buffer.from(actualHmac, 'utf8')
    const isValid =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)

    if (!isValid) {
      if (state) {
        state.attempts += 1
      } else {
        challengeStore.set(challengeId, {
          attempts: 1,
          used: false,
          expiresAt,
        })
      }
      throw new ServerNotification('Mã xác thực không đúng, vui lòng kiểm tra lại')
    }

    // Consume OTP challenge atomically (single-use)
    challengeStore.set(challengeId, {
      attempts: (state?.attempts ?? 0) + 1,
      used: true,
      expiresAt,
    })
    cookieStore.delete(OTP_COOKIE_NAME)

    const payload = await getPayload({ config: payloadConfig })

    const { docs: existingUsers } = await payload.find({
      collection: 'users',
      where: {
        email: {
          equals: email,
        },
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    let user = existingUsers[0]
    if (!user) {
      user = await payload.create({
        collection: 'users',
        data: {
          email,
          password: crypto.randomBytes(32).toString('hex'),
          roles: ['user'],
          balance: 0,
        },
        overrideAccess: true,
      })
    }

    const issuedAt = Math.floor(Date.now() / 1000)
    const exp = issuedAt + SESSION_TOKEN_EXPIRATION_SECONDS
    const secretKey = new TextEncoder().encode(payload.secret)
    const token = await new jose.SignJWT({
      id: user.id,
      email: user.email,
      collection: 'users',
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuedAt(issuedAt)
      .setExpirationTime(exp)
      .sign(secretKey)

    const cookieName = `${payload.config.cookiePrefix}-token`
    cookieStore.set(cookieName, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TOKEN_EXPIRATION_SECONDS,
    })

    return {
      success: true,
    }
  })
